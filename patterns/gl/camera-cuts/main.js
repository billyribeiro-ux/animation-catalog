/**
 * Camera cuts: one gallery scene filmed by four fixed cameras. Scroll steps the edit through
 * wide, detail, profile and reverse shots with hard cuts — no blends — a small dolly inside
 * each shot, handheld wander on the look target, letterbox bars and a slate that snaps with
 * every cut. Uneven shot weights keep the cuts away from the captured scroll stops.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0;
const SHOT_WEIGHTS = [0.28, 0.26, 0.24, 0.22]; // relative span of each shot
const HANDHELD = 0.035; // metres of slow handheld wander on the look target
const SPIN = 0.12;      // radians per second the hero knot drifts
const SHOTS = [
  {
    label: 'WIDE',
    from: [-11, 3.4, 12.5],
    to: [-10, 3.2, 11.0],
    look: [0, 1.7, 0],
    fov: 40,
    line: 'The room holds one sculpture and lets the light do the talking.',
  },
  {
    label: 'DETAIL',
    from: [1.9, 1.8, 3.2],
    to: [1.6, 1.7, 2.4],
    look: [0, 2.2, 0],
    fov: 32,
    line: 'Close: the knot folds the whole gallery back onto itself in chrome.',
  },
  {
    label: 'PROFILE',
    from: [9.6, 2.5, -2.5],
    to: [8.6, 2.3, -1.9],
    look: [0, 1.9, 0],
    fov: 38,
    line: 'Profile: the plinths step away and the arch takes the depth.',
  },
  {
    label: 'REVERSE',
    from: [0.4, 1.6, -8.8],
    to: [0.3, 1.75, -7.4],
    look: [0, 2.1, 2.0],
    fov: 46,
    line: 'Reverse: the way in, seen from the far side of the arch.',
  },
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const shotLabel = document.querySelector('[data-shotlabel]');
const subtitle = document.querySelector('[data-subtitle]');
const dots = [...document.querySelectorAll('.dots span')];

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#d3ccc0');
scene.fog = new THREE.Fog('#d3ccc0', 16, 52);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(SHOTS[0].fov, window.innerWidth / window.innerHeight, 0.1, 120);

// The set: a light gallery floor, three plinths, a chrome knot, an orb and an arch portal.
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(70, 70),
  new THREE.MeshStandardMaterial({ color: '#b7b0a2', roughness: 0.94 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);
const concrete = new THREE.MeshStandardMaterial({ color: '#cfc8ba', roughness: 0.8 });
const plinthAt = (x, z, w = 1.2) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1.1, w), concrete);
  m.position.set(x, 0.55, z);
  scene.add(m);
};
plinthAt(0, 0, 1.7);
plinthAt(-3.2, -2.4);
plinthAt(3.0, -1.6);
const chrome = new THREE.MeshStandardMaterial({ color: '#e8e4dc', metalness: 1, roughness: 0.12 });
const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.85, 0.26, 220, 36), chrome);
knot.position.set(0, 2.24, 0);
scene.add(knot);
const orb = new THREE.Mesh(
  new THREE.SphereGeometry(0.42, 32, 24),
  new THREE.MeshStandardMaterial({ color: '#1c1a17', roughness: 0.35, metalness: 0.4 })
);
orb.position.set(2.9, 0.42, 1.6);
scene.add(orb);
[-1.7, 1.7].forEach((x) => {
  const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.6, 3.6, 0.6), concrete);
  pillar.position.set(x, 1.8, -6);
  scene.add(pillar);
});
const lintel = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.6, 0.6), concrete);
lintel.position.set(0, 3.9, -6);
scene.add(lintel);
const backWall = new THREE.Mesh(
  new THREE.BoxGeometry(26, 9, 0.6),
  new THREE.MeshStandardMaterial({ color: '#a9a294', roughness: 0.9 })
);
backWall.position.set(0, 4.5, -12.5);
scene.add(backWall);
const strip = new THREE.Mesh(
  new THREE.BoxGeometry(7, 0.12, 0.12),
  new THREE.MeshBasicMaterial({ color: '#ff5a1f' })
);
strip.position.set(0, 6.2, -12.1);
scene.add(strip);

scene.add(new THREE.HemisphereLight('#fff5e6', '#8f887a', 0.75));
const sun = new THREE.DirectionalLight('#ffe8c4', 1.4);
sun.position.set(6, 9, 4);
scene.add(sun);
const fillLight = new THREE.DirectionalLight('#dfe6f2', 0.5);
fillLight.position.set(-7, 4, -3);
scene.add(fillLight);

// Shot boundaries from the weights; the edit switches on them, instantly.
const cuts = [0];
for (let i = 0; i < SHOT_WEIGHTS.length - 1; i++) cuts.push(cuts[i] + SHOT_WEIGHTS[i]);
const shotAt = (p) => {
  let index = SHOTS.length - 1;
  while (index > 0 && p < cuts[index]) index--;
  return index;
};

let active = -1;
const applyShot = (index) => {
  active = index;
  const shot = SHOTS[index];
  shotLabel.textContent = `SHOT 0${index + 1} / 0${SHOTS.length} · ${shot.label}`;
  subtitle.textContent = shot.line;
  dots.forEach((dot, i) => dot.classList.toggle('on', i === index));
  camera.fov = shot.fov;
  camera.updateProjectionMatrix();
};

const state = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

const look = new THREE.Vector3();
renderer.setAnimationLoop((time) => {
  const p = state.progress;
  const index = shotAt(p);
  if (index !== active) applyShot(index);
  const shot = SHOTS[index];
  const localRaw = (p - cuts[index]) / SHOT_WEIGHTS[index];
  const local = localRaw * localRaw * (3 - 2 * localRaw);
  camera.position.set(
    shot.from[0] + (shot.to[0] - shot.from[0]) * local,
    shot.from[1] + (shot.to[1] - shot.from[1]) * local,
    shot.from[2] + (shot.to[2] - shot.from[2]) * local
  );
  look.set(
    shot.look[0] + Math.sin(time * 0.00042) * HANDHELD,
    shot.look[1] + Math.cos(time * 0.00031) * HANDHELD * 0.7,
    shot.look[2]
  );
  camera.lookAt(look);
  knot.rotation.y = time * 0.001 * SPIN;
  knot.rotation.x = Math.sin(time * 0.0001) * 0.25;
  renderer.render(scene, camera);
});

applyShot(0);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
