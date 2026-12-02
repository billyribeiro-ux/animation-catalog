/**
 * Confetti falling in 3D. A pool of instanced paper pieces is reused forever: clicking fires
 * two cannons that empty over a fraction of a second, pieces fly ballistic arcs with drag
 * and a per-piece flutter, flip fast enough to shimmer in the key light, land flat on the
 * stage floor and fade out. A slow ambient drizzle keeps the air alive between clicks.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const POOL = 1500; // total pieces, reused forever
const DRIFT_COUNT = 80; // pieces always falling as ambient drizzle
const BURST_COUNT = 560; // pieces per cannon per click
const BURST_TIME = 0.42; // seconds for one cannon to empty
const BURST_SPEED_MIN = 7.5; // muzzle speed, units per second
const BURST_SPEED_MAX = 11.5;
const BURST_SPREAD = 0.3; // radians of aim scatter around each cannon's aim line
const GRAVITY = -7.2; // units per second squared
const DRAG = 0.9; // fraction of velocity shed per second
const SPIN_MIN = 5; // flip rate range, radians per second — the shimmer
const SPIN_MAX = 13;
const GROUND_HOLD = 5; // seconds a landed piece lingers before fading away
const PALETTE = ['#ff5470', '#ffd166', '#06d6a0', '#4cc9f0', '#b388eb', '#ff8fab', '#f4f1ea'];
// ---------------------------------------------------------------------------------------------

let seed = 33;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const stage = document.querySelector('.stage');
const countEl = document.querySelector('[data-count]');
const button = document.querySelector('[data-fire]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#150b13');
scene.fog = new THREE.Fog('#150b13', 18, 42);

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 90);
camera.position.set(0, 3.4, 13);
camera.lookAt(0, 2.8, 0);

scene.add(new THREE.AmbientLight('#8a7590', 0.55));
const key = new THREE.DirectionalLight('#fff0f3', 1.15);
key.position.set(4, 9, 6);
scene.add(key);

// Stage floor and a darker backdrop so the falling pieces read against something.
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(70, 40),
  new THREE.MeshLambertMaterial({ color: '#1c1219' })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);
const backdrop = new THREE.Mesh(
  new THREE.PlaneGeometry(90, 40),
  new THREE.MeshBasicMaterial({ color: '#0d070c', fog: false })
);
backdrop.position.set(0, 12, -16);
scene.add(backdrop);

// The pool: one instanced quad per piece.
const pieceMaterial = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
const pieces = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.16, 0.22), pieceMaterial, POOL);
pieces.frustumCulled = false;
scene.add(pieces);

const AIR = 1;
const DRIFT = 2;
const GROUND = 3;
const mode = new Uint8Array(POOL);
const px = new Float32Array(POOL);
const py = new Float32Array(POOL);
const pz = new Float32Array(POOL);
const vx = new Float32Array(POOL);
const vy = new Float32Array(POOL);
const vz = new Float32Array(POOL);
const rx = new Float32Array(POOL);
const ry = new Float32Array(POOL);
const rz = new Float32Array(POOL);
const spinX = new Float32Array(POOL);
const spinY = new Float32Array(POOL);
const spinZ = new Float32Array(POOL);
const flutterPhase = new Float32Array(POOL);
const flutterFreq = new Float32Array(POOL);
const flutterAmp = new Float32Array(POOL);
const scaleBase = new Float32Array(POOL);
const timers = new Float32Array(POOL);

const tint = new THREE.Color();
const dummy = new THREE.Object3D();
for (let i = 0; i < POOL; i++) {
  scaleBase[i] = 0.75 + random() * 0.6;
  flutterPhase[i] = random() * Math.PI * 2;
  flutterFreq[i] = 2 + random() * 3.5;
  flutterAmp[i] = 1.5 + random() * 3;
  tint.set(PALETTE[Math.floor(random() * PALETTE.length)]);
  pieces.setColorAt(i, tint);
  dummy.position.set(0, -20, 0);
  dummy.scale.setScalar(0.0001);
  dummy.updateMatrix();
  pieces.setMatrixAt(i, dummy.matrix);
}
// Ambient drizzle: a quiet subset always falling so the page is never still.
for (let i = 0; i < DRIFT_COUNT; i++) {
  mode[i] = DRIFT;
  px[i] = (random() - 0.5) * 22;
  py[i] = random() * 13;
  pz[i] = -6 + random() * 10;
  vy[i] = -(0.3 + random() * 0.4);
  rx[i] = random() * Math.PI * 2;
  ry[i] = random() * Math.PI * 2;
  rz[i] = random() * Math.PI * 2;
  spinX[i] = (random() - 0.5) * 2.5;
  spinY[i] = (random() - 0.5) * 2.0;
  spinZ[i] = (random() - 0.5) * 1.5;
}

const CANNONS = [
  { x: -8.4, y: 0.6, z: 3, aimX: 0.4, aimY: 0.92, pending: 0 },
  { x: 8.4, y: 0.6, z: 3, aimX: -0.4, aimY: 0.92, pending: 0 },
];
const RATE = BURST_COUNT / BURST_TIME;

let cursor = 0;
const nextIdle = () => {
  for (let n = 0; n < POOL; n++) {
    const i = (cursor + n) % POOL;
    if (mode[i] === 0) {
      cursor = (i + 1) % POOL;
      return i;
    }
  }
  cursor = (cursor + 1) % POOL;
  return (cursor + POOL - 1) % POOL;
};

const fireFrom = (cannon) => {
  const i = nextIdle();
  const speed = BURST_SPEED_MIN + random() * (BURST_SPEED_MAX - BURST_SPEED_MIN);
  const a = (random() - 0.5) * 2 * BURST_SPREAD;
  const dirX = cannon.aimX * Math.cos(a) - cannon.aimY * Math.sin(a);
  const dirY = cannon.aimX * Math.sin(a) + cannon.aimY * Math.cos(a);
  mode[i] = AIR;
  px[i] = cannon.x + (random() - 0.5) * 0.7;
  py[i] = cannon.y + (random() - 0.5) * 0.4;
  pz[i] = cannon.z + (random() - 0.5) * 0.7;
  vx[i] = dirX * speed + (random() - 0.5) * 1.4;
  vy[i] = dirY * speed;
  vz[i] = (random() - 0.5) * 2.4;
  rx[i] = random() * Math.PI * 2;
  ry[i] = random() * Math.PI * 2;
  rz[i] = random() * Math.PI * 2;
  spinX[i] = (random() - 0.5) * 4;
  spinY[i] = (SPIN_MIN + random() * (SPIN_MAX - SPIN_MIN)) * (random() > 0.5 ? 1 : -1);
  spinZ[i] = (random() - 0.5) * 3;
};

const fire = () => {
  for (const cannon of CANNONS) cannon.pending = BURST_COUNT;
};
button.addEventListener('click', fire);
setTimeout(fire, 700);

const update = (t, dt) => {
  let airborne = 0;
  const dragF = Math.exp(-DRAG * dt);
  for (const cannon of CANNONS) {
    if (cannon.pending > 0) {
      const n = Math.min(cannon.pending, Math.max(1, Math.ceil(RATE * dt)));
      for (let k = 0; k < n; k++) fireFrom(cannon);
      cannon.pending -= n;
    }
  }
  for (let i = 0; i < POOL; i++) {
    const m = mode[i];
    if (m === 0) continue;
    if (m === AIR || m === DRIFT) {
      airborne++;
      const drift = m === DRIFT;
      vy[i] += GRAVITY * (drift ? 0.15 : 1) * dt;
      vx[i] += Math.sin(t * flutterFreq[i] + flutterPhase[i]) * flutterAmp[i] * (drift ? 0.3 : 1) * dt;
      vz[i] += Math.cos(t * flutterFreq[i] * 0.7 + flutterPhase[i] * 1.3) * flutterAmp[i] * 0.4 * dt;
      vx[i] *= drift ? 1 : dragF;
      vy[i] *= drift ? 1 : dragF;
      vz[i] *= drift ? 1 : dragF;
      px[i] += vx[i] * dt;
      py[i] += vy[i] * dt;
      pz[i] += vz[i] * dt;
      rx[i] += spinX[i] * dt;
      ry[i] += spinY[i] * dt;
      rz[i] += spinZ[i] * dt;
      if (py[i] <= 0.03 && vy[i] < 0) {
        py[i] = 0.03;
        mode[i] = GROUND;
        timers[i] = GROUND_HOLD * (drift ? 0.45 : 1);
        rx[i] = -Math.PI / 2 + (random() - 0.5) * 0.35;
        ry[i] = random() * Math.PI * 2;
        rz[i] = (random() - 0.5) * 0.3;
        vx[i] = 0;
        vy[i] = 0;
        vz[i] = 0;
      }
    } else {
      timers[i] -= dt;
      if (timers[i] <= 0) mode[i] = 0;
    }
    const fade = mode[i] === GROUND ? Math.max(0, Math.min(1, timers[i])) : 1;
    dummy.position.set(px[i], py[i], pz[i]);
    dummy.rotation.set(rx[i], ry[i], rz[i]);
    dummy.scale.setScalar(Math.max(0.0001, scaleBase[i] * fade));
    dummy.updateMatrix();
    pieces.setMatrixAt(i, dummy.matrix);
  }
  pieces.instanceMatrix.needsUpdate = true;
  countEl.textContent = String(airborne);
};

let lastMs = 0;
renderer.setAnimationLoop((timeMs) => {
  const dt = Math.min(0.05, Math.max(0.001, (timeMs - lastMs) / 1000));
  lastMs = timeMs;
  update(timeMs / 1000, dt);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
