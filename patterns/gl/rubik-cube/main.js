/**
 * Scroll-scrubbed Rubik's cube.
 *
 * The scripted sequence of quarter turns is simulated once at build time: before each move
 * the 27 cubie transforms are snapshotted. The render loop is a pure function of scroll
 * progress — the active slice twists its layer away from the recorded state — so the cube
 * settles the instant the scroll stops.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the turns lag behind the scroll
const SPACING = 1.06; // gap between cubie centres, which sets the visible seams
const CUBIE = 0.98; // cubie edge length
const TURN_SHARE = 0.8; // portion of each scroll slice spent turning; the rest holds the pose
const MOVES = [
  // axis, layer (-1 | 0 | 1), direction, notation
  ['x', 1, 1, 'R'],
  ['y', 1, 1, 'U'],
  ['x', 1, -1, "R'"],
  ['y', 1, -1, "U'"],
  ['z', 1, 1, 'F'],
  ['y', 0, -1, "M'"],
  ['x', 1, 1, 'R'],
  ['z', -1, -1, "B'"],
  ['y', -1, 1, 'D'],
  ['x', 1, -1, "R'"],
];
const RADIUS = 7.9; // camera distance from the cube centre
const ORBIT = [0.62, 1.16]; // camera angle at scroll 0 and 1, radians
const HEIGHT = [3.0, 1.9]; // camera height at scroll 0 and 1
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const movesEl = document.querySelector('[data-moves]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0e0e12');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 60);
scene.add(new THREE.DirectionalLight('#ffffff', 1.0).translateX(6).translateY(9).translateZ(4));

// Sticker colours baked into vertex colours: faces facing outward get their classic colour,
// rounded bevels fall back to dark plastic.
const FACES = [
  { axis: 'x', sign: 1, color: '#c62641' },
  { axis: 'x', sign: -1, color: '#e07a1f' },
  { axis: 'y', sign: 1, color: '#f2efe6' },
  { axis: 'y', sign: -1, color: '#ffd23f' },
  { axis: 'z', sign: 1, color: '#1fa055' },
  { axis: 'z', sign: -1, color: '#2a5cd8' },
];
const DARK = new THREE.Color('#141419');

function paint(geometry, init) {
  const nor = geometry.attributes.normal;
  const colors = new Float32Array(nor.count * 3);
  const faceColor = new THREE.Color();
  for (let i = 0; i < nor.count; i++) {
    const nx = nor.getX(i);
    const ny = nor.getY(i);
    const nz = nor.getZ(i);
    const ax = Math.abs(nx);
    const ay = Math.abs(ny);
    const az = Math.abs(nz);
    const best = ax >= ay && ax >= az ? 'x' : ay >= az ? 'y' : 'z';
    const nv = best === 'x' ? nx : best === 'y' ? ny : nz;
    const av = best === 'x' ? ax : best === 'y' ? ay : az;
    const initV = init[best];
    const exterior = nv > 0 ? initV === 1 : initV === -1;
    let w = 0;
    faceColor.copy(DARK);
    if (exterior) {
      w = Math.min(1, Math.max(0, (av - 0.55) / 0.4));
      const face = FACES.find((f) => f.axis === best && f.sign === Math.sign(nv));
      faceColor.set(face.color);
    }
    colors[i * 3] = DARK.r + (faceColor.r - DARK.r) * w;
    colors[i * 3 + 1] = DARK.g + (faceColor.g - DARK.g) * w;
    colors[i * 3 + 2] = DARK.b + (faceColor.b - DARK.b) * w;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.08 });
const cubeGroup = new THREE.Group();
scene.add(cubeGroup);
const cubies = [];
for (let x = -1; x <= 1; x++) {
  for (let y = -1; y <= 1; y++) {
    for (let z = -1; z <= 1; z++) {
      const geometry = new RoundedBoxGeometry(CUBIE, CUBIE, CUBIE, 3, 0.1);
      paint(geometry, { x, y, z });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x * SPACING, y * SPACING, z * SPACING);
      cubeGroup.add(mesh);
      cubies.push({ mesh, logical: new THREE.Vector3(x, y, z) });
    }
  }
}

// Simulate the whole sequence, snapshotting the 27 transforms before each move.
const M = MOVES.length;
const AXIS = {
  x: new THREE.Vector3(1, 0, 0),
  y: new THREE.Vector3(0, 1, 0),
  z: new THREE.Vector3(0, 0, 1),
};
const snap = () => cubies.map((c) => ({ p: c.mesh.position.clone(), q: c.mesh.quaternion.clone() }));
const states = [snap()];
const masks = [];
const qMove = new THREE.Quaternion();
MOVES.forEach(([axis, layer, dir]) => {
  qMove.setFromAxisAngle(AXIS[axis], (dir * Math.PI) / 2);
  const mask = new Uint8Array(cubies.length);
  cubies.forEach((c, i) => {
    if (Math.round(c.logical[axis]) !== layer) return;
    mask[i] = 1;
    c.logical.applyQuaternion(qMove);
    c.logical.set(Math.round(c.logical.x), Math.round(c.logical.y), Math.round(c.logical.z));
    c.mesh.position.applyQuaternion(qMove);
    c.mesh.quaternion.premultiply(qMove);
  });
  masks.push(mask);
  states.push(snap());
});

// Notation strip: one chip per move, the active one lit.
const chips = MOVES.map((move) => {
  const chip = document.createElement('span');
  chip.className = 'chip';
  chip.textContent = move[3];
  movesEl.appendChild(chip);
  return chip;
});
const countEl = document.createElement('span');
countEl.className = 'count';
movesEl.appendChild(countEl);

const move = { progress: 0 };
let activeChip = -1;
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const idx = Math.min(M - 1, Math.floor(self.progress * M));
      if (idx !== activeChip) {
        chips.forEach((chip, i) => chip.classList.toggle('is-active', i === idx));
        activeChip = idx;
      }
      countEl.textContent = String(idx + 1).padStart(2, '0') + '/' + String(M).padStart(2, '0');
    },
  },
});
timeline.to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

const pos = new THREE.Vector3();
const quat = new THREE.Quaternion();
const qTurn = new THREE.Quaternion();

renderer.setAnimationLoop(() => {
  const p = move.progress;
  const raw = Math.min(0.99999, Math.max(0, p)) * M;
  const k = Math.min(M - 1, Math.floor(raw));
  const local = raw - k;
  const a = Math.min(1, local / TURN_SHARE);
  const eased = a * a * (3 - 2 * a);
  const [axis, , dir] = MOVES[k];
  qTurn.setFromAxisAngle(AXIS[axis], ((dir * Math.PI) / 2) * eased);
  cubies.forEach((c, i) => {
    const base = states[k][i];
    if (masks[k][i]) {
      pos.copy(base.p).applyQuaternion(qTurn);
      quat.copy(base.q).premultiply(qTurn);
    } else {
      pos.copy(base.p);
      quat.copy(base.q);
    }
    c.mesh.position.copy(pos);
    c.mesh.quaternion.copy(quat);
  });
  cubeGroup.rotation.y = Math.sin(p * Math.PI) * 0.14;

  const ang = ORBIT[0] + p * (ORBIT[1] - ORBIT[0]);
  camera.position.set(Math.sin(ang) * RADIUS, HEIGHT[0] + p * (HEIGHT[1] - HEIGHT[0]), Math.cos(ang) * RADIUS);
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
