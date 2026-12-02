/**
 * Ambient rotate loop. A mounted sculpture turns on its plinth in one continuous,
 * constant-speed rotation at a fixed tilt, so the metal takes the light around the circle.
 * The angle is a pure function of the clock, which makes the loop seamless and immune to
 * slow frames.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const ROT_SPEED = 0.42; // radians per second
const TILT = 0.28; // fixed tilt of the mount, radians
const PLINTH_POSITION = [1.7, 0, 0];
const CAMERA = [0, 2.0, 7.6];
const LOOK_AT = [1.2, 1.9, 0];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const rotationEl = document.querySelector('[data-rotation]');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(...CAMERA);
camera.lookAt(...LOOK_AT);

scene.add(new THREE.HemisphereLight(0xffffff, 0xcbbfa8, 0.55));
const key = new THREE.DirectionalLight(0xfff3e2, 1.1);
key.position.set(3, 6, 4);
scene.add(key);

// Soft contact shadow under the plinth, drawn onto a canvas texture.
function shadowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  gradient.addColorStop(0, 'rgba(56, 47, 34, 0.32)');
  gradient.addColorStop(1, 'rgba(56, 47, 34, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}
const shadow = new THREE.Mesh(
  new THREE.CircleGeometry(1.45, 48),
  new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false })
);
shadow.rotation.x = -Math.PI / 2;
shadow.position.set(PLINTH_POSITION[0], 0.01, PLINTH_POSITION[2]);
scene.add(shadow);

const plinth = new THREE.Mesh(
  new THREE.CylinderGeometry(0.85, 0.95, 1.7, 64),
  new THREE.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.92, metalness: 0 })
);
plinth.position.set(PLINTH_POSITION[0], 0.85, PLINTH_POSITION[2]);
scene.add(plinth);

const mount = new THREE.Group();
mount.position.set(PLINTH_POSITION[0], 2.62, PLINTH_POSITION[2]);
mount.rotation.z = TILT;
scene.add(mount);

const sculpture = new THREE.Mesh(
  new THREE.TorusKnotGeometry(0.52, 0.17, 220, 36),
  new THREE.MeshStandardMaterial({ color: 0xc2905e, metalness: 1, roughness: 0.16 })
);
mount.add(sculpture);

renderer.setAnimationLoop((time) => {
  const seconds = time * 0.001;
  const angle = seconds * ROT_SPEED;
  sculpture.rotation.y = angle;
  sculpture.rotation.x = Math.sin(seconds * 0.13) * 0.08; // barely-there nod keeps the loop alive
  const degrees = String(Math.round(((angle * 180) / Math.PI) % 360)).padStart(3, '0');
  if (rotationEl.textContent !== `${degrees}°`) rotationEl.textContent = `${degrees}°`;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
