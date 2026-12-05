/**
 * Electron orbital point clouds.
 *
 * Three position sets are rejection-sampled from hydrogenic probability densities at build
 * time (1s spherical, 2p dumbbell along y, 3d four-lobed clover in xy) and stored as static
 * attributes. Per frame the vertex shader blends them with three weights, adds a swirl veil
 * while a morph is in flight, and sizes each soft additive point by its sampled brightness.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 18000; // probability points
const HOLD = 1.7; // seconds each orbital holds before morphing
const MORPH = 1.6; // seconds one morph takes
const SWIRL = 0.85; // scatter amplitude while a morph is in flight
const SPIN = 0.22; // radians per second the whole cloud turns
const RADIUS_MAX = 3.2; // clamp on sampled radii
const STAGE_X = 1.5; // world offset pushing the cloud right, clear of the copy column
// ---------------------------------------------------------------------------------------------

let seed = 42;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// ~1s radial distribution via three exponential draws, clamped for framing
function sampleRadius() {
  const r = -0.5 * (Math.log(1 - rnd()) + Math.log(1 - rnd()) + Math.log(1 - rnd()));
  return Math.min(RADIUS_MAX, Math.max(0.15, r));
}

function dirSphere() {
  const z = rnd() * 2 - 1;
  const phi = rnd() * Math.PI * 2;
  const s = Math.sqrt(Math.max(0, 1 - z * z));
  return [s * Math.cos(phi), z, s * Math.sin(phi)];
}

function dirP() {
  // angular pdf ∝ cos²θ: cubic CDF gives the two lobes along y
  const c = Math.cbrt(2 * rnd() - 1);
  const phi = rnd() * Math.PI * 2;
  const s = Math.sqrt(Math.max(0, 1 - c * c));
  return [s * Math.cos(phi), c, s * Math.sin(phi)];
}

function dirD() {
  // angular pdf ∝ sin⁴θ · sin²(2φ): the four-lobed clover, by rejection
  for (let i = 0; i < 30; i++) {
    const z = rnd() * 2 - 1;
    const phi = rnd() * Math.PI * 2;
    const s = Math.sqrt(Math.max(0, 1 - z * z));
    const w = (s * s * s * s) * (Math.sin(2 * phi) * Math.sin(2 * phi));
    if (rnd() < w) return [s * Math.cos(phi), z, s * Math.sin(phi)];
  }
  return dirSphere();
}

const posS = new Float32Array(COUNT * 3);
const posP = new Float32Array(COUNT * 3);
const posD = new Float32Array(COUNT * 3);
const seeds = new Float32Array(COUNT * 3);
const glows = new Float32Array(COUNT);

for (let i = 0; i < COUNT; i++) {
  const rs = sampleRadius() * 0.95;
  const dS = dirSphere();
  posS.set([dS[0] * rs, dS[1] * rs, dS[2] * rs], i * 3);

  const rp = sampleRadius() * 1.1;
  const dP = dirP();
  posP.set([dP[0] * rp, dP[1] * rp, dP[2] * rp], i * 3);

  const rd = sampleRadius() * 1.25;
  const dD = dirD();
  posD.set([dD[0] * rd, dD[1] * rd, dD[2] * rd], i * 3);

  seeds.set([rnd(), rnd(), rnd()], i * 3);
  glows[i] = 0.35 + rnd() * 0.65;
}

const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3));
geometry.setAttribute('aPosS', new THREE.BufferAttribute(posS, 3));
geometry.setAttribute('aPosP', new THREE.BufferAttribute(posP, 3));
geometry.setAttribute('aPosD', new THREE.BufferAttribute(posD, 3));
geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));
geometry.setAttribute('aGlow', new THREE.BufferAttribute(glows, 1));

const stage = document.querySelector('[data-stage]');
const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0a0b15');
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 40);
camera.position.set(0.6, 0.4, 6.4);

const vertexShader = /* glsl */ `
  attribute vec3 aPosS;
  attribute vec3 aPosP;
  attribute vec3 aPosD;
  attribute vec3 aSeed;
  attribute float aGlow;
  uniform float uWs;
  uniform float uWp;
  uniform float uWd;
  uniform float uTime;
  uniform float uMorph;
  uniform float uSwirl;
  uniform float uPr;
  varying float vA;
  void main() {
    vec3 p = aPosS * uWs + aPosP * uWp + aPosD * uWd;
    float s = uMorph * uSwirl * (0.5 + 0.5 * aSeed.x);
    p += s * vec3(
      sin(uTime * 1.7 + aSeed.x * 12.6 + p.y * 2.2),
      cos(uTime * 1.4 + aSeed.y * 12.6 + p.z * 2.2),
      sin(uTime * 1.9 + aSeed.z * 12.6 + p.x * 2.2)
    );
    p *= 1.0 + 0.02 * sin(uTime * 0.8 + aSeed.y * 6.28);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = (1.1 + 1.5 * aGlow) * uPr * (26.0 / max(1.0, -mv.z));
    vA = aGlow;
    gl_Position = projectionMatrix * mv;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uColor;
  varying float vA;
  void main() {
    vec2 q = gl_PointCoord - 0.5;
    float a = smoothstep(0.5, 0.08, length(q));
    gl_FragColor = vec4(uColor, a * (0.35 + 0.65 * vA));
  }
`;

