/**
 * Instanced forest. Two InstancedMeshes — trunks and canopies — share one list of transforms,
 * so a thousand pines cost two draw calls. A slow gust field drives every tree's lean from a
 * per-instance phase, pollen drifts through the clearing, and the camera glides along a low
 * orbit at the edge of it. The mist and the sky are the same colour so the horizon disappears.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// --- Tunables ---------------------------------------------------------------------------------
const TREES = 950;            // instanced pines
const SWAY_AMPLITUDE = 0.055; // peak lean, radians, at full gust
const SWAY_SPEED = 1.15;      // sway rate of each tree
const GUST_SPEED = 0.16;      // how slowly the gust field breathes
const CLEARING_RADIUS = 11.5; // trees start outside this radius
const ORBIT_RADIUS = 8.6;     // camera orbit radius inside the clearing
const ORBIT_RATE = 0.045;     // radians per second along the orbit
const POLLEN = 900;           // drifting pollen particles
const FOG_NEAR = 26;
const FOG_FAR = 110;
// -----------------------------------------------------------------------------------------------

let seed = 9;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#dfe8df');
scene.fog = new THREE.Fog('#dfe8df', FOG_NEAR, FOG_FAR);

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 260);

function softDisc(size = 64) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.45)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

// Trunk and canopy are primitives offset upward in geometry space, so rotating an instance
// about its origin bends the tree from the ground.
const trunkGeo = new THREE.CylinderGeometry(0.14, 0.3, 2.4, 6);
trunkGeo.translate(0, 1.2, 0);
const canopyGeo = mergeGeometries([
  new THREE.ConeGeometry(1.3, 2.4, 7).translate(0, 2.6, 0),
  new THREE.ConeGeometry(0.9, 1.9, 7).translate(0, 4.15, 0),
]);
const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ roughness: 0.9 }), TREES);
const canopies = new THREE.InstancedMesh(canopyGeo, new THREE.MeshStandardMaterial({ roughness: 0.85 }), TREES);

const px = new Float32Array(TREES);
const pz = new Float32Array(TREES);
const scl = new Float32Array(TREES);
const rotY = new Float32Array(TREES);
const phase = new Float32Array(TREES);
const sway = new Float32Array(TREES);
const trunkColor = new THREE.Color();
const leafColor = new THREE.Color();
for (let i = 0; i < TREES; i++) {
  const radius = CLEARING_RADIUS + 1 + Math.sqrt(random()) * (78 - CLEARING_RADIUS);
  const angle = random() * Math.PI * 2;
  px[i] = Math.cos(angle) * radius;
  pz[i] = Math.sin(angle) * radius;
  scl[i] = 0.7 + random() * 0.95;
  rotY[i] = random() * Math.PI * 2;
  phase[i] = random() * Math.PI * 2;
  sway[i] = 0.55 + random() * 0.45;
  trunks.setColorAt(i, trunkColor.setHSL(0.07 + random() * 0.03, 0.2 + random() * 0.08, 0.22 + random() * 0.09));
  canopies.setColorAt(i, leafColor.setHSL(0.3 + (random() - 0.5) * 0.06, 0.38 + random() * 0.2, 0.28 + random() * 0.17));
}
trunks.instanceColor.needsUpdate = true;
canopies.instanceColor.needsUpdate = true;
scene.add(trunks, canopies);

// Mossy ground, tiled blotches on a plain base.
const moss = document.createElement('canvas');
moss.width = moss.height = 256;
const mg = moss.getContext('2d');
mg.fillStyle = '#42604a';
mg.fillRect(0, 0, 256, 256);
for (let i = 0; i < 260; i++) {
  mg.fillStyle = random() < 0.5 ? 'rgba(32, 52, 40, 0.16)' : 'rgba(108, 138, 96, 0.13)';
  mg.beginPath();
  mg.ellipse(random() * 256, random() * 256, 6 + random() * 26, 4 + random() * 14, random() * Math.PI, 0, Math.PI * 2);
  mg.fill();
}
const mossTex = new THREE.CanvasTexture(moss);
mossTex.wrapS = mossTex.wrapT = THREE.RepeatWrapping;
mossTex.colorSpace = THREE.SRGBColorSpace;
mossTex.repeat.set(16, 16);
const ground = new THREE.Mesh(
  new THREE.CircleGeometry(120, 48).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ map: mossTex, roughness: 1 })
);
scene.add(ground);

// Pollen drifting through the clearing.
const pollenBase = new Float32Array(POLLEN * 3);
const pollenPos = new Float32Array(POLLEN * 3);
for (let i = 0; i < POLLEN; i++) {
  const radius = 2 + Math.sqrt(random()) * 38;
  const angle = random() * Math.PI * 2;
  pollenBase[i * 3] = Math.cos(angle) * radius;
  pollenBase[i * 3 + 1] = 0.3 + random() * 5.6;
  pollenBase[i * 3 + 2] = Math.sin(angle) * radius;
}
const pollenGeo = new THREE.BufferGeometry();
pollenGeo.setAttribute('position', new THREE.BufferAttribute(pollenPos, 3));
const pollen = new THREE.Points(pollenGeo, new THREE.PointsMaterial({
  size: 0.14,
  map: softDisc(),
  color: '#fff6df',
  transparent: true,
  opacity: 0.75,
  depthWrite: false,
  sizeAttenuation: true,
}));
scene.add(pollen);

scene.add(new THREE.HemisphereLight('#f2f8ef', '#516e58', 1.0));
const sun = new THREE.DirectionalLight('#ffe9c2', 2.1);
sun.position.set(38, 30, -26);
scene.add(sun);

const dummy = new THREE.Object3D();
const gustAt = (t) => 0.55 + 0.45 * Math.sin(t * GUST_SPEED) * Math.sin(t * GUST_SPEED * 0.43 + 1.7);

function applySway(t) {
  const gust = Math.max(0.15, gustAt(t));
  for (let i = 0; i < TREES; i++) {
    const a = Math.sin(t * SWAY_SPEED + phase[i]) * SWAY_AMPLITUDE * gust * sway[i];
    const b = Math.cos(t * SWAY_SPEED * 0.71 + phase[i] * 1.6) * SWAY_AMPLITUDE * 0.7 * gust * sway[i];
    dummy.position.set(px[i], 0, pz[i]);
    dummy.rotation.set(a, rotY[i], b);
    dummy.scale.setScalar(scl[i]);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    canopies.setMatrixAt(i, dummy.matrix);
  }
  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
}

function applyPollen(t) {
  for (let i = 0; i < POLLEN; i++) {
    pollenPos[i * 3] = pollenBase[i * 3] + Math.sin(t * 0.22 + i * 1.7) * 0.9;
    pollenPos[i * 3 + 1] = pollenBase[i * 3 + 1] + Math.sin(t * 0.31 + i * 0.9) * 0.5;
    pollenPos[i * 3 + 2] = pollenBase[i * 3 + 2] + Math.cos(t * 0.19 + i * 2.3) * 0.9;
  }
  pollenGeo.attributes.position.needsUpdate = true;
}

let lastReadout = -1;
renderer.setAnimationLoop((timeMs) => {
  const t = timeMs / 1000;
  applySway(t);
  applyPollen(t);
  const w = t * ORBIT_RATE;
  camera.position.set(Math.cos(w) * ORBIT_RADIUS, 3.1 + 0.35 * Math.sin(t * 0.13), Math.sin(w) * ORBIT_RADIUS);
  camera.lookAt(Math.cos(w + 2.4) * 5, 2.3, Math.sin(w + 2.4) * 5);
  const gust = Math.max(0, gustAt(t));
  if (t - lastReadout > 0.12) {
    lastReadout = t;
    readout.textContent = `${(2.6 + 2.2 * gust).toFixed(1)} m/s`;
  }
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
