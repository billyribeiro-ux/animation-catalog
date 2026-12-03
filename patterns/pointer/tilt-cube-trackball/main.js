/**
 * Trackball cube.
 *
 * The pointer offset from the viewport centre is treated as the tangent of a ball rolling
 * under a hand: its direction is the rotation axis (perpendicular to the travel), its distance
 * from centre is the spin angle. The cube's quaternion slerps toward that pose every frame, so
 * the object feels weighted and keeps the shortest arc between poses.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// --- Tunables ---------------------------------------------------------------------------------
const ANGLE_GAIN = 1.15; // radians of spin at full pointer deflection
const TAU = 0.22; // seconds of follow lag on the rotation
const CUBE = 2.3; // edge length
const BEVEL = 0.16; // corner rounding
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const axisEl = document.querySelector('[data-axis]');
const spinEl = document.querySelector('[data-spin]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0b0c10');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.55, 7.4);
camera.lookAt(0, 0, 0);

const cube = new THREE.Mesh(
  new RoundedBoxGeometry(CUBE, CUBE, CUBE, 5, BEVEL),
  new THREE.MeshStandardMaterial({ color: 0xd4d8df, metalness: 0.85, roughness: 0.22 })
);
scene.add(cube);

// A warm rim light so the faces shade differently as the cube comes round.
const key = new THREE.DirectionalLight(0xfff2e2, 1.7);
key.position.set(4, 6, 5);
scene.add(key);
const rim = new THREE.PointLight(0xff5a1f, 26, 30, 2);
rim.position.set(-5, -1.5, -4);
scene.add(rim);

// Soft contact shadow drawn once to a small canvas.
const shadowCanvas = document.createElement('canvas');
shadowCanvas.width = 128;
shadowCanvas.height = 128;
const sctx = shadowCanvas.getContext('2d');
const fade = sctx.createRadialGradient(64, 64, 8, 64, 64, 62);
fade.addColorStop(0, 'rgba(0, 0, 0, 0.5)');
fade.addColorStop(1, 'rgba(0, 0, 0, 0)');
sctx.fillStyle = fade;
sctx.fillRect(0, 0, 128, 128);
const shadow = new THREE.Mesh(
  new THREE.PlaneGeometry(4.6, 4.6),
  new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false })
);
shadow.rotation.x = -Math.PI / 2;
shadow.position.y = -2.25;
scene.add(shadow);

const pointer = { x: 0, y: 0 };
window.addEventListener('pointermove', (event) => {
  pointer.x = (event.clientX / window.innerWidth - 0.5) * 2;
  pointer.y = (event.clientY / window.innerHeight - 0.5) * 2;
});

const posed = new THREE.Quaternion(); // where the pointer wants the cube
const axis = new THREE.Vector3();
// A resting pose so the cube is never perfectly face-on and always reads as 3D.
const REST = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, -0.38, 0));

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  const strength = Math.min(1, Math.hypot(pointer.x, pointer.y));
  axis.set(pointer.y, pointer.x, 0);
  if (axis.lengthSq() < 1e-6) axis.set(0, 1, 0); // resting pose: a plain yaw
  axis.normalize();
  posed.setFromAxisAngle(axis, ANGLE_GAIN * strength).multiply(REST);
  cube.quaternion.slerp(posed, 1 - Math.exp(-dt / TAU));

  axisEl.textContent = `${pointer.x >= 0 ? '+' : '−'}x ${pointer.y >= 0 ? '+' : '−'}y`;
  spinEl.textContent = `${((ANGLE_GAIN * strength * 180) / Math.PI).toFixed(1)}°`;

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
renderer.render(scene, camera); // one synchronous frame so the first capture is never blank
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
