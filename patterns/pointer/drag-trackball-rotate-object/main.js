/**
 * Trackball drag on a 3D gyroscope.
 *
 * Each pointer move becomes a screen-space rotation: a quaternion is built from the axis
 * (dy, dx, 0) and premultiplied, so the sculpture turns like a ball held between the
 * fingers. The smoothed angular velocity survives the release as momentum, decays with
 * friction, and blends into a slow idle spin so the piece never sits perfectly still.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const ROT_SENSITIVITY = 0.0075; // radians of rotation per pixel of drag
const FRICTION = 1.35; // per-second exponential decay of the release momentum
const MOMENTUM_SMOOTH = 0.28; // how quickly recent drag speed becomes the release speed
const IDLE_SPIN = { x: 0.05, y: 0.11 }; // resting angular velocity in rad/s
const IDLE_BLEND = 0.6; // how quickly momentum settles into the idle spin
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const rotXOut = document.querySelector('[data-rot-x]');
const rotYOut = document.querySelector('[data-rot-y]');
const spinBar = document.querySelector('[data-spin-bar]');
const spinOut = document.querySelector('[data-spin]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0a0b0e');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.5, 9.4);

// The sculpture: a faceted core wrapped in three tilted rings, rigid as one body.
const rig = new THREE.Group();
scene.add(rig);

const steel = new THREE.MeshStandardMaterial({ color: 0x2e333d, metalness: 0.9, roughness: 0.32, flatShading: true });
const chrome = new THREE.MeshStandardMaterial({ color: 0xd6dae2, metalness: 1, roughness: 0.14 });
const ember = new THREE.MeshStandardMaterial({ color: 0xff5a1f, emissive: 0xff3d00, emissiveIntensity: 1.4, metalness: 0.4, roughness: 0.4 });

const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.12, 1), steel);
rig.add(core);

const ringSpecs = [
  { radius: 1.85, tube: 0.075, segments: 96, material: chrome, tilt: [0.6, 0.2, 0] },
  { radius: 2.5, tube: 0.06, segments: 108, material: ember, tilt: [-1.05, 0, 0.5] },
  { radius: 3.1, tube: 0.05, segments: 120, material: chrome, tilt: [0.2, 0.9, -0.4] },
];
ringSpecs.forEach((spec, index) => {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(spec.radius, spec.tube, 24, spec.segments), spec.material);
  ring.rotation.set(...spec.tilt);
  const bead = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 20), index === 1 ? chrome : ember);
  bead.position.set(spec.radius, 0, 0);
  ring.add(bead);
  rig.add(ring);
});

scene.add(new THREE.DirectionalLight(0xfff1e0, 1.4).translateX(6).translateY(9).translateZ(7));
const rim = new THREE.PointLight(0xff5a1f, 50, 30, 2);
rim.position.set(-6, -2, 5);
scene.add(rim);

// --- Trackball state --------------------------------------------------------------------------
const angular = new THREE.Vector2(IDLE_SPIN.x, IDLE_SPIN.y); // rad/s about screen X and Y
const idleVec = new THREE.Vector2(IDLE_SPIN.x, IDLE_SPIN.y);
const axis = new THREE.Vector3();
const deltaQ = new THREE.Quaternion();
const euler = new THREE.Euler();
const TO_DEG = 180 / Math.PI;
let dragging = false;
let idleBlending = true;
let lastX = 0;
let lastY = 0;
let lastMoveT = 0;

const applySpin = (wx, wy, dt) => {
  const speed = Math.hypot(wx, wy);
  if (speed < 1e-5) return;
  axis.set(wx / speed, wy / speed, 0);
  deltaQ.setFromAxisAngle(axis, speed * dt);
  rig.quaternion.premultiply(deltaQ);
};

stage.addEventListener('pointerdown', (event) => {
  dragging = true;
  idleBlending = false;
  stage.setPointerCapture(event.pointerId);
  lastX = event.clientX;
  lastY = event.clientY;
  lastMoveT = performance.now();
});

stage.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  const now = performance.now();
  const dt = Math.max(4, now - lastMoveT) / 1000;
  const dx = event.clientX - lastX;
  const dy = event.clientY - lastY;
  const wx = (dy / dt) * ROT_SENSITIVITY; // rad/s about screen X from vertical drag
  const wy = (dx / dt) * ROT_SENSITIVITY; // rad/s about screen Y from horizontal drag
  applySpin(wx, wy, dt);
  angular.x += (wx - angular.x) * MOMENTUM_SMOOTH;
  angular.y += (wy - angular.y) * MOMENTUM_SMOOTH;
  lastX = event.clientX;
  lastY = event.clientY;
  lastMoveT = now;
});

const release = () => {
  dragging = false;
};
stage.addEventListener('pointerup', release);
stage.addEventListener('pointercancel', release);

const formatDeg = (radians) => {
  const deg = ((radians * TO_DEG) % 360 + 360) % 360;
  return `${String(Math.round(deg)).padStart(3, '0')}°`;
};

let prev = performance.now();
renderer.setAnimationLoop((time) => {
  const dt = Math.min(0.05, Math.max(0.001, (time - prev) / 1000));
  prev = time;

  if (!dragging) {
    if (angular.length() > 0.02) angular.multiplyScalar(Math.exp(-FRICTION * dt));
    if (idleBlending || angular.length() < 0.16) {
      idleBlending = true;
      const k = 1 - Math.exp(-IDLE_BLEND * dt);
      angular.x += (idleVec.x - angular.x) * k;
      angular.y += (idleVec.y - angular.y) * k;
    }
    applySpin(angular.x, angular.y, dt);
  }

  euler.setFromQuaternion(rig.quaternion, 'YXZ');
  rotXOut.textContent = formatDeg(euler.x);
  rotYOut.textContent = formatDeg(euler.y);
  const spin = angular.length();
  spinBar.style.transform = `scaleX(${Math.min(1, spin / 2.4).toFixed(3)})`;
  spinOut.textContent = `${spin.toFixed(2)} rad/s`;

  renderer.render(scene, camera);
});

renderer.render(scene, camera); // one synchronous frame before the loop starts

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
