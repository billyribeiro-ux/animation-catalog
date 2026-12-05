/**
 * Stop-and-go traffic waves on a ring road, simulated on the GPU.
 *
 * Each car is one texel of a 64x1 float texture holding (arclength, speed, brake). A
 * ping-pong pass evaluates the Intelligent Driver Model per car: desired gap, safe
 * following distance, acceleration, one scheduled hard braker as the perturbation. A
 * cluster of cars is pre-seeded into a standing jam so the shock front exists from the
 * first frame; it dissolves at the front while piling up at the tail, travelling against
 * the flow around the ring. The instanced render fetches the same texture in its vertex
 * shader: bodies, tail-light bars, head-light bars and additive glow quads all place and
 * light themselves from simulation state alone, and the road samples the same state for
 * brake-light reflections on the asphalt.
 */
import * as THREE from 'three';
import { GPUComputationRenderer } from 'three/addons/misc/GPUComputationRenderer.js';

// --- Tunables ---------------------------------------------------------------------------------
const CARS = 64; // cars, and texels of the state texture
const RING = 6.2; // ring radius in world units
const CARLEN = 0.3; // car length in world units (geometry only)
const V0 = 0.8; // desired speed, world units per sim second
const ACCEL = 0.5; // IDM a: maximum acceleration
const BRAKE = 1.1; // IDM b: comfortable deceleration
const HEADWAY = 0.45; // IDM T: desired time headway in sim seconds
const MIN_GAP = 0.055; // IDM s0: standstill gap
const SIM_DT = 0.045; // seconds per simulation step
const SPEEDUP = 5; // sim seconds per real second
const PERTURB_PERIOD = 7; // seconds between scheduled hard brakes
const JAM_CARS = 13; // cars pre-seeded into the standing jam
const JAM_GAP = 0.345; // arclength between cars inside the seed jam
const VIEW_X = 1.1; // scene offset to the right so copy owns the left edge
const CAM_DIST = 14.5; // camera distance from the ring centre
const CAM_HEIGHT = 4.6; // camera elevation
const DRIFT = 0.02; // camera orbit speed, radians per real second
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const clockEl = document.querySelector('[data-clock]');
const brakerEl = document.querySelector('[data-braker]');
const CIRC = 2 * Math.PI * RING;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#06090f');

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);

const world = new THREE.Group();
world.position.x = VIEW_X;
scene.add(world);

// --- Simulation -------------------------------------------------------------------------------
const gpu = new GPUComputationRenderer(CARS, 1, renderer);
gpu.setDataType(THREE.FloatType);
const stateVar = gpu.addVariable(
  'textureState',
  /* glsl */ `
    uniform float uDt;
    uniform float uCirc;
    uniform float uPulse;
    uniform float uBraker;
    uniform float uCars;

    void main() {
      vec2 uv = gl_FragCoord.xy / resolution;
      vec2 e = vec2(1.0 / resolution.x, 0.0);
      vec4 me = texture2D(textureState, uv);
      float s = me.x;
      float v = me.y;
      float br = me.z;

      vec4 lead = texture2D(textureState, vec2(fract(uv.x + e.x), uv.y));
      float gap = fract(lead.x - s) * uCirc - ${CARLEN.toFixed(4)};
      gap = max(gap, 0.01);
      float dv = v - lead.y;
      float sStar = ${MIN_GAP.toFixed(4)} + max(0.0, ${HEADWAY.toFixed(3)} * v + v * dv / (2.0 * sqrt(${ACCEL.toFixed(3)} * ${BRAKE.toFixed(3)})));
      float acc = ${ACCEL.toFixed(3)} * (1.0 - pow(v / ${V0.toFixed(3)}, 4.0) - (sStar * sStar) / (gap * gap));

      float id = (gl_FragCoord.x - 0.5) / resolution.x * uCars;
      float isBraker = 1.0 - step(0.5, abs(id - uBraker));
      acc -= uPulse * 2.2 * isBraker;

      br = clamp(br * 0.92 + step(0.10, -acc) * 0.5 + (1.0 - smoothstep(0.02, 0.14, v)) * 0.45 + uPulse * isBraker, 0.0, 1.0);
      v = clamp(v + acc * uDt, 0.0, ${V0.toFixed(3)});
      s = fract(s + v * uDt / uCirc);
      gl_FragColor = vec4(s, v, br, id / uCars);
    }
  `,
  (() => {
    const texture = gpu.createTexture();
    const data = texture.image.data;
    const jamLen = JAM_CARS * JAM_GAP;
    const freeGap = (CIRC - jamLen) / (CARS - JAM_CARS);
    let sArc = 0;
    for (let i = 0; i < CARS; i++) {
      const inJam = i >= 8 && i < 8 + JAM_CARS;
      data[i * 4 + 0] = (sArc % CIRC) / CIRC;
      data[i * 4 + 1] = inJam ? 0.015 + Math.random() * 0.01 : 0.52 + Math.random() * 0.06;
      data[i * 4 + 2] = inJam ? 0.8 : 0;
      data[i * 4 + 3] = i / CARS;
      sArc += inJam ? JAM_GAP : freeGap;
    }
    return texture;
  })()
);
gpu.setVariableDependencies(stateVar, [stateVar]);
stateVar.material.uniforms.uDt = { value: SIM_DT };
stateVar.material.uniforms.uCirc = { value: CIRC };
stateVar.material.uniforms.uPulse = { value: 0 };
stateVar.material.uniforms.uBraker = { value: 0 };
stateVar.material.uniforms.uCars = { value: CARS };
const gpuError = gpu.init();
if (gpuError !== null) console.error(gpuError);

