/**
 * Instanced voxel wave: hundreds of 3D cubes rendered in a single Three.js InstancedMesh
 * draw call, oscillating in height and per-instance color along a rippling radial sine wave.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const GRID_SIZE = 22; // voxels per side (GRID_SIZE^2 total instances)
const SPACING = 0.72; // distance between cube centers
const WAVE_FREQ = 0.72; // radial spatial frequency of the ripples
const WAVE_SPEED = 2.65; // outward ripple propagation speed
const WAVE_AMP = 1.65; // vertical rise-and-fall amplitude
const BASE_HEIGHT = 1.35; // baseline column height of each voxel
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const crestEl = document.querySelector('[data-crest]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#efeae0');

const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(17.5, 16.5, 18.5);
camera.lookAt(0, -0.4, 0.8);

// Crisp architectural gallery lighting
const hemi = new THREE.HemisphereLight(0xfffaf2, 0xbdb6a9, 1.25);
scene.add(hemi);

const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.85);
keyLight.position.set(12, 22, 10);
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0xaac4e8, 0.75);
fillLight.position.set(-14, 10, -12);
scene.add(fillLight);

// Single InstancedMesh for all GRID_SIZE * GRID_SIZE voxels
const count = GRID_SIZE * GRID_SIZE;
const geometry = new THREE.BoxGeometry(SPACING * 0.84, 1.0, SPACING * 0.84);
const material = new THREE.MeshStandardMaterial({
  roughness: 0.38,
  metalness: 0.08,
});

const mesh = new THREE.InstancedMesh(geometry, material, count);
scene.add(mesh);

// Precompute grid coordinates and radial distances to avoid per-frame allocations
const coords = new Float32Array(count * 3);
const half = (GRID_SIZE - 1) * 0.5;
let ptr = 0;
for (let iz = 0; iz < GRID_SIZE; iz++) {
  for (let ix = 0; ix < GRID_SIZE; ix++) {
    const x = (ix - half) * SPACING;
    const z = (iz - half) * SPACING;
    const r = Math.hypot(x, z);
    coords[ptr++] = x;
    coords[ptr++] = z;
    coords[ptr++] = r;
  }
}

const dummy = new THREE.Object3D();
const colorTrough = new THREE.Color('#273244');
const colorMid = new THREE.Color('#d8cfc0');
const colorCrest = new THREE.Color('#d64924');
const workColor = new THREE.Color();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const startMs = performance.now();

function renderFrame(nowMs) {
  const t = (nowMs - startMs) * 0.001 + 0.6;
  const phase = t * WAVE_SPEED;

  for (let i = 0; i < count; i++) {
    const x = coords[i * 3];
    const z = coords[i * 3 + 1];
    const r = coords[i * 3 + 2];

    const primary = Math.sin(r * WAVE_FREQ - phase);
    const secondary = Math.cos(r * WAVE_FREQ * 0.52 - phase * 0.62 + 1.1) * 0.35;
    const envelope = Math.exp(-r * 0.045);
    const wave = (primary + secondary) * envelope;

    const h = Math.max(0.32, BASE_HEIGHT + wave * WAVE_AMP);
    const lift = wave * 0.68;

    dummy.position.set(x, lift + h * 0.5 - 1.2, z);
    dummy.scale.set(1, h, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);

    const norm = Math.max(0, Math.min(1, wave * 0.52 + 0.5));
    if (norm < 0.5) {
      workColor.copy(colorTrough).lerp(colorMid, norm * 2);
    } else {
      workColor.copy(colorMid).lerp(colorCrest, (norm - 0.5) * 2);
    }
    mesh.setColorAt(i, workColor);
  }

  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  // Subtle slow architectural turntable orbit
  const orbit = t * 0.14;
  camera.position.set(Math.cos(orbit + 0.72) * 24.5, 16.5, Math.sin(orbit + 0.72) * 24.5);
  camera.lookAt(0, -0.35, 0.8);

  crestEl.textContent = `${(phase % (Math.PI * 2)).toFixed(2)} RAD`;
  renderer.render(scene, camera);
}

renderFrame(startMs);
renderer.setAnimationLoop(renderFrame);
