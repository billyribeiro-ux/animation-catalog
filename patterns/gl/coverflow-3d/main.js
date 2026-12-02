/**
 * Ring coverflow: twelve textured panels on a slow carousel. The pointer leans the ring and
 * swings it around its centre; the panel facing front lifts, brightens and drives the
 * now-showing readout. The ring idles on its own spin, so the scene never sits still.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const CARDS = 12;
const RADIUS = 5.4;         // ring radius in metres
const CARD_W = 3.0;
const CARD_H = 4.0;
const SPIN_SPEED = 0.12;    // radians per second of idle drift
const POINTER_YAW = 0.9;    // ring rotation across a full pointer sweep
const POINTER_TILT = 0.16;  // ring tilt across the pointer's height
const LAG = 3.4;            // how quickly the ring catches up with the pointer
const FRONT_BOOST = 0.16;   // extra scale on the panel facing the viewer
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const nameOut = document.querySelector('[data-now]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0b0e15');
scene.fog = new THREE.Fog('#0b0e15', 11, 21);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 2.7, 14.4);
camera.lookAt(0, 1.9, 0);

const NAMES = ['Mesh gradient', 'Arcs', 'Stripes', 'Dot grid', 'Dunes', 'Glitch', 'Circles', 'Mosaic'];
const loader = new THREE.TextureLoader();
const textures = NAMES.map((_, index) => {
  const texture = loader.load(`/assets/abstract-0${index + 1}.jpg`);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
});

const ring = new THREE.Group();
ring.position.y = 2.0;
scene.add(ring);

const backGeo = new THREE.PlaneGeometry(CARD_W * 1.06, CARD_H * 1.06);
const cards = [];
for (let i = 0; i < CARDS; i++) {
  const angle = (i / CARDS) * Math.PI * 2;
  const card = new THREE.Mesh(
    new THREE.PlaneGeometry(CARD_W, CARD_H),
    new THREE.MeshBasicMaterial({ map: textures[i % NAMES.length] })
  );
  const back = new THREE.Mesh(backGeo, new THREE.MeshBasicMaterial({ color: '#1a2130' }));
  back.position.z = -0.02;
  card.add(back);
  card.position.set(Math.sin(angle) * RADIUS, 0, Math.cos(angle) * RADIUS);
  card.rotation.y = angle;
  ring.add(card);
  cards.push({ mesh: card, material: card.material, angle });
}

let px = 0;
let py = 0;
let yaw = 0;
let tilt = 0;
const onMove = (x, y) => {
  px = (x / window.innerWidth) * 2 - 1;
  py = (y / window.innerHeight) * 2 - 1;
};
window.addEventListener('pointermove', (e) => onMove(e.clientX, e.clientY));
window.addEventListener('mousemove', (e) => onMove(e.clientX, e.clientY));

let last = performance.now();
let shown = '';
function frame(now) {
  const dt = Math.min(0.06, (now - last) / 1000);
  last = now;
  const ease = 1 - Math.exp(-dt * LAG);
  yaw += (px * POINTER_YAW - yaw) * ease;
  tilt += (py * POINTER_TILT - tilt) * ease;
  ring.rotation.y = now * 0.001 * SPIN_SPEED + yaw;
  ring.rotation.x = tilt;

  for (const card of cards) {
    const facing = Math.cos(card.angle + ring.rotation.y);
    const front = Math.max(facing, 0);
    card.material.color.setScalar(0.24 + 0.76 * Math.pow(front, 1.5));
    const s = 1 + FRONT_BOOST * Math.pow(front, 4);
    card.mesh.scale.set(s, s, 1);
    card.mesh.position.y = 0.18 * Math.pow(front, 2);
  }

  const frontIndex =
    ((Math.round((-ring.rotation.y / (Math.PI * 2)) * CARDS) % CARDS) + CARDS) % CARDS;
  const label = `${String(frontIndex + 1).padStart(2, '0')} / ${CARDS} · ${NAMES[
    frontIndex % NAMES.length
  ].toUpperCase()}`;
  if (label !== shown) {
    shown = label;
    nameOut.textContent = label;
  }

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
