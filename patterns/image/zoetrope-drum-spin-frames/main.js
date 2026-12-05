/**
 * Zoetrope. A three.js drum carries twelve vertical viewing slits and, just inside them,
 * twelve stills from the turn sequence. The drum idles at exhibition speed; dragging spins
 * it directly and a flick leaves inertial momentum that decays back to the idle rate. The
 * strobe is real geometry: stills are only visible through whichever slit faces the camera.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IDLE_SPEED = 4.4; // rad/s exhibition spin (about 42 rpm)
const DRAG_GAIN = 0.016; // rad/s of drum speed per px/s of pointer speed
const DRAG_CATCH = 10; // how quickly the drum takes on the pointer's speed
const COAST_RETURN = 1.05; // 1/s; how quickly momentum decays back to idle
const SLITS = 12;
const DRUM_RADIUS = 2.6;
const DRUM_HEIGHT = 1.55;
// ---------------------------------------------------------------------------------------------

import * as THREE from 'three';

const stage = document.querySelector('[data-stage]');
const rpmEl = document.querySelector('[data-rpm]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x0b0c10, 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x0b0c10, 10, 20);

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 2.3, 6.7);
camera.lookAt(0, 1.1, 0);

scene.add(new THREE.AmbientLight(0xbfc6d4, 0.65));
const key = new THREE.DirectionalLight(0xfff0da, 1.5);
key.position.set(5, 8, 6);
scene.add(key);
const warm = new THREE.PointLight(0xd8a24a, 26, 18, 2);
warm.position.set(-4, 4.5, 3.5);
scene.add(warm);

// Floor and a soft shadow plate.
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(14, 48),
  new THREE.MeshStandardMaterial({ color: 0x111419, roughness: 0.95 }),
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);
const shadow = new THREE.Mesh(
  new THREE.CircleGeometry(3.4, 40),
  new THREE.MeshBasicMaterial({ color: 0x060709, transparent: true, opacity: 0.55 }),
);
shadow.rotation.x = -Math.PI / 2;
shadow.position.y = 0.012;
scene.add(shadow);

// Pedestal and spindle.
const pedestal = new THREE.Mesh(
  new THREE.CylinderGeometry(2.9, 3.15, 0.32, 48),
  new THREE.MeshStandardMaterial({ color: 0x1a1e25, roughness: 0.6, metalness: 0.3 }),
);
pedestal.position.y = 0.16;
scene.add(pedestal);
const spindle = new THREE.Mesh(
  new THREE.CylinderGeometry(0.09, 0.09, 2.3, 16),
  new THREE.MeshStandardMaterial({ color: 0x3a3f47, roughness: 0.35, metalness: 0.8 }),
);
spindle.position.y = 1.35;
scene.add(spindle);
const finial = new THREE.Mesh(
  new THREE.SphereGeometry(0.14, 16, 12),
  new THREE.MeshStandardMaterial({ color: 0xd8a24a, roughness: 0.3, metalness: 0.7 }),
);
finial.position.y = 2.5;
scene.add(finial);

// Drum: slitted wall + rims, everything that spins lives in this group.
const drum = new THREE.Group();
drum.position.y = 1.15;
scene.add(drum);

const slitCanvas = document.createElement('canvas');
slitCanvas.width = 1024;
slitCanvas.height = 128;
const sctx = slitCanvas.getContext('2d');
sctx.fillStyle = '#262b34';
sctx.fillRect(0, 0, 1024, 128);
sctx.fillStyle = '#333a45';
sctx.fillRect(0, 0, 1024, 10);
sctx.fillRect(0, 118, 1024, 10);
const pitch = 1024 / SLITS;
for (let index = 0; index < SLITS; index++) {
  sctx.clearRect(index * pitch + pitch / 2 - 15, 20, 30, 88);
}
const slitTexture = new THREE.CanvasTexture(slitCanvas);
slitTexture.colorSpace = THREE.SRGBColorSpace;
const wall = new THREE.Mesh(
  new THREE.CylinderGeometry(DRUM_RADIUS, DRUM_RADIUS, DRUM_HEIGHT, 96, 1, true),
  new THREE.MeshBasicMaterial({
    map: slitTexture,
    transparent: true,
    alphaTest: 0.4,
    side: THREE.DoubleSide,
  }),
);
drum.add(wall);

const rimMaterial = new THREE.MeshStandardMaterial({ color: 0x2c313b, roughness: 0.4, metalness: 0.6 });
const rimTop = new THREE.Mesh(new THREE.TorusGeometry(DRUM_RADIUS + 0.01, 0.045, 10, 72), rimMaterial);
rimTop.rotation.x = Math.PI / 2;
rimTop.position.y = DRUM_HEIGHT / 2;
const rimBottom = rimTop.clone();
rimBottom.position.y = -DRUM_HEIGHT / 2;
drum.add(rimTop, rimBottom);

// Twelve stills mounted just inside the wall, each halfway between two slits.
const FRAME_INDICES = Array.from({ length: SLITS }, (_, index) => index * 4); // 0, 4, … 44 of 48
const loader = new THREE.TextureLoader();
const frameRadius = DRUM_RADIUS - 0.16;
FRAME_INDICES.forEach((frameIndex, slot) => {
  const texture = loader.load(`/assets/sequence/frame-${String(frameIndex).padStart(3, '0')}.jpg`);
  texture.colorSpace = THREE.SRGBColorSpace;
  const still = new THREE.Mesh(
    new THREE.PlaneGeometry(1.32, 0.83),
    new THREE.MeshBasicMaterial({ map: texture }),
  );
  const angle = ((slot + 0.5) / SLITS) * Math.PI * 2;
  still.position.set(Math.sin(angle) * frameRadius, 0, Math.cos(angle) * frameRadius);
  still.rotation.y = angle + Math.PI; // face the centre
  drum.add(still);
});

// --- Drag with momentum -----------------------------------------------------------------------
let speed = IDLE_SPEED;
let dragging = false;
let lastX = 0;
let lastT = 0;
let pointerSpeed = 0;

renderer.domElement.addEventListener('pointerdown', (event) => {
  dragging = true;
  stage.setPointerCapture(event.pointerId);
  lastX = event.clientX;
  lastT = performance.now();
  pointerSpeed = 0;
});

renderer.domElement.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  const now = performance.now();
  const dt = Math.max(1, now - lastT) / 1000;
  const dx = event.clientX - lastX;
  pointerSpeed = pointerSpeed * 0.6 + (dx / dt) * 0.4;
  lastX = event.clientX;
  lastT = now;
});

const release = () => {
  dragging = false;
};
renderer.domElement.addEventListener('pointerup', release);
renderer.domElement.addEventListener('pointercancel', release);

let lastFrame = performance.now();
let rpmTimer = 0;

function loop(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;

  if (dragging) {
    const target = IDLE_SPEED - pointerSpeed * DRAG_GAIN;
    speed += (target - speed) * Math.min(1, dt * DRAG_CATCH);
  } else {
    speed += (IDLE_SPEED - speed) * (1 - Math.exp(-dt * COAST_RETURN));
  }

  drum.rotation.y += speed * dt;

  rpmTimer += dt;
  if (rpmTimer > 0.12) {
    rpmTimer = 0;
    rpmEl.textContent = String(Math.max(0, Math.round((speed * 60) / (Math.PI * 2))));
  }

  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
loop(performance.now());

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
