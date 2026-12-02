/**
 * FPV drone camera. The camera rides a Catmull-Rom spline through a night canyon and banks
 * into every turn: the change in travel heading across a small slice of progress is the turn
 * rate, scaled by a gain and clamped, then applied as a roll around the view axis right after
 * lookAt. The horizon tilts exactly as much as the turn demands, like real drone footage.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the drone lags behind the scroll
const PATH_STOPS = [
  [0, 8, 27],
  [3.5, 4.6, 13],
  [-6, 3.1, -1],
  [-1.5, 3.6, -14],
  [6.5, 6.5, -27],
  [0, 11.5, -42],
];
const SLICE = 0.024; // how far ahead along the path curvature is measured
const BANK_GAIN = 5.5; // roll radians per radian of heading change
const MAX_BANK = 0.62; // roll limit in radians (about 35 degrees)
const BASE_FOV = 58; // field of view when level; widens with bank for speed feel
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#05070d');
scene.fog = new THREE.FogExp2('#05070d', 0.03);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(BASE_FOV, window.innerWidth / window.innerHeight, 0.1, 160);

const path = new THREE.CatmullRomCurve3(PATH_STOPS.map((stop) => new THREE.Vector3(...stop)), false, 'centripetal');

// Ground and grid.
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(340, 340),
  new THREE.MeshStandardMaterial({ color: 0x0a0f18, roughness: 0.95, metalness: 0 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);
const grid = new THREE.GridHelper(280, 70, 0x24425e, 0x14243a);
grid.position.y = 0.03;
grid.material.transparent = true;
grid.material.opacity = 0.5;
scene.add(grid);

// Seeded random so the canyon is the same on every load.
let seed = 11;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const dummy = new THREE.Object3D();
const tmpA = new THREE.Vector3();

// Pylons: walls of dark towers flanking the race line. They cover the whole valley so the
// final wide shot still has a world ahead of it instead of looking past the end of the set.
const pylons = new THREE.InstancedMesh(
  new THREE.BoxGeometry(0.7, 1, 0.7),
  new THREE.MeshStandardMaterial({ color: 0x151b28, roughness: 0.7, metalness: 0.15 }),
  150
);
for (let i = 0; i < 150; i++) {
  const side = random() < 0.5 ? -1 : 1;
  const height = 2 + random() * 18;
  dummy.position.set(side * (9 + random() * 27), height / 2, 28 - random() * 105);
  dummy.scale.set(0.8 + random() * 0.8, height, 0.8 + random() * 0.8);
  dummy.rotation.y = random() * Math.PI;
  dummy.updateMatrix();
  pylons.setMatrixAt(i, dummy.matrix);
}
scene.add(pylons);

// Beacon lamps scattered across the valley floor.
const lamps = new THREE.InstancedMesh(
  new THREE.SphereGeometry(0.2, 10, 10),
  new THREE.MeshBasicMaterial({ color: 0x9fd9ff }),
  70
);
for (let i = 0; i < 70; i++) {
  const side = random() < 0.5 ? -1 : 1;
  dummy.position.set(side * (8 + random() * 24), 1.5 + random() * 13, 24 - random() * 95);
  dummy.scale.setScalar(0.7 + random() * 0.9);
  dummy.updateMatrix();
  lamps.setMatrixAt(i, dummy.matrix);
}
scene.add(lamps);

// Gates to thread, oriented along the path.
const gateMat = new THREE.MeshStandardMaterial({ color: 0x2a1608, emissive: 0xff9d45, emissiveIntensity: 2.1, roughness: 0.4 });
const gateGeo = new THREE.TorusGeometry(3.4, 0.14, 12, 44);
[0.16, 0.34, 0.52, 0.7, 0.86].forEach((f) => {
  const gate = new THREE.Mesh(gateGeo, gateMat);
  path.getPointAt(f, gate.position);
  gate.lookAt(path.getPointAt(Math.min(1, f + 0.03), tmpA));
  scene.add(gate);
});

scene.add(new THREE.DirectionalLight(0xbdd2ff, 1.4).translateX(12).translateY(24).translateZ(6));
const midGate = new THREE.Vector3();
path.getPointAt(0.52, midGate);
const flare = new THREE.PointLight(0xff9d45, 90, 46, 2);
flare.position.copy(midGate);
scene.add(flare);
const cool = new THREE.PointLight(0x6ee7ff, 55, 42, 2);
cool.position.set(-14, 6, -20);
scene.add(cool);

// Scroll drives one plain progress value; the timeline spans 0..1 by construction.
const state = { progress: 0 };
const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(state, { progress: 1, duration: 1 }, 0);

// Captions hold while the drone dwells on a stop and crossfade while it travels.
captions.forEach((caption, index) => {
  const stop = index / (captions.length - 1);
  const first = index === 0;
  const last = index === captions.length - 1;
  if (first) {
    // Standalone set, not a timeline tween: a tween positioned at 0 still renders its
    // start state when the scrub sits exactly at 0, which left the opening caption
    // hidden in the first frame. The caption's own leave tween reverses back to this.
    gsap.set(caption, { autoAlpha: 1, y: 0 });
  } else {
    timeline.fromTo(
      caption,
      { autoAlpha: 0, y: 26 },
      { autoAlpha: 1, y: 0, duration: 0.1, ease: 'power2.out' },
      stop - 0.12
    );
  }
  if (!last) timeline.to(caption, { autoAlpha: 0, y: -16, duration: 0.06, ease: 'power2.in' }, stop + 0.16);
});

// Dwell easing: linger on each stop instead of sweeping straight through.
const dwell = (progress) => {
  const scaled = progress * (captions.length - 1);
  const segment = Math.min(captions.length - 2, Math.floor(scaled));
  const local = scaled - segment;
  return (segment + local * local * (3 - 2 * local)) / (captions.length - 1);
};

const cameraPos = new THREE.Vector3();
const tanNow = new THREE.Vector3();
const tanNext = new THREE.Vector3();
const ahead = new THREE.Vector3();

renderer.setAnimationLoop(() => {
  const p = dwell(state.progress);
  path.getPointAt(p, cameraPos);
  path.getTangentAt(p, tanNow);
  path.getTangentAt(Math.min(1, p + SLICE), tanNext);
  const h1 = Math.atan2(tanNow.x, tanNow.z);
  const h2 = Math.atan2(tanNext.x, tanNext.z);
  const turn = Math.atan2(Math.sin(h2 - h1), Math.cos(h2 - h1));
  const bank = THREE.MathUtils.clamp(turn * BANK_GAIN, -MAX_BANK, MAX_BANK);

  camera.position.copy(cameraPos);
  ahead.copy(cameraPos).addScaledVector(tanNow, 9);
  ahead.y -= 2.2;
  camera.lookAt(ahead);
  camera.rotateZ(bank);
  camera.fov = BASE_FOV + Math.abs(bank) * 22;
  camera.updateProjectionMatrix();

  const degrees = (Math.abs(bank) * 180) / Math.PI;
  readout.textContent = `BANK ${bank >= 0 ? '+' : '-'}${degrees.toFixed(1).padStart(4, '0')}°`;

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
