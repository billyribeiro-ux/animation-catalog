/**
 * Hydraulic terrain erosion by simulated raindrops, on the GPU.
 *
 * Two ping-pong layers cooperate. A 256x256 float height field carries height and a
 * wetness sheet. A 128x128 droplet texture holds one raindrop per texel - position,
 * carried sediment, age - with an aux texture for direction, speed and the height change
 * computed this step. Each step a droplet reads the local gradient, steers downhill with
 * inertia, and picks up or drops sediment by its carrying capacity. The height change is
 * then scattered back into the height field by rendering one additive point per droplet,
 * so erosion and deposition accumulate storm after storm.
 */
import * as THREE from 'three';
import { GPUComputationRenderer } from 'three/addons/misc/GPUComputationRenderer.js';

// --- Tunables ---------------------------------------------------------------------------------
const SIM = 256; // height field texels per side
const DROPS = 128; // droplets per side of the droplet texture (DROPS^2 raindrops)
const STEPS = 3; // droplet passes per rendered frame
const LIFE = 90; // passes before a drop respawns
const INERTIA = 3.2; // how strongly drops keep their heading
const CAPACITY_K = 2.4; // sediment capacity per unit slope
const MIN_CAP = 0.004; // capacity on flat ground
const ERODE = 0.05; // fill rate toward capacity when under it
const DEPOSIT = 0.3; // dump rate toward capacity when over it
const MAX_DEPOSIT = 0.05; // per-pass cap on deposition
const WET_DECAY = 0.972; // wetness sheet fade per frame
const WET_ADD = 0.4; // wetness a passing drop leaves
const HEIGHT_SCALE = 0.55; // world height per unit of field height
const TERRAIN = 3.0; // world size of the terrain square
const SEGS = 192; // render mesh subdivisions per side
const RAIN_COUNT = 900; // visual streaks
const STORM_PERIOD = 9.5; // seconds per storm cycle
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const stormEl = document.querySelector('[data-storm]');
const rainEl = document.querySelector('[data-rain]');
const passesEl = document.querySelector('[data-passes]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#12161a');
scene.fog = new THREE.Fog('#12161a', 4.4, 10);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 40);

// --- Initial terrain: seeded fBm with one ridged octave ----------------------------------------
const smoothstepJs = (x) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};
const makeInitHeights = () => {
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const lerp = (a, b, t) => a + (b - a) * t;
  const octaves = [8, 16, 32, 64].map((n, i) => {
    const g = new Float32Array(n * n);
    for (let k = 0; k < g.length; k++) g[k] = rand();
    return { n, g, amp: Math.pow(0.55, i) };
  });
  const at = (o, x, y) => {
    const n = o.n;
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const xa = ((x0 % n) + n) % n;
    const ya = ((y0 % n) + n) % n;
    const x1 = (xa + 1) % n;
    const y1 = (ya + 1) % n;
    return lerp(lerp(o.g[ya * n + xa], o.g[ya * n + x1], fx), lerp(o.g[y1 * n + xa], o.g[y1 * n + x1], fx), fy);
  };
  const data = new Float32Array(SIM * SIM * 4);
  let peak = 0.0001;
  for (let j = 0; j < SIM; j++) {
    for (let i = 0; i < SIM; i++) {
      const u = i / SIM;
      const v = j / SIM;
      let base = 0;
      for (let oi = 0; oi < 3; oi++) base += at(octaves[oi], u * octaves[oi].n, v * octaves[oi].n) * octaves[oi].amp;
      const ridge = 1 - Math.abs(2 * at(octaves[3], u * 64, v * 64) - 1);
      let h = base * 0.75 + ridge * ridge * 0.35;
      h *= smoothstepJs(u) * smoothstepJs(v) * smoothstepJs(1 - u) * smoothstepJs(1 - v);
      data[(j * SIM + i) * 4 + 0] = h;
      if (h > peak) peak = h;
    }
  }
  for (let k = 0; k < SIM * SIM; k++) data[k * 4 + 0] /= peak;
  return data;
};

