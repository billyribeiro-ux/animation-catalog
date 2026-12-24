/**
 * Acoustic Chladni Sand Plate
 *
 * A square brushed-brass Chladni plate in WebGL with 22,000 ivory quartz grains simulated
 * in real time. Each grain descends the squared amplitude of the standing-wave eigenmode
 * f(x, y) = cos(n·π·x)cos(m·π·y) + s·cos(m·π·x)cos(n·π·y) while acoustic jitter kicks grains
 * off vibrating antinodes until crisp nodal geometry emerges.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const GRAIN_COUNT = 22000;
const MODES = [
  { hz: 320, n: 1, m: 2, sign: -1, label: 'Mode (1, 2) · Cross' },
  { hz: 680, n: 3, m: 5, sign: 1, label: 'Mode (3, 5) · Star Lattice' },
  { hz: 1140, n: 5, m: 8, sign: -1, label: 'Mode (5, 8) · Filigree' },
];
const SETTLE_RATE = 0.022; // gradient-descent pull toward nodal lines per sub-step
const JITTER_SCALE = 0.046; // acoustic kick off antinodes
const AUTO_STEP_DELAY = 1.08; // seconds before harmonic sweep advances from 680 Hz to 1140 Hz
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = document.querySelector('[data-stage]');
const hzOut = document.querySelector('[data-hz]');
const modeOut = document.querySelector('[data-mode]');
const stepBtn = document.querySelector('[data-step]');
const pills = [...document.querySelectorAll('[data-preset]')];

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 40);
camera.position.set(0, 4.9, 6.4);
camera.lookAt(0, -0.1, 0);

const rig = new THREE.Group();
scene.add(rig);

// Dark slate/walnut lab bench beneath the plate
const benchGeo = new THREE.PlaneGeometry(18, 18);
const benchMat = new THREE.ShaderMaterial({
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vec2 p = vUv - 0.5;
      float r = length(p);
      // Warm overhead lab lamp pool fading into dark bench
      float pool = smoothstep(0.45, 0.05, r);
      vec3 darkBench = vec3(0.055, 0.048, 0.042);
      vec3 litBench = vec3(0.145, 0.118, 0.088);
      vec3 col = mix(darkBench, litBench, pool * 0.85);
      // Soft contact shadow directly under the square brass plate
      vec2 q = abs(p) * 18.0;
      float boxShadow = smoothstep(2.65, 2.05, max(q.x, q.y));
      col *= (1.0 - boxShadow * 0.72);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const bench = new THREE.Mesh(benchGeo, benchMat);
bench.rotation.x = -Math.PI / 2;
bench.position.y = -0.28;
rig.add(bench);

// Square brushed warm brass Chladni plate (custom shader for authentic anisotropic brass sheen)
const PLATE_SIZE = 4.25;
const plateGeo = new THREE.BoxGeometry(PLATE_SIZE, 0.14, PLATE_SIZE);
const plateUniforms = {
  uExcite: { value: 0 },
  uModeIdx: { value: 0 },
};
const plateMat = new THREE.ShaderMaterial({
  uniforms: plateUniforms,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    varying vec3 vNormal;
    varying vec3 vWorldPos;
    varying vec3 vLocalPos;
    void main() {
      vUv = uv;
      vLocalPos = position;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      vNormal = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uExcite;
    varying vec2 vUv;
    varying vec3 vNormal;
    varying vec3 vWorldPos;
    varying vec3 vLocalPos;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    void main() {
      vec3 N = normalize(vNormal);
      vec3 V = normalize(cameraPosition - vWorldPos);
      vec3 L1 = normalize(vec3(-3.2, 6.4, 3.8));
      vec3 L2 = normalize(vec3(4.5, 4.0, -2.5));
      vec3 H1 = normalize(L1 + V);
      vec3 H2 = normalize(L2 + V);

      // Top face coordinates in [-1, 1]
      vec2 p = vLocalPos.xz / 2.125;
      float isTop = smoothstep(0.6, 0.9, N.y);

      // Fine brushed brass grain (radial + linear micro-scratches)
      float grain = hash21(vec2(floor(p.x * 260.0), floor(p.y * 18.0))) * 0.5
                  + hash21(vec2(floor(p.x * 16.0), floor(p.y * 260.0))) * 0.5;
      float radial = length(p);
      float patina = smoothstep(1.25, 0.2, radial);

      // Warm dark-aged brass palette so ivory sand has strong luminous contrast
      vec3 brassDeep = vec3(0.24, 0.165, 0.072);
      vec3 brassWarm = vec3(0.56, 0.40, 0.175);
      vec3 brassSpec = vec3(0.95, 0.80, 0.46);

      float ndl1 = max(dot(N, L1), 0.0);
      float ndl2 = max(dot(N, L2), 0.0);
      float spec1 = pow(max(dot(N, H1), 0.0), 28.0);
      float spec2 = pow(max(dot(N, H2), 0.0), 16.0);

      vec3 col = mix(brassDeep, brassWarm, 0.25 + 0.55 * ndl1 + 0.20 * ndl2);
      col *= (0.86 + 0.22 * patina) * (0.93 + 0.12 * grain);
      col += brassSpec * (spec1 * 0.42 + spec2 * 0.18);

      // Engraved outer hairline border and corner registration ticks on top face
      float edgeDist = max(abs(p.x), abs(p.y));
      float borderLine = smoothstep(0.952, 0.957, edgeDist) * (1.0 - smoothstep(0.962, 0.967, edgeDist));
      col = mix(col, brassSpec * 0.85, borderLine * 0.55 * isTop);

      // Beveled edge highlight
      float edgeCatch = smoothstep(0.975, 1.0, edgeDist) * isTop;
      col += brassSpec * edgeCatch * 0.35;

      // Side thickness of brass plate catches brighter machined sheen
      if (isTop < 0.5) {
        col = mix(brassDeep * 1.1, brassWarm * 1.15, ndl1 * 0.7 + 0.3) + brassSpec * spec1 * 0.55;
      }

      // Subtle acoustic resonance shimmer during transition
      col += brassSpec * uExcite * 0.06 * isTop;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const plateMesh = new THREE.Mesh(plateGeo, plateMat);
rig.add(plateMesh);

// Central machined steel driver bolt holding the Chladni plate
const boltGeo = new THREE.CylinderGeometry(0.14, 0.17, 0.11, 24);
const boltMat = new THREE.MeshStandardMaterial({
  color: 0xd8c394,
  metalness: 0.75,
  roughness: 0.32,
});
const bolt = new THREE.Mesh(boltGeo, boltMat);
bolt.position.y = 0.11;
rig.add(bolt);

// Lights for the bolt & accents
const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.7);
keyLight.position.set(-4, 8, 5);
scene.add(keyLight);
scene.add(new THREE.AmbientLight(0x524432, 0.9));

// --- Quartz Sand Particle System --------------------------------------------------------------
const positions = new Float32Array(GRAIN_COUNT * 3);
const seeds = new Float32Array(GRAIN_COUNT);
const uPos = new Float32Array(GRAIN_COUNT);
const vPos = new Float32Array(GRAIN_COUNT);

// Deterministic PRNG for clean, repeatable sand distribution
let rngState = 133791;
function rand() {
  rngState = (rngState * 16807) % 2147483647;
  return (rngState - 1) / 2147483646;
}

for (let i = 0; i < GRAIN_COUNT; i++) {
  uPos[i] = (rand() * 2 - 1) * 0.94;
  vPos[i] = (rand() * 2 - 1) * 0.94;
  seeds[i] = rand();
}

const sandGeo = new THREE.BufferGeometry();
const posAttr = new THREE.BufferAttribute(positions, 3);
sandGeo.setAttribute('position', posAttr);
sandGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

const sandUniforms = {
  uPixelRatio: { value: Math.min(window.devicePixelRatio, 1.5) },
};

const sandMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: sandUniforms,
  vertexShader: /* glsl */ `
    attribute float aSeed;
    uniform float uPixelRatio;
    varying float vSeed;
    varying float vBounce;
    void main() {
      vSeed = aSeed;
      vBounce = clamp((position.y - 0.085) * 4.0, 0.0, 1.0);
      vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = (2.15 + aSeed * 1.45) * uPixelRatio * (7.2 / max(-mvPos.z, 1.0));
      gl_Position = projectionMatrix * mvPos;
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vSeed;
    varying float vBounce;
    void main() {
      vec2 d = gl_PointCoord - 0.5;
      float r2 = dot(d, d);
      if (r2 > 0.25) discard;
      float soft = smoothstep(0.25, 0.04, r2);
      vec3 ivoryA = vec3(0.97, 0.94, 0.86);
      vec3 ivoryB = vec3(0.90, 0.85, 0.74);
      vec3 col = mix(ivoryB, ivoryA, vSeed);
      col += vec3(0.12, 0.10, 0.06) * vBounce;
      gl_FragColor = vec4(col, soft * 0.94);
    }
  `,
});