const stateUniform = { value: gpu.getCurrentRenderTarget(stateVar).texture };

// --- Car meshes: bodies, tail bars, head bars, glow quads, all placed from sim state ----------
const carVertex = /* glsl */ `
  attribute float aId;
  uniform sampler2D uState;
  uniform float uCars;
  uniform float uRing;
  varying vec3 vN;
  varying float vSpeed;
  varying float vBrake;
  varying float vHue;
  void main() {
    vec4 st = texture2D(uState, vec2((aId + 0.5) / uCars, 0.5));
    float ang = st.x * 6.2831853;
    vec3 radial = vec3(cos(ang), 0.0, sin(ang));
    vec3 tg = vec3(-sin(ang), 0.0, cos(ang));
    vec3 wp = radial * uRing + tg * position.x + vec3(0.0, 1.0, 0.0) * position.y + radial * position.z;
    vN = tg * normal.x + vec3(0.0, 1.0, 0.0) * normal.y + radial * normal.z;
    vSpeed = st.y;
    vBrake = st.z;
    vHue = fract(sin(aId * 12.99) * 437.5);
    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  }
`;
const carFragment = /* glsl */ `
  uniform float uMode;
  varying vec3 vN;
  varying float vSpeed;
  varying float vBrake;
  varying float vHue;
  void main() {
    vec3 n = normalize(vN);
    float dif = max(dot(n, normalize(vec3(0.35, 0.85, 0.4))), 0.0);
    vec3 col;
    if (uMode < 0.5) {
      vec3 paint = mix(vec3(0.10, 0.125, 0.17), vec3(0.23, 0.185, 0.15), vHue);
      col = paint * (0.3 + 0.9 * dif);
      col += vec3(0.42, 0.52, 0.66) * pow(max(dot(n, normalize(vec3(0.3, 1.0, 0.35))), 0.0), 24.0) * 0.4;
    } else if (uMode < 1.5) {
      col = vec3(0.35, 0.05, 0.04) * (0.4 + dif * 0.3) + vec3(1.4, 0.18, 0.08) * vBrake * 2.2;
    } else {
      col = vec3(1.25, 1.05, 0.72) * (0.95 + dif * 0.25);
    }
    gl_FragColor = vec4(col, 1.0);
  }
`;
const makeCarMesh = (geometry, mode) => {
  const material = new THREE.ShaderMaterial({
    uniforms: { uState: stateUniform, uCars: { value: CARS }, uRing: { value: RING }, uMode: { value: mode } },
    vertexShader: carVertex,
    fragmentShader: carFragment,
  });
  const ids = new Float32Array(CARS);
  for (let i = 0; i < CARS; i++) ids[i] = i;
  geometry.setAttribute('aId', new THREE.InstancedBufferAttribute(ids, 1));
  const mesh = new THREE.InstancedMesh(geometry, material, CARS);
  mesh.frustumCulled = false;
  return mesh;
};
world.add(makeCarMesh(new THREE.BoxGeometry(CARLEN, 0.055, 0.14), 0));
world.add(makeCarMesh(new THREE.BoxGeometry(0.025, 0.032, 0.115).translate(-CARLEN / 2 + 0.012, 0.018, 0), 1));
world.add(makeCarMesh(new THREE.BoxGeometry(0.025, 0.028, 0.105).translate(CARLEN / 2 - 0.012, 0.022, 0), 2));

