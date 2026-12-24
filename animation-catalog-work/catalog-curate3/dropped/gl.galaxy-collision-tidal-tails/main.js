/**
 * Galaxy collision. Twenty thousand stars are integrated in a restricted three-body
 * potential (two softened moving cores with a fake dynamical friction that sinks them
 * into a merger). Every tenth step is baked into a float keyframe texture; the vertex
 * shader blends between keyframes from one eased scroll progress, so scrubbing anywhere
 * in the merger is instant and stable.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SMOOTH = 6;         // how fast eased progress chases the raw scroll position
const STAR_COUNT = 20000; // stars simulated across both galaxies
const SIM_TIME = 6.0;     // model time the merger spans
const SIM_STEPS = 600;    // integration steps across SIM_TIME
const CORE_SOFTEN = 2.2;  // softening of each core's gravity well on the stars
const FRICTION = 4.0;     // fake dynamical friction that sinks the cores
const CORE_MU = 40;       // strength of the friction's distance gate
const CORE_MASS = 220;    // GM of each galactic core
const STAR_DRAG = 1.15;   // merger-phase drag on stars near the cores (builds the remnant)
const STAR_DRAG_R = 22;   // radius at which that drag fades out
const MERGE_RADIUS = 14;  // core separation inside which the star drag switches on
const KEYFRAMES = 61;     // states stored (every tenth step, inclusive of both ends)
const EPOCH_SPAN = 940;   // millions of years shown on the epoch readout
// ---------------------------------------------------------------------------------------------

const stageEl = document.querySelector('.stage');
const epochEl = document.querySelector('[data-epoch]');
const phaseEl = document.querySelector('[data-phase]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
stageEl.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#06070c');
const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 600);

// --- the simulation ----------------------------------------------------------------------------
const DT = SIM_TIME / SIM_STEPS;
const EPS2 = CORE_SOFTEN * CORE_SOFTEN;
const EPS2_CORE = 6.25;
const STORE_EVERY = SIM_STEPS / (KEYFRAMES - 1); // 10 steps per keyframe, integer

function mulberry(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry(20261211);
const gauss = () => (rand() + rand() + rand() + rand() - 2) * 1.2;

const GALAXIES = [
  {
    center: [-12, 0.8, -5], vel: [9.5, 0, 1.5], radius: 5.6,
    tilt: new THREE.Euler(0.5, 0.15, 0.2), tint: [1, 1, 1],
  },
  {
    center: [12, -0.7, 6], vel: [-9.5, 0, -1.5], radius: 4.8,
    tilt: new THREE.Euler(0.45, 0.3, -0.2), tint: [0.9, 0.85, 1],
  },
];

const coreTrace = new Float32Array((SIM_STEPS + 1) * 6);
{
  const p = new Float32Array([
    ...GALAXIES[0].center, ...GALAXIES[1].center,
  ]);
  const v = new Float32Array([
    ...GALAXIES[0].vel, ...GALAXIES[1].vel,
  ]);
  const store = (s) => {
    coreTrace[s * 6] = p[0]; coreTrace[s * 6 + 1] = p[1]; coreTrace[s * 6 + 2] = p[2];
    coreTrace[s * 6 + 3] = p[3]; coreTrace[s * 6 + 4] = p[4]; coreTrace[s * 6 + 5] = p[5];
  };
  store(0);
  for (let s = 0; s < SIM_STEPS; s++) {
    const dx = p[3] - p[0], dy = p[4] - p[1], dz = p[5] - p[2];
    const r2 = dx * dx + dy * dy + dz * dz;
    const w = CORE_MASS / ((r2 + EPS2_CORE) * Math.sqrt(r2 + EPS2_CORE));
    const rx = v[0] - v[3], ry = v[1] - v[4], rz = v[2] - v[5];
    const mu = Math.min(1, CORE_MU / (r2 + 4));
    const drag = FRICTION * mu * DT * 0.5;
    v[0] -= rx * drag; v[1] -= ry * drag; v[2] -= rz * drag;
    v[3] += rx * drag; v[4] += ry * drag; v[5] += rz * drag;
    v[0] += dx * w * DT; v[1] += dy * w * DT; v[2] += dz * w * DT;
    v[3] -= dx * w * DT; v[4] -= dy * w * DT; v[5] -= dz * w * DT;
    p[0] += v[0] * DT; p[1] += v[1] * DT; p[2] += v[2] * DT;
    p[3] += v[3] * DT; p[4] += v[4] * DT; p[5] += v[5] * DT;
    store(s + 1);
  }
}

// star initial conditions
const starPos = new Float32Array(STAR_COUNT * 3);
const starVel = new Float32Array(STAR_COUNT * 3);
const starColor = new Float32Array(STAR_COUNT * 3);
const starSize = new Float32Array(STAR_COUNT);
{
  const tmp = new THREE.Vector3();
  const perGalaxy = STAR_COUNT / 2;
  for (let i = 0; i < STAR_COUNT; i++) {
    const g = GALAXIES[i < perGalaxy ? 0 : 1];
    const bulge = rand() < 0.07;
    const r = bulge
      ? Math.abs(gauss()) * g.radius * 0.12 + 0.25
      : g.radius * Math.sqrt(rand());
    // two logarithmic spiral arms; the rest scatter as a faint smooth disk
    const armStar = !bulge && rand() < 0.8;
    let phi = rand() * Math.PI * 2;
    if (armStar) {
      const arm = rand() < 0.5 ? 0 : 1;
      phi = (arm / 2) * Math.PI * 2 + Math.log((r + 0.7) / 1.2) * 3.1 + gauss() * (0.17 + r * 0.035);
    }
    const px = r * Math.cos(phi);
    const py = bulge ? gauss() * g.radius * 0.16 : gauss() * g.radius * 0.09;
    const pz = r * Math.sin(phi);
    const accel = (CORE_MASS * r) / Math.pow(r * r + EPS2, 1.5);
    const vc = (bulge ? 0.72 : 1) * Math.sqrt(accel * r);
    let vx = -Math.sin(phi) * vc + gauss() * vc * 0.06;
    let vy = gauss() * vc * 0.05;
    let vz = -Math.cos(phi) * vc + gauss() * vc * 0.06;
    tmp.set(px, py, pz).applyEuler(g.tilt);
    starPos[i * 3] = tmp.x + g.center[0];
    starPos[i * 3 + 1] = tmp.y + g.center[1];
    starPos[i * 3 + 2] = tmp.z + g.center[2];
    tmp.set(vx, vy, vz).applyEuler(g.tilt);
    starVel[i * 3] = tmp.x + g.vel[0];
    starVel[i * 3 + 1] = tmp.y + g.vel[1];
    starVel[i * 3 + 2] = tmp.z + g.vel[2];

    const q = r / g.radius;
    let cr, cg, cb;
    if (rand() < 0.045) { cr = 1; cg = 0.55; cb = 0.65; }          // HII knots
    else if (q < 0.14) { cr = 1; cg = 0.85; cb = 0.62; }           // warm core
    else if (q < 0.7) { cr = 0.87; cg = 0.9; cb = 0.98; }          // disk
    else { cr = 0.62; cg = 0.75; cb = 1; }                          // blue arms
    starColor[i * 3] = cr * g.tint[0];
    starColor[i * 3 + 1] = cg * g.tint[1];
    starColor[i * 3 + 2] = cb * g.tint[2];
    starSize[i] = rand() < 0.03 ? 1.9 : 0.5 + rand() * rand() * 1.1;
    if (armStar && q >= 0.3) {
      starColor[i * 3] = Math.min(1, starColor[i * 3] * 1.15);
      starColor[i * 3 + 1] = Math.min(1, starColor[i * 3 + 1] * 1.12);
      starColor[i * 3 + 2] = Math.min(1, starColor[i * 3 + 2] * 1.06);
    }
    if (!armStar && !bulge) {
      // smooth inter-arm disk: dim it so the arms read as dark gaps
      starColor[i * 3] *= 0.6;
      starColor[i * 3 + 1] *= 0.6;
      starColor[i * 3 + 2] *= 0.6;
    }
  }
}

// bake buffer
const TEX_W = 2048;
const TEX_H = Math.ceil((STAR_COUNT * KEYFRAMES) / TEX_W);
const texData = new Float32Array(TEX_W * TEX_H * 4);
const bakeTexture = new THREE.DataTexture(texData, TEX_W, TEX_H, THREE.RGBAFormat, THREE.FloatType);
bakeTexture.magFilter = THREE.NearestFilter;
bakeTexture.minFilter = THREE.NearestFilter;
bakeTexture.needsUpdate = false;

const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
geometry.setAttribute('aIndex', new THREE.BufferAttribute(new Float32Array(Array.from({ length: STAR_COUNT }, (_, i) => i)), 1));
geometry.setAttribute('aColor', new THREE.BufferAttribute(starColor, 3));
geometry.setAttribute('aSize', new THREE.BufferAttribute(starSize, 1));

const uniforms = {
  uProgress: { value: 0 },
  uReady: { value: 0 },
  uRows: { value: TEX_H },
  uScale: { value: 260 },
  uBake: { value: bakeTexture },
};
const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
  uniforms,
  transparent: true,
  depthWrite: false,
  depthTest: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    uniform sampler2D uBake;
    uniform float uProgress;
    uniform float uReady;
    uniform float uRows;
    uniform float uScale;
    attribute float aIndex;
    attribute float aSize;
    attribute vec3 aColor;
    varying vec3 vColor;
    varying float vFade;
    void main() {
      vColor = aColor;
      vec3 pos = position;
      float baked = 1.0;
      if (uReady > 0.5) {
        float kf = uProgress * ${(KEYFRAMES - 1).toFixed(1)};
        float k0 = floor(kf);
        float f = kf - k0;
        float idx = aIndex * ${KEYFRAMES.toFixed(1)} + k0;
        float xa = mod(idx, 2048.0);
        float ya = floor(idx / 2048.0);
        vec4 p0 = texture2D(uBake, (vec2(xa, ya) + 0.5) / vec2(2048.0, uRows));
        float idx1 = idx + 1.0;
        float xb = mod(idx1, 2048.0);
        float yb = floor(idx1 / 2048.0);
        vec4 p1 = texture2D(uBake, (vec2(xb, yb) + 0.5) / vec2(2048.0, uRows));
        pos = mix(p0.xyz, p1.xyz, f);
        baked = mix(p0.w, p1.w, f);
      }
      vec4 mv = modelViewMatrix * vec4(pos, 1.0);
      float dist = max(1.0, -mv.z);
      gl_PointSize = clamp(aSize * uScale / dist, 1.0, 26.0);
      vFade = clamp(2.0 - dist * 0.035, 0.45, 1.0);
      vFade *= baked;
      vFade *= smoothstep(2.5, 6.5, dist); // fade stars grazing the camera so edges stay clean
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vColor;
    varying float vFade;
    void main() {
      vec2 d = gl_PointCoord - 0.5;
      float r2 = dot(d, d);
      if (r2 > 0.25) discard;
      float a = exp(-r2 * 10.0) * vFade;
      gl_FragColor = vec4(vColor * a, a);
    }
  `,
}));
points.frustumCulled = false;
scene.add(points);

// distant static background stars
{
  const bgCount = 1500;
  const bgPos = new Float32Array(bgCount * 3);
  for (let i = 0; i < bgCount; i++) {
    const a = rand() * Math.PI * 2;
    const c = rand() * 2 - 1;
    const s = Math.sqrt(1 - c * c);
    const r = 230 + rand() * 60;
    bgPos[i * 3] = Math.cos(a) * s * r;
    bgPos[i * 3 + 1] = c * r;
    bgPos[i * 3 + 2] = Math.sin(a) * s * r;
  }
  const bg = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(bgPos, 3)),
    new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, color: 0x8a93a8, transparent: true, opacity: 0.85, depthWrite: false })
  );
  scene.add(bg);
}

// core glows ride the baked core trace
function coreGlowTexture(tint) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, `rgba(${tint[0]},${tint[1]},${tint[2]},0.95)`);
  grad.addColorStop(0.3, `rgba(${tint[0]},${tint[1]},${tint[2]},0.35)`);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
const glowA = new THREE.Sprite(new THREE.SpriteMaterial({
  map: coreGlowTexture([255, 214, 160]), blending: THREE.AdditiveBlending, transparent: true, opacity: 0.45, depthWrite: false, fog: false,
}));
const glowB = new THREE.Sprite(new THREE.SpriteMaterial({
  map: coreGlowTexture([188, 214, 255]), blending: THREE.AdditiveBlending, transparent: true, opacity: 0.45, depthWrite: false, fog: false,
}));
const glowC = new THREE.Sprite(new THREE.SpriteMaterial({
  map: coreGlowTexture([255, 232, 200]), blending: THREE.AdditiveBlending, transparent: true, opacity: 0, depthWrite: false, fog: false,
}));
const haloA = new THREE.Sprite(new THREE.SpriteMaterial({
  map: coreGlowTexture([205, 218, 240]), blending: THREE.AdditiveBlending, transparent: true, opacity: 0, depthWrite: false, fog: false,
}));
const haloB = new THREE.Sprite(new THREE.SpriteMaterial({
  map: coreGlowTexture([235, 215, 195]), blending: THREE.AdditiveBlending, transparent: true, opacity: 0, depthWrite: false, fog: false,
}));
glowA.scale.setScalar(2.6);
glowB.scale.setScalar(2.3);
scene.add(glowA, glowB, glowC, haloA, haloB);

// --- baking ------------------------------------------------------------------------------------
const simPos = Float32Array.from(starPos);
const simVel = Float32Array.from(starVel);
let stepDone = 0;
let kfStored = 1; // keyframe 0 is the initial state already in starPos / texData
// Late in the merger the far debris field dissolves (baked into the texture's alpha
// channel) so the settled remnant stays clear of the viewport edges.
function starFade(kf, dx, dy, dz) {
  const t = Math.min(1, Math.max(0, (kf - 40) / 8));
  const r0 = 24 - 13 * t; // fade starts at this distance from the remnant center
  const r1 = 34 - 19 * t; // fully dissolved at this distance
  const r = Math.sqrt(dx * dx + dy * dy + dz * dz);
  const x = Math.min(1, Math.max(0, (r - r0) / (r1 - r0)));
  return 1 - x * x * (3 - 2 * x);
}
{
  // store keyframe 0 into the bake buffer too
  for (let i = 0; i < STAR_COUNT; i++) {
    const o = (i * KEYFRAMES) * 4;
    texData[o] = starPos[i * 3];
    texData[o + 1] = starPos[i * 3 + 1];
    texData[o + 2] = starPos[i * 3 + 2];
    texData[o + 3] = starFade(0, starPos[i * 3], starPos[i * 3 + 1] - 0.05, starPos[i * 3 + 2] - 0.5);
  }
}
function storeKeyframe() {
  const s = stepDone + 1;
  const mx = (coreTrace[s * 6] + coreTrace[s * 6 + 3]) / 2;
  const my = (coreTrace[s * 6 + 1] + coreTrace[s * 6 + 4]) / 2;
  const mz = (coreTrace[s * 6 + 2] + coreTrace[s * 6 + 5]) / 2;
  for (let i = 0; i < STAR_COUNT; i++) {
    const o = (i * KEYFRAMES + kfStored) * 4;
    texData[o] = simPos[i * 3];
    texData[o + 1] = simPos[i * 3 + 1];
    texData[o + 2] = simPos[i * 3 + 2];
    texData[o + 3] = starFade(kfStored, simPos[i * 3] - mx, simPos[i * 3 + 1] - my, simPos[i * 3 + 2] - mz);
  }
  kfStored++;
}
function bakeChunk() {
  const end = Math.min(SIM_STEPS, stepDone + 30);
  for (; stepDone < end; stepDone++) {
    const cb = stepDone * 6;
    const ax = coreTrace[cb], ay = coreTrace[cb + 1], az = coreTrace[cb + 2];
    const bx = coreTrace[cb + 3], by = coreTrace[cb + 4], bz = coreTrace[cb + 5];
    for (let i = 0; i < STAR_COUNT; i++) {
      const o = i * 3;
      let dx = ax - simPos[o], dy = ay - simPos[o + 1], dz = az - simPos[o + 2];
      let r2 = dx * dx + dy * dy + dz * dz + EPS2;
      let w = CORE_MASS / (r2 * Math.sqrt(r2));
      let fx = dx * w, fy = dy * w, fz = dz * w;
      dx = bx - simPos[o]; dy = by - simPos[o + 1]; dz = bz - simPos[o + 2];
      r2 = dx * dx + dy * dy + dz * dz + EPS2;
      w = CORE_MASS / (r2 * Math.sqrt(r2));
      simVel[o] += (fx + dx * w) * DT;
      simVel[o + 1] += (fy + dy * w) * DT;
      simVel[o + 2] += (fz + dz * w) * DT;
      // merger-phase drag: once the cores are within MERGE_RADIUS, stars near them
      // lose orbital energy, so the remnant compacts and escaping debris is reeled in
      {
        const sep2 = (bx - ax) * (bx - ax) + (by - ay) * (by - ay) + (bz - az) * (bz - az);
        const closeness = Math.max(0, 1 - sep2 / (MERGE_RADIUS * MERGE_RADIUS));
        if (closeness > 0) {
          const rax = simPos[o] - ax, ray = simPos[o + 1] - ay, raz = simPos[o + 2] - az;
          const ra2 = rax * rax + ray * ray + raz * raz;
          const rbx = simPos[o] - bx, rby = simPos[o + 1] - by, rbz = simPos[o + 2] - bz;
          const rb2 = rbx * rbx + rby * rby + rbz * rbz;
          const rmin = Math.sqrt(Math.min(ra2, rb2));
          const near = Math.max(0, 1 - (rmin / STAR_DRAG_R) * (rmin / STAR_DRAG_R));
          const k = STAR_DRAG * closeness * near * DT;
          simVel[o] -= simVel[o] * k;
          simVel[o + 1] -= simVel[o + 1] * k;
          simVel[o + 2] -= simVel[o + 2] * k;
        }
      }
      simPos[o] += simVel[o] * DT;
      simPos[o + 1] += simVel[o + 1] * DT;
      simPos[o + 2] += simVel[o + 2] * DT;
      if (!Number.isFinite(simPos[o]) || !Number.isFinite(simPos[o + 1]) || !Number.isFinite(simPos[o + 2])) {
        // a star in a degenerate state would poison the bake; fold it into the remnant
        simPos[o] = (ax + bx) / 2; simPos[o + 1] = (ay + by) / 2; simPos[o + 2] = (az + bz) / 2;
        simVel[o] = 0; simVel[o + 1] = 0; simVel[o + 2] = 0;
      }
    }
    if (stepDone % STORE_EVERY === STORE_EVERY - 1) storeKeyframe();
  }
  if (stepDone >= SIM_STEPS) {
    bakeTexture.needsUpdate = true;
    uniforms.uReady.value = 1;
  }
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

function coreAt(kf) {
  const s = Math.min(SIM_STEPS, Math.round(kf * STORE_EVERY));
  const t = kf * STORE_EVERY - s;
  const s2 = Math.min(SIM_STEPS, s + 1);
  const out = [];
  for (let c = 0; c < 2; c++) {
    for (let k = 0; k < 3; k++) {
      const a = coreTrace[s * 6 + c * 3 + k];
      const b = coreTrace[s2 * 6 + c * 3 + k];
      out.push(a + (b - a) * t);
    }
  }
  return out;
}

const ease = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Frame-one reframe: at the first stop the camera starts higher and tilted so both spirals
// sit large and whole in the free area (one above the caption panel, one below the readout).
// The offsets ease out and vanish exactly at p = 0.5, so every later stop renders the
// original path unchanged.
const START_POS = [-3.74, 29.84, 18.09];
const START_TGT = [-5.87, -2.38, 0.5];
const START_POS_OFF = [START_POS[0] + 7.4, START_POS[1] - 14.2, START_POS[2] - 23];
const START_TGT_OFF = [START_TGT[0], START_TGT[1] - 0.2, START_TGT[2]];

function apply(p) {
  uniforms.uProgress.value = p;
  const cores = coreAt(p * (KEYFRAMES - 1));
  glowA.position.set(cores[0], cores[1], cores[2]);
  glowB.position.set(cores[3], cores[4], cores[5]);
  const merge = ease(0.5, 0.85, p);
  glowA.scale.setScalar(2.6 + 1.5 * merge);
  glowB.scale.setScalar(2.3 + 1.4 * merge);
  glowA.material.opacity = 0.45 * (1 - merge);
  glowB.material.opacity = 0.45 * (1 - merge);
  glowC.position.set((cores[0] + cores[3]) / 2, (cores[1] + cores[4]) / 2, (cores[2] + cores[5]) / 2);
  glowC.scale.setScalar(1 + 11 * merge);
  glowC.material.opacity = 0.62 * merge;
  const approach = 1 - ease(0.15, 0.5, p);
  haloA.position.copy(glowA.position);
  haloB.position.copy(glowB.position);
  haloA.scale.setScalar(11);
  haloB.scale.setScalar(9.5);
  haloA.material.opacity = 0.1 * approach;
  haloB.material.opacity = 0.09 * approach;

  const startBlend = 1 - ease(0, 0.5, p);
  // first-stop presence: slightly fatter, brighter stars so the two still spirals fill
  // their disks; eases out with the camera offset and is exact by p = 0.5
  if (baseScale) uniforms.uScale.value = baseScale * (1 + 0.3 * startBlend);
  renderer.toneMappingExposure = 1.2 * (1 + 0.1 * startBlend);
  camera.position.set(
    -7.4 + 8.6 * p + START_POS_OFF[0] * startBlend,
    14.2 - 4 * p + START_POS_OFF[1] * startBlend,
    23 - 6.2 * p + START_POS_OFF[2] * startBlend,
  );
  camera.lookAt(
    START_TGT_OFF[0] * startBlend,
    0.2 + START_TGT_OFF[1] * startBlend,
    START_TGT_OFF[2] * startBlend,
  );

  const myr = Math.round(p * EPOCH_SPAN);
  const epoch = `T+${String(myr).padStart(3, '0')} MYR`;
  if (epochEl.textContent !== epoch) epochEl.textContent = epoch;
  const phase = p < 0.16 ? 'APPROACH' : p < 0.58 ? 'BRIDGE & TAILS' : 'COALESCED';
  if (phaseEl.textContent !== phase) phaseEl.textContent = phase;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.value += (state.target - state.value) * (1 - Math.exp(-SMOOTH * dt));
  if (Math.abs(state.target - state.value) < 0.0004) state.value = state.target;
  if (uniforms.uReady.value < 0.5) bakeChunk();
  apply(state.value);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

let baseScale = 0;
function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  baseScale = renderer.domElement.height * 0.24;
  uniforms.uScale.value = baseScale;
}
window.addEventListener('resize', resize);
resize();
apply(0);
renderer.render(scene, camera);
requestAnimationFrame(frame);