const sandPoints = new THREE.Points(sandGeo, sandMat);
rig.add(sandPoints);

// --- Chladni Eigenmode Physics ----------------------------------------------------------------
const HALF_PLATE = PLATE_SIZE * 0.47;
const PI = Math.PI;

let modeIndex = 0;
let excite = 0;
let pendingSweepAt = -1;

function evalChladni(u, v, n, m, sign) {
  const nu = n * PI * u;
  const mv = m * PI * v;
  const mu = m * PI * u;
  const nv = n * PI * v;
  return Math.cos(nu) * Math.cos(mv) + sign * Math.cos(mu) * Math.cos(nv);
}

function stepSand(subSteps, jitterBoost) {
  const mode = MODES[modeIndex];
  const n = mode.n;
  const m = mode.m;
  const sign = mode.sign;
  const nPi = n * PI;
  const mPi = m * PI;
  const invFreqNorm = 1.0 / Math.max(n + m, 3);

  for (let s = 0; s < subSteps; s++) {
    const jitter = JITTER_SCALE * (0.28 + jitterBoost * 1.65);
    const pull = SETTLE_RATE * (1.0 + jitterBoost * 0.75);

    for (let i = 0; i < GRAIN_COUNT; i++) {
      let u = uPos[i];
      let v = vPos[i];

      const cnu = Math.cos(nPi * u);
      const snu = Math.sin(nPi * u);
      const cmv = Math.cos(mPi * v);
      const smv = Math.sin(mPi * v);
      const cmu = Math.cos(mPi * u);
      const smu = Math.sin(mPi * u);
      const cnv = Math.cos(nPi * v);
      const snv = Math.sin(nPi * v);

      const val = cnu * cmv + sign * cmu * cnv;
      const absVal = Math.abs(val);

      // Analytical gradient of f(u, v)
      const gx = -nPi * snu * cmv - sign * mPi * smu * cnv;
      const gy = -mPi * cnu * smv - sign * nPi * cmu * snv;
      const gLen = Math.hypot(gx, gy) + 0.0001;

      // Descend |f| toward the nodal line f = 0
      const step = val * pull * invFreqNorm * 4.2;
      u -= (gx / gLen) * step;
      v -= (gy / gLen) * step;

      // Acoustic kick proportional to local vibration amplitude |val|
      const kick = (absVal + 0.06 * jitterBoost) * jitter;
      u += (rand() * 2 - 1) * kick;
      v += (rand() * 2 - 1) * kick;

      // Reflect gently inside the brass plate edges and outside center bolt
      if (u < -0.94) u = -0.94 + rand() * 0.04;
      else if (u > 0.94) u = 0.94 - rand() * 0.04;
      if (v < -0.94) v = -0.94 + rand() * 0.04;
      else if (v > 0.94) v = 0.94 - rand() * 0.04;

      const r2 = u * u + v * v;
      if (r2 < 0.008) {
        const a = rand() * Math.PI * 2;
        u = Math.cos(a) * 0.11;
        v = Math.sin(a) * 0.11;
      }

      uPos[i] = u;
      vPos[i] = v;
    }
  }

  // Write 3D buffer positions with vertical bounce on antinodes
  const bounceGain = 0.18 * (0.12 + jitterBoost * 1.4);
  for (let i = 0; i < GRAIN_COUNT; i++) {
    const u = uPos[i];
    const v = vPos[i];
    const val = Math.abs(evalChladni(u, v, n, m, sign));
    const idx = i * 3;
    positions[idx] = u * HALF_PLATE;
    positions[idx + 1] = 0.082 + val * bounceGain * (0.4 + 0.6 * seeds[i]);
    positions[idx + 2] = v * HALF_PLATE;
  }
  posAttr.needsUpdate = true;
}

