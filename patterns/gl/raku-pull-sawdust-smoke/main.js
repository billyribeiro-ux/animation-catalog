/**
 * Raku pull. Everything on the page — the pot's arc from kiln mouth to sawdust bin, the
 * smoke column, the flame window, the falling temperature, the crackle and copper in the
 * glaze shader — is a pure function of one eased scroll progress, so any scroll position
 * is a stable, reproducible frame of the firing.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SMOOTH = 6;        // how fast eased progress chases the raw scroll position
const LIFT_END = 0.34;   // progress where the pot lands in the sawdust
const CRACKLE_AT = [0.5, 0.85]; // crackle webbing fades in across this window
const COPPER_AT = [0.66, 0.92]; // copper colors bloom across this window
const SMOKE_RISE = 4.6;  // height of the smoke column above the bin
const SMOKE_COUNT = 230; // smoke sprites in the column
// ---------------------------------------------------------------------------------------------

const stageEl = document.querySelector('.stage');
const tempEl = document.querySelector('[data-temp]');
const phaseEl = document.querySelector('[data-phase]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stageEl.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0e0a08');
scene.fog = new THREE.Fog('#0e0a08', 24, 80);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 160);

scene.add(new THREE.HemisphereLight(0x3a352e, 0x120e0b, 0.34));
const fill = new THREE.DirectionalLight(0x6f7f95, 0.5);
fill.position.set(6, 8, 6);
scene.add(fill);
const potLight = new THREE.PointLight(0xff7a30, 0, 24, 2);
scene.add(potLight);
const kilnLight = new THREE.PointLight(0xff8a3c, 0, 14, 2);
kilnLight.position.set(-0.8, 1.1, 0.3);
scene.add(kilnLight);

// --- floor, kiln, bin ---------------------------------------------------------------- them ---
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(90, 60),
  new THREE.MeshStandardMaterial({ color: 0x161210, roughness: 0.95 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

const brickMat = new THREE.MeshStandardMaterial({ color: 0x4a3629, roughness: 1 });
const kiln = new THREE.Group();
kiln.position.set(-1.8, 0, 0);
scene.add(kiln);
const kilnBody = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.3, 2.4), brickMat);
kilnBody.position.y = 1.15;
kiln.add(kilnBody);
const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.2, 0.7), brickMat);
chimney.position.set(-0.4, 2.9, 0);
kiln.add(chimney);
function mouthTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 70, 4, 64, 70, 64);
  grad.addColorStop(0, '#fff0d0');
  grad.addColorStop(0.3, '#ff9a3c');
  grad.addColorStop(0.7, '#c2400f');
  grad.addColorStop(1, '#31130a');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
const mouthMat = new THREE.MeshBasicMaterial({ map: mouthTexture(), toneMapped: true });
const mouth = new THREE.Mesh(new THREE.CircleGeometry(0.66, 24), mouthMat);
mouth.rotation.y = Math.PI / 2;
mouth.position.set(1.315, 0.95, 0);
kiln.add(mouth);

const binWalls = new THREE.MeshStandardMaterial({ color: 0x2b2019, roughness: 0.9 });
const bin = new THREE.Group();
bin.position.set(3.1, 0, 0);
scene.add(bin);
[[0, 0.45, -1.36, 3.2, 0.9, 0.12], [0, 0.45, 1.36, 3.2, 0.9, 0.12], [-1.54, 0.45, 0, 0.12, 0.9, 2.84], [1.54, 0.45, 0, 0.12, 0.9, 2.84]]
  .forEach(([x, y, z, w, h, d]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), binWalls);
    m.position.set(x, y, z);
    bin.add(m);
  });
const heapMat = new THREE.MeshStandardMaterial({ color: 0xd3ab79, roughness: 1 });
const heap = new THREE.Mesh(new THREE.SphereGeometry(1.45, 32, 20), heapMat);
heap.scale.set(1.12, 0.34, 0.98);
heap.position.y = 0.42;
bin.add(heap);

function emberTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,120,40,0.9)');
  grad.addColorStop(1, 'rgba(200,50,10,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
const EMBER_TEX = emberTexture();
const embers = [];
for (let i = 0; i < 6; i++) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map: EMBER_TEX, blending: THREE.AdditiveBlending, transparent: true, opacity: 0, depthWrite: false, fog: false,
  }));
  const a = i * 1.13;
  s.position.set(3.1 + Math.cos(a) * 0.8, 0.62 + 0.1 * Math.sin(a * 3), Math.sin(a) * 0.7);
  s.scale.setScalar(0.5 + 0.3 * Math.sin(a * 5));
  scene.add(s);
  embers.push(s);
}

// --- the pot -----------------------------------------------------------------------------------
const glazeUniforms = {
  uHeat: { value: 1 },
  uCrackle: { value: 0 },
  uCopper: { value: 0 },
  uKey: { value: new THREE.Vector3(0.55, 0.7, 0.45) },
  uFill: { value: new THREE.Vector3(-0.6, 0.2, 0.5) },
};
const glazeMat = new THREE.ShaderMaterial({
  uniforms: glazeUniforms,
  vertexShader: /* glsl */ `
    varying vec3 vN;
    varying vec2 vUv;
    varying vec3 vView;
    void main() {
      vN = normalize(normalMatrix * normal);
      vUv = uv;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vView = -mv.xyz;
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uHeat;
    uniform float uCrackle;
    uniform float uCopper;
    uniform vec3 uKey;
    uniform vec3 uFill;
    varying vec3 vN;
    varying vec2 vUv;
    varying vec3 vView;

    float hash21(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }
    float vnoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
        mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }
    float fbm(vec2 p) {
      return 0.6 * vnoise(p) + 0.3 * vnoise(p * 2.3) + 0.1 * vnoise(p * 5.1);
    }
    vec2 cells(vec2 q) {
      vec2 base = floor(q);
      float f1 = 8.0;
      float f2 = 8.0;
      for (int y = -1; y <= 1; y++) {
        for (int x = -1; x <= 1; x++) {
          vec2 cell = base + vec2(float(x), float(y));
          vec2 spot = cell + 0.5 + (vec2(hash21(cell), hash21(cell + 7.31)) - 0.5) * 0.85;
          float d = length(spot - q);
          if (d < f1) { f2 = f1; f1 = d; }
          else if (d < f2) { f2 = d; }
        }
      }
      return vec2(f1, f2);
    }

    void main() {
      vec3 n = normalize(vN);
      float diff = clamp(dot(n, normalize(uKey)), 0.0, 1.0);
      float back = clamp(dot(n, normalize(uFill)), 0.0, 1.0);

      vec2 q = vUv * vec2(15.0, 8.0);
      vec2 ff = cells(q);
      float crack = smoothstep(0.14, 0.02, ff.y - ff.x);
      float dome = 1.0 - smoothstep(0.0, 0.6, ff.x);

      float pat = fbm(vUv * vec2(6.0, 4.0) + 3.7);
      vec3 verdigris = vec3(0.24, 0.58, 0.5);
      vec3 bronze = vec3(0.58, 0.28, 0.3);
      vec3 copper = mix(verdigris, bronze, smoothstep(0.4, 0.62, pat));
      vec3 clay = mix(vec3(0.22, 0.15, 0.11), vec3(0.35, 0.23, 0.15), fbm(vUv * 9.0));

      vec3 base = mix(clay, copper, uCopper * smoothstep(0.44, 0.72, pat) * 0.85);
      base = mix(base, vec3(0.055, 0.05, 0.045), uCrackle * 0.5);
      base = mix(base, vec3(0.02), uCrackle * crack * 0.85);

      vec3 col = base * (0.3 + 0.85 * diff + 0.22 * back);
      vec3 hot = mix(vec3(1.0, 0.32, 0.05), vec3(1.0, 0.86, 0.58), smoothstep(0.5, 1.0, uHeat));
      col += hot * uHeat * (1.15 + 0.75 * dome);

      float rim = pow(1.0 - clamp(dot(n, normalize(vView)), 0.0, 1.0), 3.0);
      col += vec3(0.35, 0.4, 0.46) * rim * 0.22;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const profile = [
  [0.001, 0], [0.3, 0.02], [0.5, 0.16], [0.58, 0.48], [0.52, 0.82],
  [0.32, 1.02], [0.27, 1.1], [0.35, 1.16], [0.3, 1.22],
].map(([r, y]) => new THREE.Vector2(r, y));
const pot = new THREE.Mesh(new THREE.LatheGeometry(profile, 48), glazeMat);
const potGroup = new THREE.Group();
pot.scale.setScalar(1.1);
potGroup.add(pot);
scene.add(potGroup);

// tongs: two steel arms reaching the rim from above
const steelMat = new THREE.MeshStandardMaterial({ color: 0x2a2d33, metalness: 0.85, roughness: 0.4 });
const tongs = new THREE.Group();
const armL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 2.2), steelMat);
armL.position.set(-0.14, 0.1, 0.9);
armL.rotation.y = 0.18;
const armR = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 2.2), steelMat);
armR.position.set(0.14, 0.1, 0.9);
armR.rotation.y = -0.18;
const cross = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.09, 0.3), steelMat);
cross.position.set(0, 0.12, 1.9);
tongs.add(armL, armR, cross);
scene.add(tongs);

// --- smoke --------------------------------------------------------------------------------------
function smokeTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(190,180,168,0.55)');
  grad.addColorStop(0.6, 'rgba(170,160,150,0.22)');
  grad.addColorStop(1, 'rgba(160,150,140,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
const smokeGeo = new THREE.BufferGeometry();
const smokePos = new Float32Array(SMOKE_COUNT * 3);
const smokeSeed = new Float32Array(SMOKE_COUNT);
for (let i = 0; i < SMOKE_COUNT; i++) smokeSeed[i] = Math.random();
smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3));
smokeGeo.setAttribute('aSeed', new THREE.BufferAttribute(smokeSeed, 1));
const smokeUniforms = {
  uProgress: { value: 0 },
  uPx: { value: 700 },
  uRise: { value: SMOKE_RISE },
  uMap: { value: smokeTexture() },
};
const smokeMat = new THREE.ShaderMaterial({
  uniforms: smokeUniforms,
  transparent: true,
  depthWrite: false,
  vertexShader: /* glsl */ `
    uniform float uProgress;
    uniform float uPx;
    uniform float uRise;
    attribute float aSeed;
    varying float vAlpha;
    void main() {
      float s = aSeed;
      float win = smoothstep(0.34, 0.44, uProgress) * (1.0 - smoothstep(0.84, 0.985, uProgress));
      float cyc = fract(s * 13.7 + uProgress * (2.0 + s * 2.0) * 3.0);
      float ang = s * 43.0 + cyc * 4.0;
      vec3 p = vec3(3.1, 0.8, 0.0);
      p.x += cos(ang) * (0.3 + cyc * 1.4) + sin(cyc * 9.0 + s * 20.0) * 0.3;
      p.y += cyc * uRise;
      p.z += sin(ang) * (0.26 + cyc * 1.1) + cos(cyc * 7.0 + s * 30.0) * 0.22;
      vAlpha = win * smoothstep(0.02, 0.2, cyc) * (1.0 - smoothstep(0.55, 0.98, cyc)) * 0.62;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      float dist = max(1.0, -mv.z);
      gl_PointSize = (0.14 + 1.05 * cyc * cyc) * uPx / dist;
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uMap;
    varying float vAlpha;
    void main() {
      float a = texture2D(uMap, gl_PointCoord).a * vAlpha;
      if (a < 0.01) discard;
      gl_FragColor = vec4(vec3(0.72, 0.69, 0.65), a);
    }
  `,
});
const smoke = new THREE.Points(smokeGeo, smokeMat);
smoke.frustumCulled = false;
scene.add(smoke);

// --- flames in the bin --------------------------------------------------------------------------
function flameMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uPhase: { value: 0 }, uGain: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uPhase;
      uniform float uGain;
      varying vec2 vUv;
      float hash21(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float fbm(vec2 p) {
        return 0.6 * vnoise(p) + 0.3 * vnoise(p * 2.7 + 1.3) + 0.1 * vnoise(p * 6.1);
      }
      void main() {
        vec2 p = vUv;
        float n = fbm(vec2(p.x * 3.0 + uPhase * 2.0, p.y * 1.6 - uPhase * 6.0));
        float body = (1.0 - p.y) * (0.5 + 0.9 * n);
        float a = smoothstep(0.3, 0.85, body)
          * smoothstep(0.0, 0.18, p.x) * smoothstep(1.0, 0.82, p.x)
          * smoothstep(0.0, 0.1, p.y);
        vec3 col = mix(vec3(1.0, 0.5, 0.1), vec3(1.0, 0.88, 0.5), body);
        gl_FragColor = vec4(col * a * uGain, 1.0);
      }
    `,
  });
}
const flames = [];
for (let i = 0; i < 3; i++) {
  const mat = flameMaterial();
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 1.25), mat);
  plane.position.set(3.1 + (i - 1) * 0.75, 1.05, (i % 2 ? 0.4 : -0.3));
  plane.rotation.y = 0.4 * (i - 1);
  scene.add(plane);
  flames.push({ mat, seed: i * 1.7 });
}

