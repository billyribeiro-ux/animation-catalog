/**
 * Strobe freeze frames.
 *
 * A fast-moving club scene — chrome knot, orbiting emissives, a hopping icosahedron, a
 * scrolling floor grid — is cut by a 120 BPM strobe: on the beat the exposure and every
 * light slam to overexposed, off the beat everything drops to near-black. The hard flash
 * frames freeze poses that are never held. Poster typography and a beat readout live on
 * top and stay lit through the dark, the way a flyer sits in front of the rig.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const BPM = 120; // strobe beats per minute
const BEAT = 60 / BPM; // seconds per beat
const DUTY = 0.5; // lit share of each beat
const LIT_EXPOSURE = 2.1; // tone-mapping exposure while the flash is on
const DARK_EXPOSURE = 0.05; // exposure between beats
const KEY_LIT = 26; // key light intensity on the beat
const KEY_DARK = 0.35;
// ---------------------------------------------------------------------------------------------

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const frac = (x) => x - Math.floor(x);
const rnd = (i) => frac(Math.sin(i * 127.1) * 43758.5453);

const stage = document.querySelector('[data-stage]');
const flashEl = document.querySelector('[data-flash]');
const readoutEl = document.querySelector('[data-readout]');
const dotLit = document.querySelector('[data-dot-lit]');
const dotDark = document.querySelector('[data-dot-dark]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = DARK_EXPOSURE;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#060608');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 2.6, 9);
camera.lookAt(0, 2, 0);

const key = new THREE.PointLight(0xffffff, KEY_DARK, 40, 2);
key.position.set(4, 6, 5);
scene.add(key);
const rim = new THREE.PointLight(0x88bbff, KEY_DARK * 0.6, 30, 2);
rim.position.set(-5, 3, -4);
scene.add(rim);
scene.add(new THREE.AmbientLight(0x101018, 0.4));

// Scrolling floor grid: gives every flash frame new motion lines.
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(16, 40).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: '#101018', roughness: 0.6, metalness: 0.2 })
);
scene.add(floor);
const grid = new THREE.GridHelper(30, 30, 0x3a4a5a, 0x1a2028);
grid.position.y = 0.02;
scene.add(grid);

// Chrome knot up centre stage.
const knot = new THREE.Mesh(
  new THREE.TorusKnotGeometry(0.95, 0.3, 200, 32),
  new THREE.MeshStandardMaterial({ color: '#dfe3ea', metalness: 1, roughness: 0.12 })
);
knot.position.set(0, 2.5, -0.5);
scene.add(knot);

// Orbiting emissives in two club colours.
const orbiters = new THREE.Group();
scene.add(orbiters);
for (let i = 0; i < 16; i++) {
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.13 + rnd(i + 3) * 0.09, 16, 12),
    new THREE.MeshStandardMaterial({
      color: '#111114',
      emissive: i % 2 === 0 ? 0xff3d7a : 0x37d0ff,
      emissiveIntensity: 1.8,
      roughness: 0.4,
    })
  );
  ball.userData.angle = (i / 16) * Math.PI * 2;
  ball.userData.radius = 3.4 + rnd(i) * 0.5;
  ball.userData.height = 1.2 + rnd(i + 7) * 1.4;
  orbiters.add(ball);
}

// The hopper.
const ico = new THREE.Mesh(
  new THREE.IcosahedronGeometry(0.85, 0),
  new THREE.MeshStandardMaterial({ color: '#d8b545', metalness: 0.6, roughness: 0.25, flatShading: true })
);
scene.add(ico);

let frames = 0;
let lastBeat = -1;

function strobe(t) {
  const phase = frac(t / BEAT);
  const lit = phase < DUTY;
  const f = lit ? 1 : 0.03;
  const beat = Math.floor(t / BEAT);

  renderer.toneMappingExposure = DARK_EXPOSURE + (LIT_EXPOSURE - DARK_EXPOSURE) * f;
  key.intensity = KEY_DARK + (KEY_LIT - KEY_DARK) * f;
  rim.intensity = key.intensity * 0.6;
  flashEl.style.opacity = String(0.12 * f);

  if (lit && beat !== lastBeat) {
    frames++;
    lastBeat = beat;
  }
  dotLit.classList.toggle('on', lit);
  dotDark.classList.toggle('on', !lit);
  readoutEl.innerHTML = `F <b>${String(frames).padStart(3, '0')}</b> · BEAT <b>${String(
    beat % 1000
  ).padStart(3, '0')}</b> · <b>${lit ? 'LIT' : 'DARK'}</b>`;
  return f;
}

function animate(t, f) {
  knot.rotation.set(0.4 + Math.sin(t * 0.9) * 0.35, t * 1.5, 0);
  orbiters.children.forEach((ball, i) => {
    const a = t * 2.4 + ball.userData.angle;
    ball.position.set(
      Math.cos(a) * ball.userData.radius,
      ball.userData.height + Math.sin(t * 3.1 + i * 0.7) * 0.5,
      Math.sin(a) * ball.userData.radius
    );
    ball.material.emissiveIntensity = 1.8 * (0.04 + f);
  });
  ico.position.y = 1.5 + Math.pow(Math.abs(Math.sin(t * 3.2)), 0.6) * 1.7;
  ico.rotation.set(t * 1.6, t * 2.3, 0);
  grid.position.z = (t * 3) % 1;
  camera.position.x = Math.sin(t * 0.4) * 1.6;
  camera.lookAt(0, 2, 0);
}

strobe(0);
animate(0, 1);
renderer.render(scene, camera);

const t0 = performance.now();
function frame(now) {
  const t = (now - t0) / 1000;
  const f = strobe(t);
  animate(t, f);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