// Additive glow quads, billboarded in the vertex shader, one per light.
const glowVertex = /* glsl */ `
  attribute float aId;
  uniform sampler2D uState;
  uniform float uCars;
  uniform float uRing;
  uniform float uOffset;
  uniform float uKind;
  varying vec2 vUv;
  varying float vBrake;
  varying float vSpeed;
  varying float vHue;
  void main() {
    vec4 st = texture2D(uState, vec2((aId + 0.5) / uCars, 0.5));
    float ang = st.x * 6.2831853;
    vec3 radial = vec3(cos(ang), 0.0, sin(ang));
    vec3 tg = vec3(-sin(ang), 0.0, cos(ang));
    float lift = uKind < 0.5 ? 0.05 : 0.055;
    vec3 wp = radial * uRing + tg * uOffset + vec3(0.0, lift, 0.0);
    vec4 mv = viewMatrix * vec4(wp, 1.0);
    float size = uKind < 0.5 ? (0.1 + st.z * 0.44) : 0.115;
    mv.xy += position.xy * size;
    vUv = uv;
    vBrake = st.z;
    vSpeed = st.y;
    vHue = fract(sin(aId * 12.99) * 437.5);
    gl_Position = projectionMatrix * mv;
  }
`;
const glowFragment = /* glsl */ `
  uniform float uKind;
  varying vec2 vUv;
  varying float vBrake;
  varying float vSpeed;
  varying float vHue;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    float fall = exp(-d * d * 4.0) * (1.0 - smoothstep(0.82, 1.0, d));
    vec3 col;
    if (uKind < 0.5) {
      vec3 hot = vec3(1.5, 0.17, 0.07);
      vec3 dim = vec3(0.3, 0.035, 0.03);
      col = mix(dim, hot, clamp(vBrake, 0.0, 1.0));
    } else {
      vec3 warm = vec3(1.15, 0.98, 0.72);
      vec3 cool = vec3(0.9, 1.0, 1.2);
      col = mix(warm, cool, vHue) * (0.5 + 0.5 * clamp(vSpeed / 0.55, 0.0, 1.0));
    }
    gl_FragColor = vec4(col * fall, 1.0);
  }
`;
const makeGlowMesh = (offset, kind) => {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uState: stateUniform,
      uCars: { value: CARS },
      uRing: { value: RING },
      uOffset: { value: offset },
      uKind: { value: kind },
    },
    vertexShader: glowVertex,
    fragmentShader: glowFragment,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const ids = new Float32Array(CARS);
  for (let i = 0; i < CARS; i++) ids[i] = i;
  const geometry = new THREE.PlaneGeometry(1, 1);
  geometry.setAttribute('aId', new THREE.InstancedBufferAttribute(ids, 1));
  const mesh = new THREE.InstancedMesh(geometry, material, CARS);
  mesh.frustumCulled = false;
  return mesh;
};
world.add(makeGlowMesh(-CARLEN / 2 + 0.012, 0));
world.add(makeGlowMesh(CARLEN / 2 - 0.012, 1));

