/**
 * Newton's cradle. The exchange is choreographed analytically, not simulated: a four-phase
 * cycle swings the left ball in, hands the momentum to the right ball, and carries it back —
 * a pure function of the clock, so it loops forever without drift. Chrome balls on a walnut
 * A-frame under a studio key light, with a small flash at each impact and a phase dial.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const BALLS = 5;
const BALL_RADIUS = 0.42;
const SPACING = BALL_RADIUS * 2 + 0.004; // balls just touch
const STRING_LENGTH = 3.1;
const PIVOT_Y = 4.15;
const AMPLITUDE = (52 * Math.PI) / 180; // release angle
const HALF_PERIOD = 0.72;               // one quarter of the pendulum's period
const FLASH = 60;                       // peak intensity of the impact flash
// -----------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const phaseLabel = document.querySelector('[data-phase]');
const cycleFill = document.querySelector('[data-cycle]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#101216');
scene.fog = new THREE.Fog('#101216', 16, 55);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 120);

// Glossy dark floor.
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(24, 48).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: '#12141a', roughness: 0.3, metalness: 0.6, envMapIntensity: 0.55 })
);
scene.add(floor);

const wood = new THREE.MeshStandardMaterial({ color: '#4d3626', roughness: 0.6, metalness: 0.05 });
const brass = new THREE.MeshStandardMaterial({ color: '#b08d57', roughness: 0.3, metalness: 0.9 });
const cord = new THREE.MeshStandardMaterial({ color: '#2a2620', roughness: 0.7 });

// Thin cylinder between two points.
function strut(p1, p2, radius, material) {
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const len = dir.length();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 6), material);
  mesh.position.copy(p1).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}

// Frame: beam, two A-legs per side, base rails, brass pivot pins.
const beam = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.3, 0.52), wood);
beam.position.set(0, PIVOT_Y, 0);
scene.add(beam);
[-3.2, 3.2].forEach((sx) => {
  scene.add(strut(new THREE.Vector3(sx - 1.15, 0.16, 0), new THREE.Vector3(sx, PIVOT_Y - 0.12, 0), 0.1, wood));
  scene.add(strut(new THREE.Vector3(sx + 1.15, 0.16, 0), new THREE.Vector3(sx, PIVOT_Y - 0.12, 0), 0.1, wood));
});
[-0.29, 0.29].forEach((z) => {
  const rail = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.16, 0.5), wood);
  rail.position.set(0, 0.08, z);
  scene.add(rail);
});

const chrome = new THREE.MeshStandardMaterial({ color: 0xd8dce4, metalness: 1, roughness: 0.08, envMapIntensity: 1.2 });
const ballGeo = new THREE.SphereGeometry(BALL_RADIUS, 32, 24);
const pivots = [];
for (let i = 0; i < BALLS; i++) {
  const pivot = new THREE.Group();
  pivot.position.set((i - (BALLS - 1) / 2) * SPACING, PIVOT_Y, 0);
  const ball = new THREE.Mesh(ballGeo, chrome);
  ball.position.set(0, -STRING_LENGTH, 0);
  pivot.add(ball);
  const top = new THREE.Vector3(0, -STRING_LENGTH + BALL_RADIUS * 0.55, 0);
  pivot.add(strut(new THREE.Vector3(0, -0.14, 0.34), top, 0.013, cord));
  pivot.add(strut(new THREE.Vector3(0, -0.14, -0.34), top, 0.013, cord));
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.2, 10), brass);
  pin.position.set(0, 0.16, 0);
  pivot.add(pin);
  scene.add(pivot);
  pivots.push(pivot);
}

scene.add(new THREE.HemisphereLight('#3a3f4a', '#0c0e12', 0.5));
const keyLight = new THREE.DirectionalLight('#fff1de', 1.4);
keyLight.position.set(4, 7, 6);
scene.add(keyLight);
const rimLight = new THREE.PointLight('#7ea0ff', 30, 22, 2);
rimLight.position.set(-6, 3.5, -4);
scene.add(rimLight);

const flash = new THREE.PointLight('#ffe6c4', 0, 7, 2);
flash.position.set(0, PIVOT_Y - STRING_LENGTH, 0.8);
scene.add(flash);

// The choreography: phase A lifts ball 0 in, B swings ball 5 out and back, C carries it home.
const CYCLE = HALF_PERIOD * 4;
function angles(tc) {
  const list = new Array(BALLS).fill(0);
  if (tc < HALF_PERIOD) {
    list[0] = -AMPLITUDE * Math.cos((tc / HALF_PERIOD) * (Math.PI / 2));
  } else if (tc < HALF_PERIOD * 3) {
    list[BALLS - 1] = AMPLITUDE * Math.sin(((tc - HALF_PERIOD) / (HALF_PERIOD * 2)) * Math.PI);
  } else {
    list[0] = -AMPLITUDE * Math.sin(((tc - HALF_PERIOD * 3) / HALF_PERIOD) * (Math.PI / 2));
  }
  return list;
}

let lastLabel = '';
renderer.setAnimationLoop((timeMs) => {
  const t = timeMs / 1000;
  const tc = t % CYCLE;
  const list = angles(tc);
  pivots.forEach((pivot, i) => {
    pivot.rotation.z = list[i];
  });

  // Impact flashes at the two contact moments of the cycle.
  const d1 = (tc - HALF_PERIOD) / 0.08;
  const d2 = (tc - HALF_PERIOD * 3) / 0.08;
  const g1 = Math.exp(-(d1 * d1));
  const g2 = Math.exp(-(d2 * d2));
  flash.intensity = FLASH * (g1 + g2);
  flash.position.x = g1 >= g2 ? -1.5 * SPACING : 1.5 * SPACING;

  camera.position.set(2.4 * Math.sin(t * 0.06), 2.35 + 0.15 * Math.sin(t * 0.11), 7.6);
  camera.lookAt(0, 2.0, 0);

  const share = tc / CYCLE;
  if (Math.abs(share - lastLabel) > 0.01) {
    lastLabel = share;
    cycleFill.style.transform = `scaleX(${share.toFixed(3)})`;
    phaseLabel.textContent = tc < HALF_PERIOD ? 'release' : tc < HALF_PERIOD * 3 ? 'exchange' : 'return';
  }
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
