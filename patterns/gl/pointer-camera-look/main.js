/**
 * Pointer camera look. The camera stands fixed inside a round gallery; only its gaze moves.
 * The pointer's normalised position sets a desired yaw and pitch, the current gaze eases toward
 * it with an exponential lag, and a slow idle sway keeps the room breathing even when the
 * pointer is still — so the scene never freezes. No scroll, no camera translation.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const YAW_RANGE = 0.62; // radians of look the pointer can command left/right
const PITCH_RANGE = 0.2; // radians up/down
const LAG = 1.7; // damping rate; smaller is a lazier, heavier gaze
const SWAY_YAW = 0.16; // idle sway amplitude, radians
const SWAY_PITCH = 0.05;
const SWAY_PERIOD = 11; // seconds per idle sway cycle
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#cfc9c0');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, 4.1, -4);

// --- The room ---------------------------------------------------------------------------------
const wall = new THREE.Mesh(
  new THREE.CylinderGeometry(17, 17, 11.5, 72, 1, true),
  new THREE.MeshStandardMaterial({ color: 0xe9e4da, roughness: 0.95, metalness: 0, side: THREE.BackSide })
);
wall.position.y = 5.2;
scene.add(wall);

const floor = new THREE.Mesh(
  new THREE.CircleGeometry(17.5, 64),
  new THREE.MeshStandardMaterial({ color: 0xd7d1c6, roughness: 0.55, metalness: 0.08 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

const ceiling = new THREE.Mesh(
  new THREE.CircleGeometry(17.5, 64),
  new THREE.MeshStandardMaterial({ color: 0xefeae1, roughness: 1 })
);
ceiling.rotation.x = Math.PI / 2;
ceiling.position.y = 10.95;
scene.add(ceiling);

const ART = ['abstract-01', 'abstract-02', 'abstract-03', 'abstract-04', 'abstract-05', 'abstract-06'];
const loader = new THREE.TextureLoader();
for (let k = 0; k < 7; k++) {
  const theta = (k / 7) * Math.PI * 2;
  const piece = new THREE.Group();
  piece.position.set(Math.sin(theta) * 16.4, 4.3, Math.cos(theta) * 16.4);
  piece.lookAt(0, 4.3, 0);
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(3.7, 2.8, 0.14),
    new THREE.MeshStandardMaterial({ color: 0x2a2521, roughness: 0.6 })
  );
  const texture = loader.load(`/assets/${ART[k % ART.length]}.jpg`);
  texture.colorSpace = THREE.SRGBColorSpace;
  const canvas = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 2.4), new THREE.MeshBasicMaterial({ map: texture }));
  canvas.position.z = 0.085;
  piece.add(frame, canvas);
  scene.add(piece);
}

const pedestal = new THREE.Mesh(
  new THREE.CylinderGeometry(0.55, 0.7, 1.2, 24),
  new THREE.MeshStandardMaterial({ color: 0xcfc8bd, roughness: 0.5 })
);
pedestal.position.set(0, 0.6, 5);
scene.add(pedestal);
const knot = new THREE.Mesh(
  new THREE.TorusKnotGeometry(0.62, 0.2, 180, 28),
  new THREE.MeshStandardMaterial({ color: 0xe8e8ee, metalness: 1, roughness: 0.12 })
);
knot.position.set(0, 2.6, 5);
scene.add(knot);

scene.add(new THREE.HemisphereLight(0xfff5e9, 0x8a837a, 1.1));
const warm = new THREE.PointLight(0xffe9cf, 140, 80, 2);
warm.position.set(0, 9.5, 0);
scene.add(warm);
const cool = new THREE.PointLight(0xdfe8ff, 60, 60, 2);
cool.position.set(-7, 5.5, 6);
scene.add(cool);

// Dust motes drifting through the light keep the air alive between pointer moves.
const MOTES = 260;
const motePos = new Float32Array(MOTES * 3);
for (let i = 0; i < MOTES; i++) {
  motePos[i * 3] = (Math.random() - 0.5) * 26;
  motePos[i * 3 + 1] = Math.random() * 9 + 0.4;
  motePos[i * 3 + 2] = (Math.random() - 0.5) * 26 + 4;
}
const moteGeo = new THREE.BufferGeometry();
moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
const motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.05, transparent: true, opacity: 0.5, depthWrite: false }));
motes.frustumCulled = false;
scene.add(motes);

// --- Pointer -----------------------------------------------------------------------------------
const pointer = { x: 0, y: 0 }; // normalised device coordinates
window.addEventListener('pointermove', (event) => {
  pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -((event.clientY / window.innerHeight) * 2 - 1);
});

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const swayYaw = reduced ? 0 : SWAY_YAW;
const swayPitch = reduced ? 0 : SWAY_PITCH;

let yaw = 0;
let pitch = 0;
const look = new THREE.Vector3();
let lastT = 0;

renderer.setAnimationLoop((nowMs) => {
  const t = nowMs / 1000;
  const dt = Math.min(0.25, lastT ? t - lastT : 0.016);
  lastT = t;

  const idleYaw = Math.sin((t / SWAY_PERIOD) * Math.PI * 2) * swayYaw;
  const idlePitch = Math.sin((t / SWAY_PERIOD) * Math.PI * 2 + 1.3) * swayPitch;
  const desiredYaw = pointer.x * YAW_RANGE + idleYaw;
  const desiredPitch = pointer.y * PITCH_RANGE + idlePitch;
  const k = 1 - Math.exp(-LAG * dt);
  yaw += (desiredYaw - yaw) * k;
  pitch += (desiredPitch - pitch) * k;

  const cp = Math.cos(pitch);
  look.set(
    camera.position.x + Math.sin(yaw) * cp * 10,
    camera.position.y + Math.sin(pitch) * 10,
    camera.position.z + Math.cos(yaw) * cp * 10
  );
  camera.lookAt(look);

  knot.rotation.y = t * 0.15;
  const m = moteGeo.attributes.position;
  for (let i = 0; i < MOTES; i++) {
    let y = m.getY(i) - dt * 0.12;
    if (y < 0.2) y = 9.4;
    m.setY(i, y);
  }
  m.needsUpdate = true;

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
