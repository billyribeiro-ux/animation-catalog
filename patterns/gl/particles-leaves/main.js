/**
 * Leaves falling and tumbling. One bezier leaf silhouette is instanced across the volume;
 * each leaf carries its own fall rate, sway phase, gust response and tumble rates, so the
 * drift never repeats. A slow global gust breathes through the whole field, and distance
 * fog fades the far leaves into the paper background.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 620; // leaves in the air
const SPAN_X = 26; // width of the fall volume
const TOP = 15; // leaves recycle above this height
const BOTTOM = -2.2; // leaves recycle below this height
const Z_NEAR = 5.5; // nearest fall depth
const Z_FAR = -11; // farthest fall depth
const FALL_MIN = 0.5; // units per second
const FALL_MAX = 1.15;
const SWAY = 1.15; // amplitude of each leaf's side-to-side sway
const GUST = 1.5; // strength of the slow gust across the whole field
const PALETTE = ['#c8792e', '#b4502e', '#8a8b3a', '#93321f', '#d9a441', '#7b4a2a', '#a65e2f'];
// ---------------------------------------------------------------------------------------------

let seed = 21;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const stage = document.querySelector('.stage');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#f2ecdf');
scene.fog = new THREE.Fog('#f2ecdf', 18, 36);

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 4.4, 14);
camera.lookAt(0, 3.8, -1);

scene.add(new THREE.HemisphereLight('#fff7e8', '#8a6a4a', 1.05));
const sun = new THREE.DirectionalLight('#ffe3b8', 1.35);
sun.position.set(7, 11, 6);
scene.add(sun);

// One leaf silhouette drawn with bezier curves, shared by every instance.
const shape = new THREE.Shape();
shape.moveTo(0, -0.5);
shape.quadraticCurveTo(0.38, -0.28, 0.3, 0.1);
shape.quadraticCurveTo(0.24, 0.38, 0, 0.5);
shape.quadraticCurveTo(-0.24, 0.38, -0.3, 0.1);
shape.quadraticCurveTo(-0.38, -0.28, 0, -0.5);
const leafGeometry = new THREE.ShapeGeometry(shape, 8);

const leafMaterial = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
const leaves = new THREE.InstancedMesh(leafGeometry, leafMaterial, COUNT);
leaves.frustumCulled = false;
scene.add(leaves);

// Per-leaf state.
const x0 = new Float32Array(COUNT);
const z0 = new Float32Array(COUNT);
const ys = new Float32Array(COUNT);
const phase = new Float32Array(COUNT);
const fall = new Float32Array(COUNT);
const spinX = new Float32Array(COUNT);
const spinY = new Float32Array(COUNT);
const spinZ = new Float32Array(COUNT);
const swayFreq = new Float32Array(COUNT);
const swayScale = new Float32Array(COUNT);
const gustFactor = new Float32Array(COUNT);
const sizes = new Float32Array(COUNT);

const tint = new THREE.Color();
const respawn = (i, first) => {
  x0[i] = (random() - 0.5) * SPAN_X;
  z0[i] = Z_FAR + random() * (Z_NEAR - Z_FAR);
  ys[i] = first ? BOTTOM + random() * (TOP - BOTTOM) : TOP + random() * 2;
  phase[i] = random() * Math.PI * 2;
  fall[i] = FALL_MIN + random() * (FALL_MAX - FALL_MIN);
  spinX[i] = (random() - 0.5) * 3.2;
  spinY[i] = (random() - 0.5) * 2.4;
  spinZ[i] = (random() - 0.5) * 2.0;
  swayFreq[i] = 0.3 + random() * 0.6;
  swayScale[i] = 0.55 + random() * 0.9;
  gustFactor[i] = 0.6 + random() * 0.9;
  sizes[i] = 0.42 + random() * 0.5;
};
for (let i = 0; i < COUNT; i++) {
  respawn(i, true);
  tint.set(PALETTE[i % PALETTE.length]).offsetHSL(0, 0, (random() - 0.5) * 0.06);
  leaves.setColorAt(i, tint);
}

const dummy = new THREE.Object3D();
const updateLeaves = (t, dt) => {
  const gust = Math.sin(t * 0.21) * 0.6 + Math.sin(t * 0.07 + 2.0) * 0.4;
  for (let i = 0; i < COUNT; i++) {
    ys[i] -= fall[i] * (1 + gust * 0.18 * gustFactor[i]) * dt;
    if (ys[i] < BOTTOM) respawn(i, false);
    const px = x0[i] + Math.sin(t * swayFreq[i] + phase[i]) * SWAY * swayScale[i] + gust * GUST * gustFactor[i];
    const pz = z0[i] + Math.sin(t * swayFreq[i] * 0.7 + phase[i] * 1.7) * 0.5;
    dummy.position.set(px, ys[i], pz);
    dummy.rotation.set(t * spinX[i] + phase[i], t * spinY[i] + phase[i] * 2.1, t * spinZ[i] + phase[i] * 0.7);
    dummy.scale.setScalar(sizes[i]);
    dummy.updateMatrix();
    leaves.setMatrixAt(i, dummy.matrix);
  }
  leaves.instanceMatrix.needsUpdate = true;
};

let lastMs = 0;
renderer.setAnimationLoop((timeMs) => {
  const dt = Math.min(0.05, Math.max(0.001, (timeMs - lastMs) / 1000));
  lastMs = timeMs;
  updateLeaves(timeMs / 1000, dt);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
