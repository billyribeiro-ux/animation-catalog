/**
 * Harmonic spherical-wave modes on a point-cloud sphere. 14,000 points sit on a Fibonacci
 * sphere; the vertex shader displaces each point radially by a real spherical-harmonic
 * polynomial of its direction, selected by two mode uniforms and crossfaded, and modulated
 * by sin(ω·t) so the surface visibly waves. The CPU steps through a preset list of (l, m)
 * modes, tweening the crossfade and the oscillation frequency — the look of an audio
 * analyser breathing through the spectrum.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const POINTS = 14000; // points on the sphere
const RADIUS = 1.1; // resting sphere radius
const SEGMENT = 3.2; // seconds per mode (crossfade inside it)
const MORPH = 1.9; // seconds of each segment spent crossfading
const PULSE_AMP = 0.95; // mean amplitude multiplier
const PULSE_WOBBLE = 0.25; // amplitude modulation depth
const MODES = [
  { l: 2, m: 0, freq: 2.1, name: 'quadrupole' },
  { l: 3, m: 2, freq: 2.7, name: 'twist' },
  { l: 1, m: 0, freq: 1.7, name: 'dipole' },
  { l: 4, m: 4, freq: 3.1, name: 'clover' },
  { l: 2, m: 2, freq: 2.4, name: 'saddle' },
  { l: 3, m: 1, freq: 2.9, name: 'collar' },
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const modeReadout = document.querySelector('[data-mode]');
const modeNameReadout = document.querySelector('[data-mode-name]');

let seed = 60091;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setClearColor(0x000000, 0);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 40);
camera.position.set(0, 0.35, 5.6);

// position holds the unit direction of each point (so three.js sees a position attribute).
const directions = new Float32Array(POINTS * 3);
const scales = new Float32Array(POINTS);
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
for (let i = 0; i < POINTS; i++) {
  const y = 1 - (i / (POINTS - 1)) * 2;
  const ringR = Math.sqrt(Math.max(0, 1 - y * y));
  const theta = i * GOLDEN;
  directions[i * 3] = Math.cos(theta) * ringR;
  directions[i * 3 + 1] = y;
  directions[i * 3 + 2] = Math.sin(theta) * ringR;
  scales[i] = 0.75 + random() * 0.6;
}
const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.BufferAttribute(directions, 3));
geometry.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));

const material = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: true,
  uniforms: {
    uTime: { value: 0 },
    uModeA: { value: 0 },
    uModeB: { value: 0 },
    uBlend: { value: 0 },
    uAmp: { value: PULSE_AMP },
    uFreqA: { value: MODES[0].freq },
    uFreqB: { value: MODES[0].freq },
    uPixel: { value: 1 },
  },
  vertexShader: `
    uniform float uTime;
    uniform int uModeA;
    uniform int uModeB;
    uniform float uBlend;
    uniform float uAmp;
    uniform float uFreqA;
    uniform float uFreqB;
    uniform float uPixel;
    attribute float aScale;
    varying float vD;
    varying vec3 vDir;
    float shapeAt(int mode, vec3 d) {
      if (mode == 0) return 0.48 * (2.0 * d.z * d.z - d.x * d.x - d.y * d.y);
      if (mode == 1) return 0.70 * d.z * (d.x * d.x - d.y * d.y);
      if (mode == 2) return 0.55 * d.z;
      if (mode == 3) return 0.27 * (d.x * d.x * d.x * d.x - 6.0 * d.x * d.x * d.y * d.y + d.y * d.y * d.y * d.y);
      if (mode == 4) return 0.58 * (d.x * d.x - d.y * d.y);
      return 0.45 * d.x * (5.0 * d.z * d.z - 1.0);
    }
    void main() {
      vec3 d = position;
      float waveA = shapeAt(uModeA, d) * sin(uTime * uFreqA);
      float waveB = shapeAt(uModeB, d) * sin(uTime * uFreqB);
      float disp = mix(waveA, waveB, uBlend) * uAmp;
      vec3 p = d * ${(RADIUS).toFixed(3)} * (1.0 + disp);
      vD = disp;
      vDir = d;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_PointSize = clamp(3.1 * aScale * uPixel * (5.2 / max(0.1, -mv.z)), 1.0, 7.0);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: `
    varying float vD;
    varying vec3 vDir;
    void main() {
      vec2 q = gl_PointCoord - vec2(0.5);
      float r2 = dot(q, q);
      float edge = smoothstep(0.25, 0.2, r2);
      if (edge <= 0.0) discard;
      vec3 ink = vec3(0.12, 0.145, 0.18);
      vec3 accent = vec3(0.886, 0.329, 0.165);
      vec3 lightDir = normalize(vec3(0.5, 0.8, 0.6));
      float shade = 0.6 + 0.4 * max(dot(normalize(vDir), lightDir), 0.0);
      vec3 col = mix(ink * shade, accent, clamp(abs(vD) * 3.2, 0.0, 1.0));
      gl_FragColor = vec4(col, edge);
    }
  `,
});
const cloud = new THREE.Points(geometry, material);
cloud.frustumCulled = false;
// Park the sphere right of the 41vw copy rule so even peak mode bulges never
// swing back across the headline and body copy.
cloud.position.x = 1.45;
scene.add(cloud);

const LOOP = MODES.length * SEGMENT;

let pixelScale = 1;
function layout() {
  const w = stage.clientWidth || window.innerWidth;
  const h = stage.clientHeight || window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  pixelScale = Math.max(0.6, Math.min(1.8, h / 720));
  material.uniforms.uPixel.value = pixelScale;
}
window.addEventListener('resize', layout);
layout();

function showMode(mode) {
  modeReadout.textContent = `l = ${mode.l} · m = ${mode.m}`;
  modeNameReadout.textContent = mode.name;
}

showMode(MODES[0]);
renderer.render(scene, camera);

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  const u = material.uniforms;
  const cycle = t / SEGMENT;
  const idx = Math.floor(cycle) % MODES.length;
  const local = t - Math.floor(cycle) * SEGMENT;
  const nextIdx = (idx + 1) % MODES.length;
  const raw = Math.min(1, local / MORPH);
  const blend = raw * raw * (3 - 2 * raw);
  u.uTime.value = t;
  u.uModeA.value = idx;
  u.uModeB.value = nextIdx;
  u.uBlend.value = blend;
  u.uFreqA.value = MODES[idx].freq;
  u.uFreqB.value = MODES[nextIdx].freq;
  u.uAmp.value = PULSE_AMP + PULSE_WOBBLE * Math.sin(t * 1.4);
  showMode(blend < 0.5 ? MODES[idx] : MODES[nextIdx]);
  cloud.rotation.y = t * 0.12;
  camera.position.x = Math.sin(t * 0.1) * 0.4;
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
});