// --- Road with live brake-light reflections ---------------------------------------------------
const roadMat = new THREE.ShaderMaterial({
  uniforms: { uRing: { value: RING }, uCirc: { value: CIRC }, uCars: { value: CARS }, uState: stateUniform },
  vertexShader: /* glsl */ `
    varying vec3 vW;
    void main() {
      vW = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uRing;
    uniform float uCirc;
    uniform float uCars;
    uniform sampler2D uState;
    varying vec3 vW;
    float hash01(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }
    void main() {
      float rad = length(vW.xz);
      float ang01 = fract(atan(vW.z, vW.x) / 6.2831853);
      vec3 col = vec3(0.042, 0.05, 0.061) * (0.82 + 0.36 * hash01(floor(vec2(ang01 * 420.0, rad * 90.0))));
      float mid = exp(-pow((rad - uRing) * 26.0, 2.0));
      float dash = step(0.55, fract(ang01 * uCars));
      col += vec3(0.78, 0.72, 0.54) * mid * dash * 0.2;
      float edge = exp(-pow((abs(rad - uRing) - 0.21) * 40.0, 2.0));
      col += vec3(0.55, 0.17, 0.12) * edge * 0.18;
      // reflections: sample the four texels nearest in angle, red for brakes, warm for flow
      float f = ang01 * uCars - 0.5;
      float base = (floor(f) + 0.5) / uCars;
      float e = 1.0 / uCars;
      float red = 0.0;
      float warm = 0.0;
      for (int k = -1; k <= 2; k++) {
        vec4 st = texture2D(uState, vec2(fract(base + float(k) * e), 0.5));
        float d = abs(fract(ang01 - st.x + 0.5) - 0.5) * uCirc;
        float w = exp(-d * d * 2.4);
        red += st.z * w;
        warm += (1.0 - st.z) * st.y * w;
      }
      float band = exp(-pow((rad - uRing) * 6.5, 2.0));
      col += vec3(1.0, 0.12, 0.05) * red * 0.3 * band;
      col += vec3(1.0, 0.88, 0.6) * warm * 0.1 * band;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const road = new THREE.Mesh(new THREE.RingGeometry(RING - 0.32, RING + 0.32, 200, 1), roadMat);
road.rotation.x = -Math.PI / 2;
road.position.y = 0.01;
world.add(road);

// --- Ground: dark asphalt plain falling off to the background, with lamp spill ----------------
const groundMat = new THREE.ShaderMaterial({
  uniforms: { uRing: { value: RING } },
  vertexShader: /* glsl */ `
    varying vec3 vW;
    void main() {
      vW = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uRing;
    varying vec3 vW;
    float hash01(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }
    void main() {
      float rad = length(vW.xz);
      vec3 col = mix(vec3(0.024, 0.03, 0.041), vec3(0.005, 0.007, 0.011), smoothstep(3.0, 14.0, rad));
      col *= 0.85 + 0.3 * hash01(floor(vW.xz * 24.0));
      float spill = exp(-pow((rad - uRing + 0.2) * 0.5, 2.0));
      col += vec3(1.0, 0.62, 0.34) * spill * 0.05;
      for (int i = 0; i < 8; i++) {
        float a = float(i) / 8.0 * 6.2831853 + 0.35;
        vec2 lp = vec2(cos(a), sin(a)) * (uRing + 1.7);
        float d = distance(vW.xz, lp);
        col += vec3(1.0, 0.68, 0.38) * exp(-d * d * 0.55) * 0.14;
      }
      col = mix(col, vec3(0.024, 0.035, 0.059), smoothstep(9.5, 15.0, rad));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const ground = new THREE.Mesh(new THREE.CircleGeometry(16, 48), groundMat);
ground.rotation.x = -Math.PI / 2;
world.add(ground);

// --- Street lamps: warm sprite halos just outside the ring ------------------------------------
const lampTex = (() => {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
for (let i = 0; i < 8; i++) {
  const lampMat = new THREE.SpriteMaterial({
    map: lampTex,
    color: 0xffb26b,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const lamp = new THREE.Sprite(lampMat);
  const a = (i / 8) * Math.PI * 2 + 0.35;
  lamp.position.set(Math.cos(a) * (RING + 1.7), 1.15, Math.sin(a) * (RING + 1.7));
  lamp.scale.setScalar(0.9);
  world.add(lamp);
}

// --- Loop -------------------------------------------------------------------------------------
let lastNow = performance.now() / 1000;
let simTime = 0;
let simDebt = 0;
let orbit = 0.9;

const pulseCurve = (local) => {
  const rise = Math.min(1, local / 0.5);
  const fall = Math.max(0, Math.min(1, (1.6 - local) / 0.6));
  return Math.max(0, Math.min(rise, fall));
};

const frame = () => {
  const now = performance.now() / 1000;
  const dt = Math.min(0.1, now - lastNow);
  lastNow = now;
  simTime += dt * SPEEDUP;

  const idx = Math.floor(simTime / PERTURB_PERIOD);
  const local = simTime % PERTURB_PERIOD;
  stateVar.material.uniforms.uPulse.value = pulseCurve(local);
  stateVar.material.uniforms.uBraker.value = idx % CARS;

  simDebt += dt * SPEEDUP;
  let steps = 0;
  while (simDebt >= SIM_DT && steps < 8) {
    gpu.compute();
    simDebt -= SIM_DT;
    steps++;
  }
  stateUniform.value = gpu.getCurrentRenderTarget(stateVar).texture;

  orbit += dt * DRIFT;
  camera.position.set(VIEW_X + Math.sin(orbit) * CAM_DIST, CAM_HEIGHT, Math.cos(orbit) * CAM_DIST);
  camera.lookAt(VIEW_X, -0.5, 0);
  renderer.render(scene, camera);

  const mins = Math.floor(simTime / 60);
  const secs = Math.floor(simTime % 60);
  clockEl.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  brakerEl.textContent =
    stateVar.material.uniforms.uPulse.value > 0.25
      ? `car ${stateVar.material.uniforms.uBraker.value.toFixed(0)} braking hard`
      : 'brake front travelling';
};
renderer.setAnimationLoop(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
