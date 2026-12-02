/**
 * Scroll-stacked tower of blocks.
 *
 * One scrubbed timeline drives a single progress value; every block's fall, landing squash
 * and the camera rise are pure functions of that progress, so the page settles the instant
 * the scroll stops.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1;        // seconds the stacking lags behind the scroll
const COUNT = 16;         // blocks in the finished tower
const BLOCK = { w: 1.7, h: 0.62, d: 1.05 };
const DROP_SHARE = 0.055; // share of the whole scroll in which one block falls and lands
const DROP_HEIGHT = 6.2;  // world units above its seat where a block appears
const ORBIT = 0.85;       // camera angle around the tower at scroll 0, radians
const ORBIT_DRIFT = 0.3;  // radians the camera swings across the whole build
const RADIUS = 11.5;      // camera distance from the tower axis
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const countEl = document.querySelector('[data-count]');
const phaseEl = document.querySelector('[data-phase]');
const fillEl = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#f2ece1');

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 120);

scene.add(new THREE.HemisphereLight('#fff6e6', '#cdbfa6', 0.95));
const sun = new THREE.DirectionalLight('#ffeed6', 1.7);
sun.position.set(6, 13, 7);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -8;
sun.shadow.camera.right = 8;
sun.shadow.camera.top = 16;
sun.shadow.camera.bottom = -4;
sun.shadow.camera.near = 2;
sun.shadow.camera.far = 40;
sun.shadow.bias = -0.0004;
scene.add(sun);

// A shadow-only floor on the plain background: no horizon seam, just a soft pool of shadow.
const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.ShadowMaterial({ opacity: 0.16 }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

const chalk = new THREE.MeshBasicMaterial({ color: '#c8bca9' });
const ring = new THREE.Mesh(new THREE.RingGeometry(1.28, 1.36, 64), chalk);
ring.rotation.x = -Math.PI / 2;
ring.position.y = 0.01;
scene.add(ring);

const PALETTE = ['#c9975f', '#b57f47', '#d8a76e', '#a86e3c'];
let seed = 11;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const blockGeo = new THREE.BoxGeometry(BLOCK.w, BLOCK.h, BLOCK.d);
blockGeo.translate(0, BLOCK.h / 2, 0); // origin at the base so the landing squash presses down
const blocks = [];
for (let i = 0; i < COUNT; i++) {
  const mesh = new THREE.Mesh(
    blockGeo,
    new THREE.MeshStandardMaterial({ color: PALETTE[i % PALETTE.length], roughness: 0.85, metalness: 0.02 })
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.rotation.y = (i % 2 === 1 ? Math.PI / 2 : 0) + (random() - 0.5) * 0.14;
  mesh.position.x = (random() - 0.5) * 0.12;
  mesh.position.z = (random() - 0.5) * 0.12;
  mesh.visible = false;
  mesh.userData.seatY = i * BLOCK.h;
  scene.add(mesh);
  blocks.push(mesh);
}
const TOWER_TOP = COUNT * BLOCK.h;
const STEP = (1 - DROP_SHARE) / (COUNT - 1);

const move = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      gsap.set(fillEl, { scaleX: self.progress });
    },
  },
});
timeline.to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const target = new THREE.Vector3();
let lastCount = -1;
let lastPhase = '';

renderer.setAnimationLoop(() => {
  const p = move.progress;
  const head = p * (COUNT - 1 + DROP_SHARE);
  let landed = 0;
  for (let i = 0; i < COUNT; i++) {
    const mesh = blocks[i];
    const local = clamp01((head - i * STEP) / DROP_SHARE);
    mesh.visible = local > 0.001;
    if (!mesh.visible) continue;
    if (local >= 0.7) landed = i + 1;
    const fallT = clamp01(local / 0.7);
    const lift = (1 - fallT * fallT) * DROP_HEIGHT; // accelerating fall
    mesh.position.y = mesh.userData.seatY + lift;
    const squash = local > 0.7 ? Math.sin(((local - 0.7) / 0.3) * Math.PI) * 0.13 : 0;
    const sy = fallT < 1 ? 1 + (1 - fallT) * 0.05 : 1 - squash;
    mesh.scale.set(1 + squash * 0.5, sy, 1 + squash * 0.5);
  }

  if (landed !== lastCount) {
    countEl.textContent = String(landed).padStart(2, '0');
    lastCount = landed;
  }
  const phase = p <= 0.001 ? 'Foundation' : landed >= COUNT ? 'Crowning' : 'Placing ' + String(landed + 1).padStart(2, '0');
  if (phase !== lastPhase) {
    phaseEl.textContent = phase;
    lastPhase = phase;
  }

  const angle = ORBIT - p * ORBIT_DRIFT;
  camera.position.set(Math.sin(angle) * RADIUS, 2.6 + p * 4.6, Math.cos(angle) * RADIUS);
  target.set(0, 0.7 + p * TOWER_TOP * 0.42, 0);
  camera.lookAt(target);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