// --- Height field ping-pong -------------------------------------------------------------------
const rtOptions = {
  type: THREE.FloatType,
  format: THREE.RGBAFormat,
  minFilter: THREE.NearestFilter,
  magFilter: THREE.NearestFilter,
  depthBuffer: false,
  stencilBuffer: false,
};
let heightRead = new THREE.WebGLRenderTarget(SIM, SIM, rtOptions);
let heightWrite = new THREE.WebGLRenderTarget(SIM, SIM, rtOptions);

const copyScene = new THREE.Scene();
const copyCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const copyMat = new THREE.ShaderMaterial({
  uniforms: { uSrc: { value: null }, uWetDecay: { value: WET_DECAY } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    uniform sampler2D uSrc;
    uniform float uWetDecay;
    varying vec2 vUv;
    void main() {
      vec4 s = texture2D(uSrc, vUv);
      gl_FragColor = vec4(s.x, s.y * uWetDecay, 0.0, 1.0);
    }
  `,
});
copyScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), copyMat));

const seedTerrain = () => {
  const initTex = new THREE.DataTexture(makeInitHeights(), SIM, SIM, THREE.RGBAFormat, THREE.FloatType);
  initTex.needsUpdate = true;
  copyMat.uniforms.uSrc.value = initTex;
  copyMat.uniforms.uWetDecay.value = 1;
  renderer.setRenderTarget(heightRead);
  renderer.render(copyScene, copyCam);
  renderer.setRenderTarget(null);
  copyMat.uniforms.uWetDecay.value = WET_DECAY;
};

// --- Droplet simulation ------------------------------------------------------------------------
const physicsHead = /* glsl */ `
  uniform sampler2D uHeight;
  uniform float uHeightRes;
  uniform float uSeed;
  uniform float uLife;

  float hash01(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }
  float hgt(vec2 uv) {
    return texture2D(uHeight, uv).x;
  }
`;
const sharedUniforms = () => ({
  uHeight: { value: null },
  uHeightRes: { value: SIM },
  uSeed: { value: 0 },
  uLife: { value: LIFE },
});

const gpu = new GPUComputationRenderer(DROPS, DROPS, renderer);
const dropsVar = gpu.addVariable(
  'textureDrops',
  /* glsl */ `
    ${physicsHead}
    void main() {
      vec2 uv = gl_FragCoord.xy / resolution;
      vec4 me = texture2D(textureDrops, uv);
      vec4 aux = texture2D(textureDropsAux, uv);
      vec2 pos = me.xy;
      float sed = me.z;
      float age = me.w;
      vec2 dir = aux.xy;
      float speed = aux.z;

      age += 1.0;

      vec2 e = vec2(1.0 / uHeightRes, 0.0);
      float hR = hgt(pos + e);
      float hL = hgt(pos - e);
      float hD = hgt(pos + e.yx);
      float hU = hgt(pos - e.yx);
      vec2 grad = vec2(hR - hL, hD - hU) * 0.5;
      float slope = length(grad);

      vec2 wander = vec2(hash01(pos * 911.0 + uSeed * 0.013) - 0.5, hash01(pos * 677.0 - uSeed * 0.011) - 0.5);
      vec2 nd = dir * ${INERTIA.toFixed(2)} - grad * 14.0 + wander * 0.4;
      nd = normalize(nd + vec2(0.0001, 0.0002));
      speed = clamp(speed * 1.06 + 0.008, 0.03, 0.35);
      vec2 npos = pos + nd * e.x * (0.6 + speed * 4.0);

      float capacity = slope * ${CAPACITY_K.toFixed(2)} + ${MIN_CAP.toFixed(4)};
      float dh = 0.0;
      if (sed > capacity) {
        dh = min((sed - capacity) * ${DEPOSIT.toFixed(2)}, ${MAX_DEPOSIT.toFixed(3)});
      } else {
        dh = -min((capacity - sed) * ${ERODE.toFixed(3)}, slope * 0.12);
      }
      sed = clamp(sed - dh, 0.0, 2.0);

      bool offEdge = npos.x < 0.002 || npos.x > 0.998 || npos.y < 0.002 || npos.y > 0.998;
      bool expired = age > uLife;
      if (offEdge || expired) {
        vec2 r = vec2(hash01(uv * 331.0 + uSeed * 0.17), hash01(uv * 173.0 - uSeed * 0.23));
        npos = r;
        sed = 0.0;
        age = 0.0;
      }

      gl_FragColor = vec4(npos, sed, age);
    }
  `,
  (() => {
    const texture = gpu.createTexture();
    const data = texture.image.data;
    for (let i = 0; i < DROPS * DROPS; i++) {
      data[i * 4 + 0] = 0.1 + Math.random() * 0.8;
      data[i * 4 + 1] = 0.1 + Math.random() * 0.8;
      data[i * 4 + 2] = 0;
      data[i * 4 + 3] = Math.random() * LIFE;
    }
    return texture;
  })()
);
const auxVar = gpu.addVariable(
  'textureDropsAux',
  /* glsl */ `
    ${physicsHead}
    void main() {
      vec2 uv = gl_FragCoord.xy / resolution;
      vec4 me = texture2D(textureDrops, uv);
      vec4 aux = texture2D(textureDropsAux, uv);
      vec2 pos = me.xy;
      float sed = me.z;
      float age = me.w;
      vec2 dir = aux.xy;
      float speed = aux.z;

      age += 1.0;

      vec2 e = vec2(1.0 / uHeightRes, 0.0);
      float hR = hgt(pos + e);
      float hL = hgt(pos - e);
      float hD = hgt(pos + e.yx);
      float hU = hgt(pos - e.yx);
      vec2 grad = vec2(hR - hL, hD - hU) * 0.5;
      float slope = length(grad);

      vec2 wander = vec2(hash01(pos * 911.0 + uSeed * 0.013) - 0.5, hash01(pos * 677.0 - uSeed * 0.011) - 0.5);
      vec2 nd = dir * ${INERTIA.toFixed(2)} - grad * 14.0 + wander * 0.4;
      nd = normalize(nd + vec2(0.0001, 0.0002));
      speed = clamp(speed * 1.06 + 0.008, 0.03, 0.35);
      vec2 npos = pos + nd * e.x * (0.6 + speed * 4.0);

      float capacity = slope * ${CAPACITY_K.toFixed(2)} + ${MIN_CAP.toFixed(4)};
      float dh = 0.0;
      if (sed > capacity) {
        dh = min((sed - capacity) * ${DEPOSIT.toFixed(2)}, ${MAX_DEPOSIT.toFixed(3)});
      } else {
        dh = -min((capacity - sed) * ${ERODE.toFixed(3)}, slope * 0.12);
      }

      bool offEdge = npos.x < 0.002 || npos.x > 0.998 || npos.y < 0.002 || npos.y > 0.998;
      bool expired = age > uLife;
      if (offEdge || expired) {
        dh = 0.0;
        speed = 0.03;
        nd = vec2(0.0, 0.0);
      }

      gl_FragColor = vec4(nd, speed, dh);
    }
  `,
  (() => {
    const texture = gpu.createTexture();
    texture.image.data.fill(0);
    return texture;
  })()
);
gpu.setVariableDependencies(dropsVar, [dropsVar, auxVar]);
gpu.setVariableDependencies(auxVar, [dropsVar, auxVar]);
Object.assign(dropsVar.material.uniforms, sharedUniforms());
Object.assign(auxVar.material.uniforms, sharedUniforms());
const gpuError = gpu.init();
if (gpuError !== null) console.error(gpuError);

// --- Scatter pass: one additive point per droplet writes its height change ---------------------
const scatterScene = new THREE.Scene();
const dropGeo = new THREE.BufferGeometry();
dropGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DROPS * DROPS * 3), 3));
const dropIds = new Float32Array(DROPS * DROPS);
for (let i = 0; i < dropIds.length; i++) dropIds[i] = i;
dropGeo.setAttribute('aId', new THREE.BufferAttribute(dropIds, 1));
const scatterMat = new THREE.ShaderMaterial({
  uniforms: {
    uDrops: { value: null },
    uAux: { value: null },
    uGrid: { value: DROPS },
    uWetAdd: { value: WET_ADD },
  },
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneFactor,
  transparent: true,
  depthTest: false,
  depthWrite: false,
  vertexShader: /* glsl */ `
    attribute float aId;
    uniform sampler2D uDrops;
    uniform sampler2D uAux;
    uniform float uGrid;
    varying float vDh;
    void main() {
      vec2 tuv = vec2((aId + 0.5) / uGrid, 0.5);
      vec4 dr = texture2D(uDrops, tuv);
      vDh = texture2D(uAux, tuv).w;
      gl_Position = vec4(dr.x * 2.0 - 1.0, dr.y * 2.0 - 1.0, 0.0, 1.0);
      gl_PointSize = 1.0;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uWetAdd;
    varying float vDh;
    void main() {
      gl_FragColor = vec4(vDh, uWetAdd, 0.0, 0.0);
    }
  `,
});
const dropPoints = new THREE.Points(dropGeo, scatterMat);
dropPoints.frustumCulled = false;
scatterScene.add(dropPoints);

// --- Terrain render ----------------------------------------------------------------------------
const heightUniform = { value: null };
const terrainMat = new THREE.ShaderMaterial({
  uniforms: {
    uHeight: heightUniform,
    uTexel: { value: new THREE.Vector2(1 / SIM, 1 / SIM) },
    uWorldStep: { value: (2 * TERRAIN) / SIM },
    uHeightScale: { value: HEIGHT_SCALE },
    uSun: { value: new THREE.Vector3(0.52, 0.62, 0.3).normalize() },
  },
  vertexShader: /* glsl */ `
    uniform sampler2D uHeight;
    uniform float uHeightScale;
    varying vec2 vUv;
    varying float vH;
    varying float vWet;
    varying float vDist;
    void main() {
      vUv = uv;
      vec4 field = texture2D(uHeight, uv);
      vH = field.x;
      vWet = field.y;
      vec3 p = position;
      p.z += vH * uHeightScale;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vDist = length(mv.xyz);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uHeight;
    uniform vec2 uTexel;
    uniform float uWorldStep;
    uniform float uHeightScale;
    uniform vec3 uSun;
    varying vec2 vUv;
    varying float vH;
    varying float vWet;
    varying float vDist;

    void main() {
      float hx = texture2D(uHeight, vUv + vec2(uTexel.x, 0.0)).x - texture2D(uHeight, vUv - vec2(uTexel.x, 0.0)).x;
      float hy = texture2D(uHeight, vUv + vec2(0.0, uTexel.y)).x - texture2D(uHeight, vUv - vec2(0.0, uTexel.y)).x;
      float dhdx = hx * 0.5 * uHeightScale / uWorldStep;
      float dhdz = -hy * 0.5 * uHeightScale / uWorldStep;
      vec3 n = normalize(vec3(-dhdx, 1.0, -dhdz));
      float slope = clamp((1.0 - n.y) * 6.0, 0.0, 1.0);

      vec3 low = vec3(0.3, 0.37, 0.27);
      vec3 mid = vec3(0.46, 0.38, 0.28);
      vec3 high = vec3(0.58, 0.56, 0.53);
      vec3 col = mix(low, mid, smoothstep(0.15, 0.45, vH));
      col = mix(col, high, smoothstep(0.5, 0.85, vH));
      col = mix(col, vec3(0.5, 0.48, 0.45), slope * 0.7);

      float wet = clamp(vWet, 0.0, 1.0);
      col *= 1.0 - 0.42 * wet;
      float dif = max(dot(n, uSun), 0.0);
      float sky = 0.45 + 0.55 * n.y;
      col *= vec3(1.05, 0.95, 0.82) * (0.3 + 0.72 * dif) * sky;

      col = mix(col, vec3(0.071, 0.086, 0.102), smoothstep(4.4, 10.0, vDist));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const terrain = new THREE.Mesh(new THREE.PlaneGeometry(TERRAIN, TERRAIN, SEGS, SEGS), terrainMat);
terrain.rotation.x = -Math.PI / 2;
scene.add(terrain);

// --- Visual rain: short line streaks ------------------------------------------------------------
const rainGeo = new THREE.BufferGeometry();
const rainPos = new Float32Array(RAIN_COUNT * 2 * 3);
const rainSpeed = new Float32Array(RAIN_COUNT);
for (let i = 0; i < RAIN_COUNT; i++) {
  const x = (Math.random() - 0.5) * TERRAIN * 1.7;
  const z = (Math.random() - 0.5) * TERRAIN * 1.7;
  const y = Math.random() * 2.6;
  rainSpeed[i] = 0.75 + Math.random() * 0.6;
  rainPos.set([x, y, z, x, y - 0.11, z], i * 6);
}
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rainMat = new THREE.LineBasicMaterial({
  color: 0x8fa8bc,
  transparent: true,
  opacity: 0.12,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const rain = new THREE.LineSegments(rainGeo, rainMat);
rain.frustumCulled = false;
scene.add(rain);

// --- Loop --------------------------------------------------------------------------------------
const groundPlane = new THREE.Mesh(
  new THREE.PlaneGeometry(40, 40),
  new THREE.MeshBasicMaterial({ color: '#0e1318' })
);
groundPlane.rotation.x = -Math.PI / 2;
groundPlane.position.y = -0.01;
scene.add(groundPlane);

let lastNow = performance.now() / 1000;
let simTime = 0;
let passes = 0;
let orbit = 0.9;

seedTerrain();

const frame = () => {
  const now = performance.now() / 1000;
  const dt = Math.min(0.1, now - lastNow);
  lastNow = now;
  simTime += dt;

  // Droplet passes against the height field as it stands at the top of the frame.
  for (const v of [dropsVar, auxVar]) {
    v.material.uniforms.uHeight.value = heightRead.texture;
    v.material.uniforms.uSeed.value = passes;
  }
  for (let i = 0; i < STEPS; i++) {
    gpu.compute();
    passes++;
  }

  // Copy the height field forward (decaying the wetness sheet), then scatter this step's
  // height changes and wetness onto the copy, and swap.
  copyMat.uniforms.uSrc.value = heightRead.texture;
  renderer.setRenderTarget(heightWrite);
  renderer.render(copyScene, copyCam);
  scatterMat.uniforms.uDrops.value = gpu.getCurrentRenderTarget(dropsVar).texture;
  scatterMat.uniforms.uAux.value = gpu.getCurrentRenderTarget(auxVar).texture;
  renderer.autoClear = false;
  renderer.render(scatterScene, copyCam);
  renderer.autoClear = true;
  renderer.setRenderTarget(null);
  const swap = heightRead;
  heightRead = heightWrite;
  heightWrite = swap;
  heightUniform.value = heightRead.texture;

  // Rain visual follows the storm cycle.
  const idx = Math.floor(simTime / STORM_PERIOD) + 1;
  const local = simTime % STORM_PERIOD;
  const rise = Math.min(1, local / 1.4);
  const fall = Math.max(0, Math.min(1, (7.2 - local) / 1.4));
  const rainAmt = Math.max(0, Math.min(rise, fall));
  rainMat.opacity = 0.08 + rainAmt * 0.42;

  const arr = rainGeo.attributes.position.array;
  for (let i = 0; i < RAIN_COUNT; i++) {
    const o = i * 6;
    const fall = dt * 2.7 * rainSpeed[i];
    arr[o + 1] -= fall;
    arr[o + 4] -= fall;
    if (arr[o + 4] < 0) {
      const x = (Math.random() - 0.5) * TERRAIN * 1.7;
      const z = (Math.random() - 0.5) * TERRAIN * 1.7;
      const y = 2.6;
      arr[o + 0] = x;
      arr[o + 1] = y;
      arr[o + 2] = z;
      arr[o + 3] = x;
      arr[o + 4] = y - 0.11;
      arr[o + 5] = z;
    }
  }
  rainGeo.attributes.position.needsUpdate = true;

  orbit += dt * 0.026;
  camera.position.set(Math.sin(orbit) * 3.3, 1.9, Math.cos(orbit) * 3.3);
  camera.lookAt(0, 0.28, 0);
  renderer.render(scene, camera);

  stormEl.textContent = String(idx);
  rainEl.textContent = `${Math.round(rainAmt * 38)} mm/h`;
  passesEl.textContent = `${((passes * DROPS * DROPS) / 1e6).toFixed(2)}M`;
};
renderer.setAnimationLoop(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
