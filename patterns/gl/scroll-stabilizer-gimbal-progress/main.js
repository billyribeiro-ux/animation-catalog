/**
 * Handheld to gimbal. The camera rides one spline through a column corridor; a handheld
 * shake (slow body wander plus fast jitter in position and rotation) is layered on top with
 * an amplitude driven by scroll. As the stabiliser slider engages, the amplitude falls to
 * zero and the same path reads as a perfect motorised glide. The shake is ambient, so the
 * pattern declares maxSettleMs 0 and the scrub is kept short.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.25; // seconds the rig lags behind the scroll (kept short: the shake never settles)
const STAB_START = 0.04; // progress where the stabiliser begins to engage
const STAB_END = 0.85; // progress where it reaches full lock
const WANDER_AMP = 0.16; // slow body sway, world units
const JITTER_AMP = 0.05; // fast handheld jitter multiplier
const ROLL_AMP = 0.03; // rotational jitter scale, radians
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const stabEl = document.querySelector('[data-stab]');
const modeEl = document.querySelector('[data-mode]');
const fill = document.querySelector('[data-fill]');
const thumb = document.querySelector('[data-thumb]');
const bars = [...document.querySelectorAll('[data-meter] i')];
const captions = [...document.querySelectorAll('[data-caption]')];

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0e0f12');
scene.fog = new THREE.FogExp2('#0e0f12', 0.05);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.1, 80);

const hemi = new THREE.HemisphereLight(0x3a4048, 0x0c0d10, 0.7);
scene.add(hemi);
const key = new THREE.DirectionalLight(0xffe2c4, 1.1);
key.position.set(6, 8, 4);
scene.add(key);

const matte = (hex, rough = 0.85) => new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: 0.1, envMapIntensity: 0.35 });

// Corridor: floor, walkway strips, two rows of columns, side walls, ceiling, hanging lamps.
const floor = new THREE.Mesh(new THREE.BoxGeometry(30, 0.3, 60), matte(0x17181c));
floor.position.y = -0.15;
scene.add(floor);
[-1.6, 1.6].forEach((x) => {
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 26), new THREE.MeshStandardMaterial({ color: 0x11131a, emissive: 0x8a97a8, emissiveIntensity: 0.5 }));
  strip.position.set(x, 0.02, -2);
  scene.add(strip);
});
for (let side = -1; side <= 1; side += 2) {
  for (let i = 0; i < 7; i++) {
    const z = 11 - i * 3.4;
    const column = new THREE.Mesh(new THREE.BoxGeometry(0.9, 5.2, 0.9), matte(0x33373e, 0.8));
    column.position.set(side * 3.4, 2.6, z);
    scene.add(column);
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.4, 1.15), matte(0x2a2d33, 0.85));
    base.position.set(side * 3.4, 0.2, z);
    scene.add(base);
    const cap = base.clone();
    cap.position.y = 5.0;
    scene.add(cap);
  }
  const wall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6.5, 30), matte(0x141519));
  wall.position.set(side * 7.5, 3.2, -2);
  scene.add(wall);
}
const ceiling = new THREE.Mesh(new THREE.BoxGeometry(16, 0.4, 30), matte(0x101114));
ceiling.position.set(0, 5.6, -2);
scene.add(ceiling);
for (let i = 0; i < 6; i++) {
  const z = 9 - i * 4.2;
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.2, 6), matte(0x1a1c20));
  cord.position.set(0, 4.9, z);
  scene.add(cord);
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0x2a2118, emissive: 0xffd9a0, emissiveIntensity: 1.6 })
  );
  bulb.position.set(0, 4.25, z);
  scene.add(bulb);
}

// The hero the shot ends on: a chrome knot on a pedestal.
const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.0, 0.9, 24), matte(0x1d2025, 0.7));
pedestal.position.set(0, 0.45, -7.4);
scene.add(pedestal);
const hero = new THREE.Mesh(
  new THREE.TorusKnotGeometry(0.8, 0.26, 220, 32),
  new THREE.MeshStandardMaterial({ color: 0xd9dde6, metalness: 1, roughness: 0.12, envMapIntensity: 1 })
);
hero.position.set(0, 1.85, -7.4);
scene.add(hero);

// --- Camera path and handheld shake --------------------------------------------------------------
const PATH_STOPS = [
  [-2.4, 1.55, 12.5],
  [1.8, 1.7, 6.5],
  [-1.5, 1.6, 0.5],
  [0.4, 1.75, -4.6],
];
const path = new THREE.CatmullRomCurve3(PATH_STOPS.map((s) => new THREE.Vector3(...s)), false, 'centripetal');
const HERO_POS = new THREE.Vector3(0, 1.85, -7.4);

const shake = { x: 0, y: 0, roll: 0, pitch: 0, yaw: 0 };
const computeShake = (t) => {
  shake.x = Math.sin(t * 2.1) * 0.05 + Math.sin(t * 5.3 + 1.3) * 0.03 + Math.sin(t * 11.7 + 4.1) * 0.013;
  shake.y = Math.sin(t * 1.7 + 2.2) * 0.05 + Math.sin(t * 4.7) * 0.028 + Math.sin(t * 9.1 + 2.0) * 0.014;
  shake.roll = Math.sin(t * 1.3 + 0.5) * 0.02 + Math.sin(t * 3.7 + 2.1) * 0.012;
  shake.pitch = Math.sin(t * 2.3 + 1.1) * 0.018 + Math.sin(t * 6.1) * 0.01;
  shake.yaw = Math.sin(t * 1.9 + 3.3) * 0.02 + Math.sin(t * 5.9 + 0.7) * 0.01;
};

const camPos = new THREE.Vector3();
const look = new THREE.Vector3();

// --- Scroll rig ---------------------------------------------------------------------------------
gsap.set(captions[0], { autoAlpha: 1 });
gsap.set(captions.slice(1), { autoAlpha: 0 });

const state = { p: 0 };
const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const stab = THREE.MathUtils.smoothstep(self.progress, STAB_START, STAB_END);
      stabEl.textContent = String(Math.round(stab * 100)).padStart(3, '0');
      modeEl.textContent = stab < 0.05 ? 'HANDHELD' : stab < 0.95 ? 'STABILISING' : 'LOCKED';
      gsap.set(fill, { scaleY: stab });
      thumb.style.bottom = (stab * 100).toFixed(1) + '%';
    },
  },
});
timeline.to(state, { p: 1 }, 0);
timeline.to(captions[0], { autoAlpha: 0, yPercent: -10, duration: 0.08, ease: 'power2.in' }, 0.08);
timeline.fromTo(
  captions[1],
  { autoAlpha: 0, yPercent: 12 },
  { autoAlpha: 1, yPercent: 0, duration: 0.08, ease: 'power2.out', immediateRender: false },
  0.6
);

// --- Frame loop ---------------------------------------------------------------------------------
renderer.setAnimationLoop((timeMs) => {
  const elapsed = timeMs / 1000;
  const p = state.p;
  const stab = THREE.MathUtils.smoothstep(p, STAB_START, STAB_END);
  const amp = 1 - stab;

  computeShake(elapsed);
  path.getPointAt(p, camPos);
  const ahead = Math.min(1, p + 0.08);
  path.getPointAt(ahead, look);
  look.lerp(HERO_POS, THREE.MathUtils.smoothstep(p, 0.8, 0.97));

  const wanderX = (Math.sin(elapsed * 0.5) + Math.sin(elapsed * 0.23 + 2) * 0.6) * WANDER_AMP;
  const wanderY = Math.sin(elapsed * 0.37 + 1) * WANDER_AMP * 0.7;

  camera.position.set(camPos.x + (wanderX + shake.x) * amp, camPos.y + (wanderY + shake.y) * amp, camPos.z);
  camera.up.set(0, 1, 0);
  camera.lookAt(look);
  camera.rotateZ(shake.roll * amp * ROLL_AMP * 33);
  camera.rotateX(shake.pitch * amp * ROLL_AMP);
  camera.rotateY(shake.yaw * amp * ROLL_AMP);

  hero.rotation.y = elapsed * 0.3;

  const jitterNow = Math.abs(shake.x) + Math.abs(shake.y) + Math.abs(shake.roll) + Math.abs(shake.pitch) + Math.abs(shake.yaw);
  const values = [shake.x, shake.y, shake.roll, shake.pitch, shake.yaw, jitterNow / 3];
  bars.forEach((bar, i) => {
    const v = Math.min(0.95, Math.abs(values[i]) * amp * 14 + 0.08);
    bar.style.transform = 'scaleY(' + v.toFixed(3) + ')';
  });

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