// --- scroll progress ----------------------------------------------------------------------------
const track = document.querySelector('[data-track]');
const state = { target: 0, value: 0 };
function readScroll() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  state.target = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
}
window.addEventListener('scroll', readScroll, { passive: true });
readScroll();

const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const PATH = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-0.6, 0.95, 0),
  new THREE.Vector3(0.1, 2.4, 0.25),
  new THREE.Vector3(1.8, 2.7, 0),
  new THREE.Vector3(3.1, 2.0, -0.1),
  new THREE.Vector3(3.1, 1.1, 0),
]);

function apply(p) {
  const lift = smoothstep(0.03, LIFT_END, p);
  const heat = Math.pow(Math.max(0, 1 - smoothstep(0.1, 0.88, p)), 1.35);
  const crackle = smoothstep(CRACKLE_AT[0], CRACKLE_AT[1], p);
  const copper = smoothstep(COPPER_AT[0], COPPER_AT[1], p);
  const kiln = 0.14 + 0.86 * (1 - smoothstep(0.14, 0.4, p));
  const burn = smoothstep(0.42, 0.72, p);
  const flameWin = smoothstep(0.38, 0.5, p) * (1 - smoothstep(0.6, 0.8, p));
  const emberWin = smoothstep(0.42, 0.55, p) * (1 - smoothstep(0.72, 0.9, p));

  const pos = PATH.getPoint(lift);
  const sink = smoothstep(0.38, 0.54, p);
  pos.y -= sink * 0.62;
  potGroup.position.copy(pos);
  potGroup.rotation.y = p * 2.6;

  glazeUniforms.uHeat.value = heat;
  glazeUniforms.uCrackle.value = crackle;
  glazeUniforms.uCopper.value = copper;
  potLight.intensity = 320 * heat + 16;
  potLight.position.set(pos.x, pos.y + 0.4, pos.z + 0.3);
  kilnLight.intensity = 150 * kiln;
  mouthMat.color.setScalar(0.25 + 0.75 * kiln);

  heapMat.color.setHex(0xd3ab79).lerp(new THREE.Color(0x2e251c), burn);
  embers.forEach((s, i) => {
    s.material.opacity = emberWin * (0.5 + 0.4 * Math.sin(i * 2.3));
  });
  flames.forEach((f, i) => {
    f.mat.uniforms.uPhase.value = p * (6 + f.seed * 2);
    f.mat.uniforms.uGain.value = flameWin * (1.2 + 0.5 * Math.sin(p * 40 + f.seed * 9));
  });

  smokeUniforms.uProgress.value = p;

  tongs.visible = p < LIFT_END + 0.1;
  tongs.position.set(pos.x, pos.y + 0.62, pos.z);
  tongs.rotation.z = 0.55 * (1 - lift);

  // cooled beat: push in on the ware so the crackle and copper read at full size
  const zoom = smoothstep(0.62, 0.92, p);
  const camX = Math.sin(p * 2.2) * 0.5;
  const camY = 2.7 - 0.35 * p;
  camera.position.set(
    camX + (2.7 - camX) * zoom,
    camY + (1.45 - camY) * zoom,
    6.6 + (2.45 - 6.6) * zoom
  );
  camera.lookAt(-0.3 + 2.9 * zoom, 1.0 + 0.15 * zoom, 0);

  const temp = Math.round(38 + (962 - 38) * Math.pow(1 - p, 1.7));
  tempEl.textContent = `${temp}°C`;
  phaseEl.textContent = p < 0.34 ? 'PULL' : p < 0.58 ? 'REDUCTION' : p < 0.85 ? 'CRACKLE' : 'COOLED';
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.value += (state.target - state.value) * (1 - Math.exp(-SMOOTH * dt));
  if (Math.abs(state.target - state.value) < 0.0004) state.value = state.target;
  apply(state.value);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  smokeUniforms.uPx.value = renderer.domElement.height * 0.8;
}
window.addEventListener('resize', resize);
resize();
apply(0);
renderer.render(scene, camera);
requestAnimationFrame(frame);