function setMode(index, scatter = true) {
  modeIndex = ((index % MODES.length) + MODES.length) % MODES.length;
  const mode = MODES[modeIndex];
  hzOut.textContent = `${mode.hz} Hz`;
  modeOut.textContent = mode.label;
  pills.forEach((pill, i) => pill.classList.toggle('is-active', i === modeIndex));
  plateUniforms.uModeIdx.value = modeIndex;

  if (scatter) {
    excite = 1.0;
    // Brief resonant burst kicks a fraction of grains to scatter cleanly into the new eigenmode
    for (let i = 0; i < GRAIN_COUNT; i++) {
      if (i % 3 === 0) {
        uPos[i] = (rand() * 2 - 1) * 0.93;
        vPos[i] = (rand() * 2 - 1) * 0.93;
      } else {
        uPos[i] = THREE.MathUtils.clamp(uPos[i] + (rand() * 2 - 1) * 0.14, -0.94, 0.94);
        vPos[i] = THREE.MathUtils.clamp(vPos[i] + (rand() * 2 - 1) * 0.14, -0.94, 0.94);
      }
    }
    if (reduced) {
      stepSand(32, 0.05);
      excite = 0;
    }
  }
}

stepBtn.addEventListener('click', () => {
  const wasInitial = modeIndex === 0;
  setMode(modeIndex + 1, true);
  // Stepping from the initial 320 Hz mode sweeps through 680 Hz and then 1140 Hz
  // so both higher harmonics appear cleanly across a single harmonic step.
  pendingSweepAt = wasInitial && !reduced ? performance.now() / 1000 + AUTO_STEP_DELAY : -1;
});