const material = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader,
  uniforms: {
    uWs: { value: 1 },
    uWp: { value: 0 },
    uWd: { value: 0 },
    uTime: { value: 0 },
    uMorph: { value: 0 },
    uSwirl: { value: SWIRL },
    uPr: { value: renderer.getPixelRatio() },
    uColor: { value: new THREE.Color('#7fd4ff') },
  },
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});
const cloud = new THREE.Points(geometry, material);
cloud.frustumCulled = false;
cloud.position.x = STAGE_X;
scene.add(cloud);

// Faint axes the lobes organise around
const axisGeometry = new THREE.BufferGeometry();
const A = 2.7;
axisGeometry.setAttribute(
  'position',
  new THREE.BufferAttribute(
    new Float32Array([-A, 0, 0, A, 0, 0, 0, -A, 0, 0, A, 0, 0, 0, -A, 0, 0, A]),
    3,
  ),
);
const axes = new THREE.LineSegments(
  axisGeometry,
  new THREE.LineBasicMaterial({ color: 0x7f8aa8, transparent: true, opacity: 0.14 }),
);
axes.position.x = STAGE_X;
scene.add(axes);

// --- State machine ---------------------------------------------------------------------------
const SHAPES = [
  { name: '1s', sub: 'l = 0 · spherical shell', color: new THREE.Color('#7fd4ff'), chip: '0' },
  { name: '2p', sub: 'l = 1 · dumbbell along y', color: new THREE.Color('#ffb36b'), chip: '1' },
  { name: '3d', sub: 'l = 2 · cloverleaf in xy', color: new THREE.Color('#c88bff'), chip: '2' },
];
const SEGMENT = HOLD + MORPH;
const CYCLE = SHAPES.length * SEGMENT;
const weights = [0, 0, 0];
const stateEl = document.querySelector('[data-state]');
const subEl = document.querySelector('[data-sub]');
const chips = [...document.querySelectorAll('[data-chip]')];
let label = '';

function setStateLabel(text, sub, active) {
  if (label === text) return;
  label = text;
  stateEl.textContent = text;
  subEl.textContent = sub;
  stateEl.style.color = `#${SHAPES[active].color.getHexString()}`;
  chips.forEach((chip, i) => chip.classList.toggle('active', i === active));
}

const clock = new THREE.Clock();

function frame() {
  const t = clock.getElapsedTime();
  const tau = t % CYCLE;
  const seg = Math.floor(tau / SEGMENT);
  const local = tau - seg * SEGMENT;
  const next = (seg + 1) % SHAPES.length;
  let morph = 0;

  weights[0] = weights[1] = weights[2] = 0;
  if (local < HOLD) {
    weights[seg] = 1;
    setStateLabel(SHAPES[seg].name, SHAPES[seg].sub, seg);
  } else {
    const u = (local - HOLD) / MORPH;
    const e = u * u * (3 - 2 * u);
    weights[seg] = 1 - e;
    weights[next] = e;
    morph = Math.sin(Math.PI * u);
    setStateLabel(`${SHAPES[seg].name} → ${SHAPES[next].name}`, 'reorganising probability', next);
  }

  material.uniforms.uWs.value = weights[0];
  material.uniforms.uWp.value = weights[1];
  material.uniforms.uWd.value = weights[2];
  material.uniforms.uMorph.value = morph;
  material.uniforms.uTime.value = t;
  material.uniforms.uColor.value
    .copy(SHAPES[seg].color)
    .lerp(SHAPES[next].color, morph > 0 ? (1 - weights[seg]) : 0);

  cloud.rotation.set(Math.sin(t * 0.13) * 0.28, t * SPIN, 0);
  camera.position.z = 6.4 + Math.sin(t * 0.2) * 0.25;
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
frame();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  material.uniforms.uPr.value = renderer.getPixelRatio();
});
