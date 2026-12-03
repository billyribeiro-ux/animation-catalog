/**
 * Ripple grid elevation: a 3D-tilted grid of minimalist pillars smoothly lifts in a Gaussian
 * dome directly beneath the raycasted pointer position, with height-mapped architectural tint.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const GRID_COUNT = 21; // pillars per side (21 x 21 = 441 instances)
const PILLAR_SIZE = 0.76; // pillar footprint width and depth
const PILLAR_GAP = 1.02; // center-to-center spacing
const BASE_HEIGHT = 0.7; // resting pillar height
const DOME_AMPLITUDE = 4.6; // peak height added at the dome center
const DOME_SIGMA = 2.65; // Gaussian standard deviation controlling dome breadth
const FOLLOW_SPEED = 11; // exponential smoothing rate for dome center tracking
const ELEVATION_RATE = 10; // per-pillar vertical response speed
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const wrap = document.querySelector('[data-wrap]');
const peakReadout = document.querySelector('[data-peak]');
const cellReadout = document.querySelector('[data-cell]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(wrap.clientWidth, wrap.clientHeight);
wrap.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#eae6de');

const camera = new THREE.PerspectiveCamera(34, wrap.clientWidth / Math.max(1, wrap.clientHeight), 0.1, 120);
camera.position.set(14.5, 16.5, 16.8);
camera.lookAt(0, 0.5, 0.4);

scene.add(new THREE.HemisphereLight('#fffdf8', '#bfb7aa', 1.25));
const sun = new THREE.DirectionalLight('#fff4e4', 1.65);
sun.position.set(14, 24, 10);
scene.add(sun);
const fill = new THREE.DirectionalLight('#d7e2ec', 0.55);
fill.position.set(-16, 10, -12);
scene.add(fill);

const total = GRID_COUNT * GRID_COUNT;
const half = (GRID_COUNT - 1) / 2;
const geometry = new THREE.BoxGeometry(PILLAR_SIZE, 1, PILLAR_SIZE);
geometry.translate(0, 0.5, 0);

const material = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  roughness: 0.72,
  metalness: 0.04,
});
const pillars = new THREE.InstancedMesh(geometry, material, total);
scene.add(pillars);

// Base plate underneath the field so gaps read as deep architectural channels.
const plinth = new THREE.Mesh(
  new THREE.BoxGeometry(GRID_COUNT * PILLAR_GAP + 0.8, 0.4, GRID_COUNT * PILLAR_GAP + 0.8),
  new THREE.MeshStandardMaterial({ color: '#cfc9be', roughness: 0.92, metalness: 0 })
);
plinth.position.y = -0.22;
scene.add(plinth);

const posX = new Float32Array(total);
const posZ = new Float32Array(total);
const heights = new Float32Array(total);

for (let iz = 0; iz < GRID_COUNT; iz++) {
  for (let ix = 0; ix < GRID_COUNT; ix++) {
    const idx = iz * GRID_COUNT + ix;
    posX[idx] = (ix - half) * PILLAR_GAP;
    posZ[idx] = (iz - half) * PILLAR_GAP;
    heights[idx] = BASE_HEIGHT;
  }
}

const lowColor = new THREE.Color('#dbd5ca');
const midColor = new THREE.Color('#f7f3ec');
const peakColor = new THREE.Color('#d25831');
const tempColor = new THREE.Color();
const dummy = new THREE.Object3D();

const raycaster = new THREE.Raycaster();
const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const ndc = new THREE.Vector2();
const hit = new THREE.Vector3();

const dome = { x: 0, z: 0, tx: 0, tz: 0, strength: 0, targetStrength: 0 };

function updatePointer(event) {
  const rect = stage.getBoundingClientRect();
  ndc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  ndc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(ndc, camera);
  if (raycaster.ray.intersectPlane(ground, hit)) {
    const limit = half * PILLAR_GAP;
    dome.tx = Math.max(-limit, Math.min(limit, hit.x));
    dome.tz = Math.max(-limit, Math.min(limit, hit.z));
    if (dome.strength < 0.05) {
      dome.x = dome.tx;
      dome.z = dome.tz;
    }
    dome.targetStrength = 1;
  }
}

stage.addEventListener('pointerenter', updatePointer);
stage.addEventListener('pointermove', updatePointer);
stage.addEventListener('pointerleave', () => {
  dome.targetStrength = 0;
});

const twoSigmaSq = 2 * DOME_SIGMA * DOME_SIGMA;

function stepAndRender(dt, time) {
  const followK = 1 - Math.exp(-FOLLOW_SPEED * dt);
  const elevK = 1 - Math.exp(-ELEVATION_RATE * dt);
  dome.x += (dome.tx - dome.x) * followK;
  dome.z += (dome.tz - dome.z) * followK;
  dome.strength += (dome.targetStrength - dome.strength) * (1 - Math.exp(-7 * dt));

  let maxH = BASE_HEIGHT;
  for (let i = 0; i < total; i++) {
    const x = posX[i];
    const z = posZ[i];
    const dx = x - dome.x;
    const dz = z - dome.z;
    const gauss = Math.exp(-((dx * dx + dz * dz) / twoSigmaSq));
    const idleWave = 0.22 * Math.sin(x * 0.38 + z * 0.32 + time * 1.1) + 0.22;
    const targetH = BASE_HEIGHT + idleWave * (1 - dome.strength * 0.45) + DOME_AMPLITUDE * dome.strength * gauss;
    heights[i] += (targetH - heights[i]) * elevK;

    const h = heights[i];
    if (h > maxH) maxH = h;
    dummy.position.set(x, 0, z);
    dummy.scale.set(1, h, 1);
    dummy.updateMatrix();
    pillars.setMatrixAt(i, dummy.matrix);

    const t = Math.max(0, Math.min(1, (h - BASE_HEIGHT) / DOME_AMPLITUDE));
    if (t < 0.45) {
      tempColor.lerpColors(lowColor, midColor, t / 0.45);
    } else {
      tempColor.lerpColors(midColor, peakColor, (t - 0.45) / 0.55);
    }
    pillars.setColorAt(i, tempColor);
  }

  pillars.instanceMatrix.needsUpdate = true;
  if (pillars.instanceColor) pillars.instanceColor.needsUpdate = true;

  peakReadout.textContent = `${(maxH - BASE_HEIGHT).toFixed(2)}m`;
  const gx = Math.round(dome.x / PILLAR_GAP + half);
  const gz = Math.round(dome.z / PILLAR_GAP + half);
  cellReadout.textContent = dome.strength > 0.08
    ? `${String(gx).padStart(2, '0')}, ${String(gz).padStart(2, '0')}`
    : 'RESTING';

  renderer.render(scene, camera);
}

// Render once synchronously so the opening capture is never empty under software WebGL.
stepAndRender(0.016, 0);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  stepAndRender(dt, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  const w = Math.max(1, wrap.clientWidth);
  const h = Math.max(1, wrap.clientHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
});