pills.forEach((pill) => {
  pill.addEventListener('click', () => {
    pendingSweepAt = -1;
    setMode(Number(pill.dataset.preset), true);
  });
});

function layoutScene() {
  const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  // Frame the square brass plate prominently on the right side, clear of the left copy
  const offsetX = aspect > 1.2 ? 1.48 : 1.05;
  rig.position.set(offsetX, -0.05, 0);
  rig.rotation.y = -0.22;
  const scale = aspect < 1.1 ? 0.78 : 0.96;
  rig.scale.setScalar(scale);
  camera.lookAt(0, -0.1, 0);
}
layoutScene();

// Pre-settle initial 320 Hz cross mode synchronously before the first frame
setMode(0, false);
stepSand(46, 0.02);
renderer.render(scene, camera);

let lastMs = performance.now();

function animate(nowMs) {
  const dt = Math.min((nowMs - lastMs) / 1000, 0.12);
  lastMs = nowMs;
  const nowSec = nowMs / 1000;

  if (pendingSweepAt > 0 && nowSec >= pendingSweepAt) {
    pendingSweepAt = -1;
    setMode(2, true);
  }

  if (!reduced) {
    // Wall-clock scaled sub-steps so settling stays crisp even under slower frame rates
    const subSteps = Math.max(1, Math.min(8, Math.round(dt * 48)));
    if (excite > 0.01) {
      stepSand(subSteps, excite);
      excite = Math.max(0, excite - dt * 1.9);
    } else {
      // Gentle micro-shimmer along the settled nodal lines
      stepSand(1, 0.015);
    }
    plateUniforms.uExcite.value = excite;
  }

  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

requestAnimationFrame(animate);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  sandUniforms.uPixelRatio.value = Math.min(window.devicePixelRatio, 1.5);
  layoutScene();
});
