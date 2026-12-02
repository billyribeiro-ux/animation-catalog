/**
 * A product on a studio turntable.
 *
 * The pedestal and bottle rotate at a steady carousel pace; hovering the stage eases the
 * turn up to a faster clip and lifts the glow ring around the base, the camera parallaxes
 * with the pointer, and the bottle can be grabbed and thrown with inertia — decaying back
 * to the idle carousel speed. Because the turn never stops, a captured hover always shows
 * clear motion.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// --- Tunables ---------------------------------------------------------------------------------
const BASE_RATE = 0.34; // radians per second of the idle turn
const HOVER_MULT = 2.6; // turn speed multiplier while hovered
const RATE_EASE = 3.2; // how quickly the speed eases toward its target
const PARALLAX = 0.5; // world units the camera drifts with the pointer
const DRAG_GAIN = 0.0075; // radians per pixel when dragging the bottle
const RING_GLOW = 1.6; // emissive intensity of the base ring while hovered
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);

// Fog and background share one colour so the floor melts into the studio backdrop.
const BG = '#e6e2db';
const scene = new THREE.Scene();
scene.background = new THREE.Color(BG);
scene.fog = new THREE.Fog(BG, 16, 44);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 80);
const CAM = { x: 0.5, y: 1.95, z: 5.6 };
const LOOK = new THREE.Vector3(0.55, 0.95, 0);

scene.add(new THREE.HemisphereLight('#ffffff', '#d8d2c6', 0.85));
const key = new THREE.DirectionalLight('#ffffff', 1.5);
key.position.set(4, 7, 4);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.camera.left = -6;
key.shadow.camera.right = 6;
key.shadow.camera.top = 8;
key.shadow.camera.bottom = -2;
key.shadow.camera.near = 1;
key.shadow.camera.far = 30;
key.shadow.bias = -0.0004;
scene.add(key);
const rim = new THREE.DirectionalLight('#ffe3d0', 0.6);
rim.position.set(-4, 5, -5);
scene.add(rim);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(40, 64),
  new THREE.MeshStandardMaterial({ color: BG, roughness: 0.6, metalness: 0.05 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Pedestal, base plate and glow ring.
const turntable = new THREE.Group();
scene.add(turntable);
const pedestal = new THREE.Mesh(
  new THREE.CylinderGeometry(1.45, 1.6, 0.5, 64),
  new THREE.MeshStandardMaterial({ color: '#eae6df', roughness: 0.5, metalness: 0.04 })
);
pedestal.position.y = 0.25;
pedestal.castShadow = true;
pedestal.receiveShadow = true;
turntable.add(pedestal);
const plate = new THREE.Mesh(
  new THREE.CylinderGeometry(2.1, 2.2, 0.08, 64),
  new THREE.MeshStandardMaterial({ color: '#d9d4cb', roughness: 0.6 })
);
plate.position.y = 0.04;
plate.receiveShadow = true;
turntable.add(plate);
const ring = new THREE.Mesh(
  new THREE.TorusGeometry(1.28, 0.02, 8, 96),
  new THREE.MeshStandardMaterial({ color: '#5a241c', emissive: '#e2604c', emissiveIntensity: 0.12, roughness: 0.4 })
);
ring.rotation.x = Math.PI / 2;
ring.position.y = 0.512;
turntable.add(ring);

// The bottle: blush glass over amber juice, gold collar and cap, printed emblem.
const product = new THREE.Group();
product.position.y = 0.5;
turntable.add(product);
const liquid = new THREE.Mesh(
  new RoundedBoxGeometry(0.95, 1.16, 0.44, 4, 0.13),
  new THREE.MeshStandardMaterial({ color: '#e08b4a', roughness: 0.3, metalness: 0 })
);
liquid.position.y = 0.68;
product.add(liquid);
const glass = new THREE.Mesh(
  new RoundedBoxGeometry(1.15, 1.5, 0.6, 4, 0.18),
  new THREE.MeshPhysicalMaterial({
    color: '#f2cdb4',
    transparent: true,
    opacity: 0.42,
    roughness: 0.06,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.5,
  })
);
glass.position.y = 0.75;
glass.castShadow = true;
product.add(glass);
const gold = new THREE.MeshStandardMaterial({ color: '#c9a24b', roughness: 0.28, metalness: 1, envMapIntensity: 1.2 });
const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.16, 32), gold);
collar.position.y = 1.58;
product.add(collar);
const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.42, 32), gold);
cap.position.y = 1.87;
cap.castShadow = true;
product.add(cap);

// Emblem printed on the glass front, drawn after the fonts are ready.
const emblemCanvas = document.createElement('canvas');
emblemCanvas.width = 256;
emblemCanvas.height = 256;
const drawEmblem = () => {
  const g = emblemCanvas.getContext('2d');
  g.clearRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(58, 46, 38, 0.85)';
  g.lineWidth = 6;
  g.beginPath();
  g.arc(128, 128, 108, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = 'rgba(58, 46, 38, 0.85)';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = 'italic 400 96px Lora, serif';
  g.fillText('OB', 128, 132);
};
drawEmblem();
const emblemTex = new THREE.CanvasTexture(emblemCanvas);
emblemTex.colorSpace = THREE.SRGBColorSpace;
document.fonts.ready.then(() => {
  drawEmblem();
  emblemTex.needsUpdate = true;
});
const emblem = new THREE.Mesh(
  new THREE.CircleGeometry(0.3, 48),
  new THREE.MeshBasicMaterial({ map: emblemTex, transparent: true, depthWrite: false })
);
emblem.position.set(0, 0.78, 0.305);
product.add(emblem);

// Interaction: hover speeds the turn and lifts the ring; drag spins with inertia.
const pointer = { x: 0, y: 0 };
let hovered = false;
let dragging = false;
let lastX = 0;
let flick = 0;
stage.addEventListener('pointerenter', () => {
  hovered = true;
});
stage.addEventListener('pointerleave', () => {
  hovered = false;
});
stage.addEventListener('pointerdown', (e) => {
  dragging = true;
  lastX = e.clientX;
});
window.addEventListener('pointerup', () => {
  dragging = false;
});
window.addEventListener('pointermove', (e) => {
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
  if (dragging) {
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    const delta = dx * DRAG_GAIN;
    turn += delta;
    flick = THREE.MathUtils.clamp(delta * 60, -4, 4);
  }
});

let turn = 0;
let hoverT = 0;
let lastMs = 0;

function render(ms) {
  const dt = Math.min(0.05, (ms - lastMs) / 1000 || 0.016);
  lastMs = ms;
  hoverT += ((hovered ? 1 : 0) - hoverT) * Math.min(1, RATE_EASE * dt);
  turn += (BASE_RATE * (1 + hoverT * (HOVER_MULT - 1)) + flick) * dt;
  if (!dragging) flick *= Math.exp(-dt * 2.2);
  turntable.rotation.y = turn;
  ring.material.emissiveIntensity = 0.12 + hoverT * RING_GLOW;

  camera.position.set(CAM.x + pointer.x * PARALLAX, CAM.y - pointer.y * PARALLAX * 0.5, CAM.z);
  camera.lookAt(LOOK);
  renderer.render(scene, camera);
}

render(16);
renderer.setAnimationLoop(render);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
