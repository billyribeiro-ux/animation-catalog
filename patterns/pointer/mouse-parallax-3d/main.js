/**
 * Mouse Parallax 3D: a Three.js perspective camera eases toward normalized pointer coordinates
 * across an architectural sculpture with distinct foreground, midground and background depth planes.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const PARALLAX_X = 5.4; // world units of horizontal camera travel at viewport edge
const PARALLAX_Y = 3.1; // world units of vertical camera travel at viewport edge
const DAMPING = 1.65; // exponential chase speed (higher = snappier, lower = heavier glide)
const ROLL_STRENGTH = 0.085; // radians of subtle camera banking proportional to lateral offset
const AMBIENT_DRIFT = 0.22; // gentle orbital breathing added while pointer hovers the scene
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const zone = document.querySelector('[data-zone]');
const outX = document.querySelector('[data-cam-x]');
const outY = document.querySelector('[data-cam-y]');
const outR = document.querySelector('[data-cam-r]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#080a0f');
scene.fog = new THREE.FogExp2('#080a0f', 0.032);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const BASE_CAM = new THREE.Vector3(0.6, 0.8, 12.8);
const LOOK_TARGET = new THREE.Vector3(1.1, 0.2, -1.2);
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.copy(BASE_CAM);
camera.lookAt(LOOK_TARGET);

// Materials
const brass = new THREE.MeshStandardMaterial({ color: 0xe4bf84, metalness: 0.92, roughness: 0.18 });
const obsidian = new THREE.MeshStandardMaterial({ color: 0x171c26, metalness: 0.35, roughness: 0.42 });
const slate = new THREE.MeshStandardMaterial({ color: 0x262f40, metalness: 0.55, roughness: 0.32 });
const beacon = new THREE.MeshStandardMaterial({
  color: 0xffb86c,
  emissive: 0xff8a3d,
  emissiveIntensity: 2.2,
  roughness: 0.3,
});

// Midground centerpiece: intersecting sculptural rings and a faceted monolith
const centerpiece = new THREE.Group();
centerpiece.position.set(1.8, 0.25, -0.5);
scene.add(centerpiece);

const outerRing = new THREE.Mesh(new THREE.TorusGeometry(2.75, 0.11, 24, 96), brass);
outerRing.rotation.set(0.32, -0.45, 0.12);
centerpiece.add(outerRing);

const innerRing = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.07, 20, 84), slate);
innerRing.rotation.set(-0.58, 0.4, 0.25);
centerpiece.add(innerRing);

const core = new THREE.Mesh(new THREE.OctahedronGeometry(1.18, 0), obsidian);
core.scale.set(0.95, 1.38, 0.95);
centerpiece.add(core);

const coreWire = new THREE.LineSegments(
  new THREE.EdgesGeometry(core.geometry),
  new THREE.LineBasicMaterial({ color: 0xe6c28b, transparent: true, opacity: 0.72 })
);
coreWire.scale.copy(core.scale).multiplyScalar(1.015);
centerpiece.add(coreWire);

// Foreground floating depth bars (dramatic parallax separation)
const foreground = new THREE.Group();
scene.add(foreground);
const fgSpecs = [
  [-4.6, 2.2, 5.2, 0.14, 4.2, 0.14],
  [5.4, -1.6, 5.8, 0.16, 4.8, 0.16],
  [3.9, 2.9, 4.4, 2.8, 0.09, 0.09],
  [-1.8, -2.7, 4.9, 3.2, 0.09, 0.09],
];
fgSpecs.forEach(([x, y, z, sx, sy, sz], i) => {
  const bar = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), i % 2 === 0 ? brass : obsidian);
  bar.position.set(x, y, z);
  foreground.add(bar);
});

// Background architectural colonnade + warm emissive nodes
const pillars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 1, 0.42), obsidian, 64);
const dummy = new THREE.Object3D();
let seed = 19;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let i = 0; i < 64; i++) {
  const col = (i % 8) - 3.5;
  const row = Math.floor(i / 8);
  dummy.position.set(col * 3.1 + (rand() - 0.5) * 0.8, (rand() - 0.5) * 5.2, -5.5 - row * 2.8);
  dummy.scale.set(1, 3.5 + rand() * 8.5, 1);
  dummy.rotation.y = (rand() - 0.5) * 0.4;
  dummy.updateMatrix();
  pillars.setMatrixAt(i, dummy.matrix);
}
scene.add(pillars);

const nodes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.085, 12, 12), beacon, 28);
for (let i = 0; i < 28; i++) {
  dummy.position.set((rand() - 0.42) * 18, (rand() - 0.5) * 9, -2 - rand() * 14);
  dummy.scale.setScalar(0.7 + rand() * 0.9);
  dummy.updateMatrix();
  nodes.setMatrixAt(i, dummy.matrix);
}
scene.add(nodes);

// Floor grid lines for spatial grounding
const grid = new THREE.GridHelper(36, 28, 0x3b4459, 0x161b26);
grid.position.set(0, -4.4, -6);
scene.add(grid);

// Lighting
const key = new THREE.DirectionalLight(0xfff1dc, 2.2);
key.position.set(7, 9, 8);
scene.add(key);

const warmRim = new THREE.PointLight(0xff9b54, 48, 30, 1.8);
warmRim.position.set(-4.5, 2.5, 4.5);
scene.add(warmRim);

const coolFill = new THREE.PointLight(0x6d9eff, 30, 32, 1.8);
coolFill.position.set(8, -2, 3);
scene.add(coolFill);

// Pointer state
const target = { x: 0, y: 0 };
const current = { x: 0, y: 0 };
let hovered = false;
let hoverStart = 0;

function updatePointer(clientX, clientY) {
  target.x = (clientX / window.innerWidth - 0.5) * 2;
  target.y = -(clientY / window.innerHeight - 0.5) * 2;
}

window.addEventListener('pointermove', (event) => {
  updatePointer(event.clientX, event.clientY);
  if (!hovered) {
    hovered = true;
    hoverStart = performance.now() / 1000;
  }
});

zone.addEventListener('pointerenter', (event) => {
  hovered = true;
  hoverStart = performance.now() / 1000;
  updatePointer(event.clientX, event.clientY);
});

zone.addEventListener('pointerleave', () => {
  hovered = false;
});

const fmt = (n) => `${n >= 0 ? '+' : ''}${n.toFixed(2)}`;

let lastTime = performance.now() / 1000;

function renderFrame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.1, Math.max(0.001, now - lastTime));
  lastTime = now;

  // Gentle orbital drift while hovered keeps depth alive after the pointer settles
  const elapsedHover = hovered ? now - hoverStart : 0;
  const driftX = hovered ? Math.sin(elapsedHover * 1.45) * AMBIENT_DRIFT : 0;
  const driftY = hovered ? Math.cos(elapsedHover * 1.15) * AMBIENT_DRIFT * 0.75 : 0;

  const alpha = 1 - Math.exp(-DAMPING * dt);
  current.x += (target.x + driftX - current.x) * alpha;
  current.y += (target.y + driftY - current.y) * alpha;

  const offsetX = current.x * PARALLAX_X;
  const offsetY = current.y * PARALLAX_Y;
  const roll = -current.x * ROLL_STRENGTH;

  camera.position.set(
    BASE_CAM.x + offsetX,
    BASE_CAM.y + offsetY,
    BASE_CAM.z - Math.abs(current.x) * 1.1
  );
  camera.lookAt(
    LOOK_TARGET.x + current.x * 0.55,
    LOOK_TARGET.y + current.y * 0.35,
    LOOK_TARGET.z
  );
  camera.rotation.z += roll;

  outerRing.rotation.y = -0.45 + now * 0.24 + current.x * 0.32;
  outerRing.rotation.x = 0.32 + current.y * 0.22;
  innerRing.rotation.z = 0.25 - now * 0.32;
  core.rotation.y = now * 0.35 + current.x * 0.45;
  core.rotation.x = Math.sin(now * 0.5) * 0.16 + current.y * 0.25;
  coreWire.rotation.copy(core.rotation);

  outX.textContent = fmt(offsetX);
  outY.textContent = fmt(offsetY);
  outR.textContent = `${roll >= 0 ? '+' : ''}${(roll * 180 / Math.PI).toFixed(1)}°`;

  renderer.render(scene, camera);
}

// Render initial frame synchronously so the first capture is never blank
renderer.render(scene, camera);
renderer.setAnimationLoop(renderFrame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
