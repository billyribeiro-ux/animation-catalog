/**
 * 3D Gielis superformula morph.
 *
 * A supershape is built from two superformula profiles: a longitude profile r1(θ) and a
 * latitude profile r2(φ), combined into a spherical product. Four presets are defined and
 * the shell morphs between neighbouring presets by blending the *radii* of both profiles
 * (never the parameters), which keeps the shape closed at every seam. Radii are auto-fitted
 * so wildly different forms stay framed.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const THETA_N = 168; // segments around the longitude
const PHI_N = 84; // segments from pole to pole
const PRESETS = [
  { name: 'pebble', lon: [6, 1.0, 1.0, 1.0], lat: [4, 1.0, 1.0, 1.0] },
  { name: 'star', lon: [7, 0.35, 1.7, 1.7], lat: [6, 0.8, 1.1, 1.1] },
  { name: 'wing', lon: [2, 0.6, 0.35, 0.25], lat: [2, 0.9, 0.5, 0.3] },
  { name: 'urchin', lon: [9, 0.75, 0.5, 0.5], lat: [8, 0.7, 0.9, 0.9] },
];
const MORPH_CYCLE = 3.4; // seconds per preset (dwell + travel)
const DWELL = 0.34; // fraction of each cycle spent holding the form
const R_MAX = 3.5; // clamp for any profile radius
const FIT_RADIUS = 2.35; // the shell is scaled so its widest point lands here
const SPIN = 0.26; // yaw, radians per second
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');
const nameEl = document.querySelector('[data-name]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#f2ede2');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.4, 8.4);
camera.lookAt(0, 0, 0);

const key = new THREE.DirectionalLight(0xfff2e0, 2.4);
key.position.set(5, 8, 6);
scene.add(key);
const fillLight = new THREE.DirectionalLight(0xd9e4ff, 0.7);
fillLight.position.set(-6, -3, -5);
scene.add(fillLight);

// r(θ) = ( |cos(mθ/4)|^n2 + |sin(mθ/4)|^n3 ) ^ (-1/n1)
function superR(angle, profile) {
  const [m, n1, n2, n3] = profile;
  const t1 = Math.pow(Math.abs(Math.cos((m * angle) / 4)), n2);
  const t2 = Math.pow(Math.abs(Math.sin((m * angle) / 4)), n3);
  const sum = t1 + t2;
  if (sum === 0) return 0;
  return Math.min(Math.pow(sum, -1 / n1), R_MAX);
}

const vertexCount = (THETA_N + 1) * (PHI_N + 1);
const geo = new THREE.BufferGeometry();
const positions = new Float32Array(vertexCount * 3);
const indices = [];
for (let j = 0; j < PHI_N; j++) {
  for (let i = 0; i < THETA_N; i++) {
    const a = j * (THETA_N + 1) + i;
    const b = a + 1;
    const c = a + THETA_N + 1;
    const d = c + 1;
    indices.push(a, b, d, a, d, c);
  }
}
geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
geo.setIndex(indices);

const shell = new THREE.Mesh(
  geo,
  new THREE.MeshStandardMaterial({
    color: 0xb96a3e,
    roughness: 0.52,
    metalness: 0.05,
    side: THREE.DoubleSide,
    envMapIntensity: 0.5,
  })
);
scene.add(shell);

const r1A = new Float32Array(THETA_N + 1);
const r1B = new Float32Array(THETA_N + 1);
const r2A = new Float32Array(PHI_N + 1);
const r2B = new Float32Array(PHI_N + 1);
let fitScale = 1;

function reshapeShell(time) {
  const cyclePos = (time / MORPH_CYCLE) % PRESETS.length;
  const index = Math.floor(cyclePos);
  const frac = cyclePos - index;
  const a = PRESETS[index];
  const b = PRESETS[(index + 1) % PRESETS.length];
  const u = Math.min(1, Math.max(0, (frac - DWELL * 0.5) / (1 - DWELL)));
  const s = u * u * (3 - 2 * u); // dwell at each end, smooth travel between

  for (let i = 0; i <= THETA_N; i++) {
    const ang = -Math.PI + (2 * Math.PI * i) / THETA_N;
    r1A[i] = superR(ang, a.lon);
    r1B[i] = superR(ang, b.lon);
  }
  for (let j = 0; j <= PHI_N; j++) {
    const ang = -Math.PI / 2 + (Math.PI * j) / PHI_N;
    r2A[j] = superR(ang, a.lat);
    r2B[j] = superR(ang, b.lat);
  }

  let maxR2 = 0;
  let idx = 0;
  for (let j = 0; j <= PHI_N; j++) {
    const lat = -Math.PI / 2 + (Math.PI * j) / PHI_N;
    const cosLat = Math.cos(lat);
    const sinLat = Math.sin(lat);
    const blendLat = r2A[j] + (r2B[j] - r2A[j]) * s;
    for (let i = 0; i <= THETA_N; i++, idx++) {
      const lon = -Math.PI + (2 * Math.PI * i) / THETA_N;
      const blendLon = r1A[i] + (r1B[i] - r1A[i]) * s;
      const x = blendLon * Math.cos(lon) * blendLat * cosLat;
      const z = blendLon * Math.sin(lon) * blendLat * cosLat;
      const y = blendLat * sinLat;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;
      const d2 = x * x + y * y + z * z;
      if (d2 > maxR2) maxR2 = d2;
    }
  }
  const target = FIT_RADIUS / Math.sqrt(maxR2 || 1);
  fitScale += (target - fitScale) * 0.15;
  for (let i = 0; i < vertexCount; i++) {
    positions[i * 3] *= fitScale;
    positions[i * 3 + 1] *= fitScale;
    positions[i * 3 + 2] *= fitScale;
  }
  geo.attributes.position.needsUpdate = true;
  geo.computeVertexNormals();
  return { a: a.name, b: b.name, s: frac };
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Warm the shaders with one synchronous frame before the first capture.
reshapeShell(0);
renderer.render(scene, camera);

let lastLabel = '';
renderer.setAnimationLoop((ms) => {
  const time = ms / 1000;
  const state = reshapeShell(time);
  shell.rotation.y = time * SPIN;
  shell.rotation.x = 0.12 + Math.sin(time * 0.3) * 0.1;
  const label = `${state.a} → ${state.b}`;
  if (label !== lastLabel) {
    lastLabel = label;
    nameEl.textContent = label;
  }
  readout.textContent = `${String(Math.round(state.s * 100)).padStart(3, '0')}%`;
  fill.style.transform = `scaleX(${state.s.toFixed(3)})`;
  renderer.render(scene, camera);
});
