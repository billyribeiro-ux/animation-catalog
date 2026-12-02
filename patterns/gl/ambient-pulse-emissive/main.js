/**
 * Ambient pulse-emissive. A flat-shaded core pulses its emissive intensity on a double-beat
 * rhythm while a point light inside it pulses with the same curve, so the surrounding
 * pillars, ring and floor visibly breathe with the core. A meter in the corner mirrors the
 * beat. Everything is a pure function of the clock.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const BACKDROP = '#0a0b0e';
const FOG_DENSITY = 0.07;
const PULSE_PERIOD = 1.9; // seconds per beat
const EMISSIVE_LOW = 0.55;
const EMISSIVE_HIGH = 3.6;
const LIGHT_LOW = 6;
const LIGHT_HIGH = 80;
const CORE_POSITION = [0.2, 1.7, 0];
const CAMERA = [0, 1.8, 8.4];
const LOOK_AT = [0.2, 1.3, 0];
const METER_CELLS = 26;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const valueEl = document.querySelector('[data-value]');
const meterEl = document.querySelector('[data-meter]');

const cells = [];
for (let index = 0; index < METER_CELLS; index++) {
  const cell = document.createElement('span');
  meterEl.appendChild(cell);
  cells.push(cell);
}

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(BACKDROP);
scene.fog = new THREE.FogExp2(BACKDROP, FOG_DENSITY);

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(...CAMERA);
camera.lookAt(...LOOK_AT);

scene.add(new THREE.HemisphereLight(0x23262d, 0x050608, 0.5));

// The floor is lit only by the core, so its pool of light pulses with the beat.
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(9, 64),
  new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.9, metalness: 0.1 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

const core = new THREE.Mesh(
  new THREE.IcosahedronGeometry(0.85, 1),
  new THREE.MeshStandardMaterial({
    color: 0x201512,
    roughness: 0.4,
    metalness: 0.1,
    flatShading: true,
    emissive: 0xff4a26,
    emissiveIntensity: EMISSIVE_LOW,
  })
);
core.position.set(...CORE_POSITION);
scene.add(core);

const heart = new THREE.PointLight(0xff4a26, LIGHT_LOW, 22, 2);
heart.position.set(CORE_POSITION[0], CORE_POSITION[1] + 0.2, CORE_POSITION[2] + 0.9);
scene.add(heart);

const ring = new THREE.Mesh(
  new THREE.TorusGeometry(1.7, 0.05, 16, 96),
  new THREE.MeshStandardMaterial({ color: 0x30343c, roughness: 0.35, metalness: 0.7 })
);
ring.position.set(...CORE_POSITION);
ring.rotation.set(1.15, 0.4, 0);
scene.add(ring);

// Dark pillars around the hall catch the pulse on their inner faces.
const PILLARS = 30;
const pillars = new THREE.InstancedMesh(
  new THREE.BoxGeometry(0.34, 1, 0.34),
  new THREE.MeshStandardMaterial({ color: 0x171a1f, roughness: 0.7, metalness: 0.2 }),
  PILLARS
);
const dummy = new THREE.Object3D();
let seed = 11;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let index = 0; index < PILLARS; index++) {
  const angle = (index / PILLARS) * Math.PI * 2 + random() * 0.18;
  const distance = 3.4 + random() * 1.8;
  const height = 0.8 + random() * 2.4;
  dummy.position.set(Math.cos(angle) * distance, height / 2, Math.sin(angle) * distance);
  dummy.scale.set(1, height, 1);
  dummy.rotation.y = random() * Math.PI;
  dummy.updateMatrix();
  pillars.setMatrixAt(index, dummy.matrix);
}
scene.add(pillars);

// Double-beat rhythm: one strong thump, one soft echo, then rest.
function beat(t) {
  const p = (t % PULSE_PERIOD) / PULSE_PERIOD;
  const bump = (centre, width) => Math.exp(-(((p - centre) / width) ** 2));
  return Math.min(1, bump(0.12, 0.09) + 0.45 * bump(0.42, 0.1));
}

let lastLevel = -1;
renderer.setAnimationLoop((time) => {
  const t = time * 0.001;
  const level = beat(t);
  core.material.emissiveIntensity = EMISSIVE_LOW + (EMISSIVE_HIGH - EMISSIVE_LOW) * level;
  heart.intensity = LIGHT_LOW + (LIGHT_HIGH - LIGHT_LOW) * level;
  core.rotation.y = t * 0.35;
  core.rotation.x = Math.sin(t * 0.21) * 0.25;
  ring.rotation.z = Math.sin(t * 0.18) * 0.12;

  const shown = Math.round(level * 100);
  if (shown !== lastLevel) {
    lastLevel = shown;
    valueEl.textContent = `${String(shown).padStart(3, '0')}%`;
    const active = Math.round(level * METER_CELLS);
    cells.forEach((cell, index) => cell.classList.toggle('on', index < active));
  }
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
