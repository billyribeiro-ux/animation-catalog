/**
 * Instanced voxel wave field.
 *
 * Drives nearly three thousand cubes in a single Three.js InstancedMesh through a 3D diagonal
 * traveling sine wave layered with a cross-harmonic swell. Matrix elements and instance colors
 * are written directly into typed arrays each frame with zero per-frame object allocations.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const GRID_SIZE = 54; // cubes along X and Z (54 x 54 = 2,916 instanced voxels)
const SPACING = 0.96; // world spacing between neighboring voxel centers
const WAVE_FREQ = 0.22; // diagonal spatial wave frequency
const WAVE_SPEED = 2.4; // traveling wave velocity in radians per second
const WAVE_AMP = 2.65; // vertical amplitude of the primary diagonal wave
const CROSS_AMP = 0.85; // amplitude of the secondary orthogonal harmonic ripple
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const countEl = document.querySelector('[data-count]');
const phaseEl = document.querySelector('[data-phase]');

const TOTAL = GRID_SIZE * GRID_SIZE;
countEl.textContent = TOTAL.toLocaleString();

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(stage.clientWidth, stage.clientHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const bgColor = new THREE.Color('#070b14');
scene.background = bgColor;
scene.fog = new THREE.FogExp2(bgColor, 0.0175);

const camera = new THREE.PerspectiveCamera(36, stage.clientWidth / stage.clientHeight, 0.5, 160);
camera.position.set(27, 22, 31);
camera.lookAt(0, -1.2, 0);

// Architectural studio lighting that carves crisp voxel facets.
scene.add(new THREE.HemisphereLight(0x88c8ff, 0x0c162e, 0.72));

const keyLight = new THREE.DirectionalLight(0xeef6ff, 2.25);
keyLight.position.set(18, 34, 16);
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x2890ff, 1.35);
rimLight.position.set(-28, 12, -24);
scene.add(rimLight);

const geometry = new THREE.BoxGeometry(0.76, 1.0, 0.76);
const material = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  metalness: 0.22,
  roughness: 0.34,
});

const voxels = new THREE.InstancedMesh(geometry, material, TOTAL);
voxels.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

// Precompute static grid coordinates and initialize identity matrices + color buffer once.
const gridX = new Float32Array(TOTAL);
const gridZ = new Float32Array(TOTAL);
const radialD = new Float32Array(TOTAL);
const halfExtent = ((GRID_SIZE - 1) * SPACING) * 0.5;
const initMat = new THREE.Matrix4();
const initColor = new THREE.Color();

let idx = 0;
for (let iz = 0; iz < GRID_SIZE; iz++) {
  for (let ix = 0; ix < GRID_SIZE; ix++) {
    const x = ix * SPACING - halfExtent;
    const z = iz * SPACING - halfExtent;
    gridX[idx] = x;
    gridZ[idx] = z;
    radialD[idx] = Math.hypot(x, z);
    initMat.makeTranslation(x, 0, z);
    voxels.setMatrixAt(idx, initMat);
    voxels.setColorAt(idx, initColor);
    idx++;
  }
}
voxels.instanceColor.setUsage(THREE.DynamicDrawUsage);
scene.add(voxels);

// Height-mapped linear RGB palette: deep midnight indigo -> electric cobalt -> glacial cyan peaks.
const cLow = new THREE.Color('#102044');
const cMid = new THREE.Color('#2368ff');
const cHigh = new THREE.Color('#7be2ff');
const cPeak = new THREE.Color('#effaff');

function writeHeightColor(arr, offset, t) {
  let r;
  let g;
  let b;
  if (t < 0.45) {
    const u = t / 0.45;
    r = cLow.r + (cMid.r - cLow.r) * u;
    g = cLow.g + (cMid.g - cLow.g) * u;
    b = cLow.b + (cMid.b - cLow.b) * u;
  } else if (t < 0.82) {
    const u = (t - 0.45) / 0.37;
    r = cMid.r + (cHigh.r - cMid.r) * u;
    g = cMid.g + (cHigh.g - cMid.g) * u;
    b = cMid.b + (cHigh.b - cMid.b) * u;
  } else {
    const u = (t - 0.82) / 0.18;
    r = cHigh.r + (cPeak.r - cHigh.r) * u;
    g = cHigh.g + (cPeak.g - cHigh.g) * u;
    b = cHigh.b + (cPeak.b - cHigh.b) * u;
  }
  arr[offset] = r;
  arr[offset + 1] = g;
  arr[offset + 2] = b;
}

const matArr = voxels.instanceMatrix.array;
const colArr = voxels.instanceColor.array;
const maxWave = WAVE_AMP + CROSS_AMP + 0.55;

function renderFrame(seconds) {
  const phase = seconds * WAVE_SPEED;
  const crossPhase = seconds * (WAVE_SPEED * 0.68);
  const radialPhase = seconds * 1.35;

  for (let i = 0; i < TOTAL; i++) {
    const x = gridX[i];
    const z = gridZ[i];
    const d = radialD[i];

    // Primary 3D diagonal sine wave + orthogonal ripple + gentle center swell.
    const diag = Math.sin((x + z) * WAVE_FREQ - phase);
    const cross = Math.cos((x - z) * (WAVE_FREQ * 0.72) + crossPhase);
    const swell = Math.sin(d * 0.16 - radialPhase) * Math.exp(-d * 0.03);
    const y = diag * WAVE_AMP + cross * CROSS_AMP + swell * 0.55;

    const norm = Math.max(0, Math.min(1, (y + maxWave) / (2 * maxWave)));
    const scaleY = 0.65 + norm * norm * 3.1;
    const scaleXZ = 0.78 + norm * 0.24;

    // Write scale + translation directly into the 4x4 column-major instance matrix.
    const m = i * 16;
    matArr[m] = scaleXZ;
    matArr[m + 5] = scaleY;
    matArr[m + 10] = scaleXZ;
    matArr[m + 12] = x;
    matArr[m + 13] = y + scaleY * 0.35 - 1.2;
    matArr[m + 14] = z;

    writeHeightColor(colArr, i * 3, norm);
  }

  voxels.instanceMatrix.needsUpdate = true;
  voxels.instanceColor.needsUpdate = true;

  // Subtle architectural camera drift across the wave crests.
  const camAngle = 0.74 + Math.sin(seconds * 0.22) * 0.16;
  const radius = 41.5;
  camera.position.set(Math.cos(camAngle) * radius, 21.5 + Math.sin(seconds * 0.35) * 1.4, Math.sin(camAngle) * radius);
  camera.lookAt(0, -1.2, 0);

  phaseEl.textContent = `${(phase % (Math.PI * 2)).toFixed(2)} rad`;

  renderer.render(scene, camera);
}

renderFrame(0);

const startMs = performance.now();
renderer.setAnimationLoop(() => {
  renderFrame((performance.now() - startMs) * 0.001);
});

window.addEventListener('resize', () => {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
});
