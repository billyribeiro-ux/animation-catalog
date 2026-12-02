/**
 * Drag rotate 3D: drag to spin a three.js sculpture with angular inertia; while hovered
 * without dragging, the object eases toward the pointer with a gentle orbital drift.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const DRAG_SENSITIVITY = 0.0085; // radians rotated per pixel dragged
const DAMPING = 0.93; // angular velocity decay per frame after release
const HOVER_EASE = 0.07; // how quickly the object eases toward the pointer while hovered
const HOVER_DRIFT = 0.85; // radians per second of gentle orbit while hovered
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const anglesEl = document.querySelector('[data-angles]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#080a0e');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.2, 8.2);

const rig = new THREE.Group();
scene.add(rig);

const chrome = new THREE.MeshStandardMaterial({ color: 0xe3e7ef, metalness: 1, roughness: 0.14 });
const copper = new THREE.MeshStandardMaterial({ color: 0xff8a54, metalness: 0.92, roughness: 0.22 });

const core = new THREE.Mesh(new THREE.TorusKnotGeometry(1.55, 0.44, 180, 32, 2, 3), chrome);
rig.add(core);

const ringA = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.045, 16, 96), copper);
ringA.rotation.x = Math.PI * 0.35;
rig.add(ringA);

const ringB = new THREE.Mesh(new THREE.TorusGeometry(2.85, 0.03, 16, 96), chrome);
ringB.rotation.y = Math.PI * 0.28;
ringB.rotation.x = -Math.PI * 0.22;
rig.add(ringB);

const key = new THREE.DirectionalLight(0xfff2e4, 1.8);
key.position.set(5, 7, 6);
scene.add(key);

const rim = new THREE.PointLight(0xff6b35, 45, 25, 2);
rim.position.set(-5, -2, 4);
scene.add(rim);

let dragging = false;
let hovered = false;
let lastX = 0;
let lastY = 0;
let velX = 0;
let velY = 0;
let pointerNX = 0;
let pointerNY = 0;
let hoverTime = 0;
let prevT = performance.now() / 1000;

stage.addEventListener('pointerdown', (event) => {
  dragging = true;
  stage.setPointerCapture(event.pointerId);
  lastX = event.clientX;
  lastY = event.clientY;
  velX = 0;
  velY = 0;
});

stage.addEventListener('pointermove', (event) => {
  pointerNX = (event.clientX / window.innerWidth) * 2 - 1;
  pointerNY = (event.clientY / window.innerHeight) * 2 - 1;
  if (!dragging) return;
  const dx = event.clientX - lastX;
  const dy = event.clientY - lastY;
  lastX = event.clientX;
  lastY = event.clientY;
  velY = dx * DRAG_SENSITIVITY;
  velX = dy * DRAG_SENSITIVITY;
  rig.rotation.y += velY;
  rig.rotation.x += velX;
});

stage.addEventListener('pointerup', () => {
  dragging = false;
});

stage.addEventListener('pointerenter', () => {
  hovered = true;
});

stage.addEventListener('pointerleave', () => {
  hovered = false;
  dragging = false;
});

function formatDeg(rad) {
  const deg = Math.round((((rad * 180) / Math.PI) % 360 + 360) % 360);
  return String(deg).padStart(3, '0');
}

function draw() {
  const now = performance.now() / 1000;
  const dt = Math.min(0.05, Math.max(0.001, now - prevT));
  prevT = now;

  if (!dragging) {
    rig.rotation.y += velY;
    rig.rotation.x += velX;
    velX *= DAMPING;
    velY *= DAMPING;

    if (hovered) {
      hoverTime += dt;
      const targetY = pointerNX * 0.9 + hoverTime * HOVER_DRIFT;
      const targetX = pointerNY * 0.55 + Math.sin(hoverTime * 1.4) * 0.25;
      rig.rotation.y += (targetY - rig.rotation.y) * HOVER_EASE;
      rig.rotation.x += (targetX - rig.rotation.x) * HOVER_EASE;
    }
  }

  anglesEl.textContent = `YAW ${formatDeg(rig.rotation.y)}° · PITCH ${formatDeg(rig.rotation.x)}°`;
  renderer.render(scene, camera);
}

// Render once synchronously so the initial frame is immediately painted.
renderer.render(scene, camera);
renderer.setAnimationLoop(draw);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
