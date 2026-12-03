/**
 * Docking camera. Scroll scrubs the camera down the docking axis from 90 units to 9, closing
 * on a station whose habitation ring rotates continuously and whose port beacons blink on
 * their own clocks (ambient motion, so the gate is told the frame never settles). A green
 * HUD — brackets, a reticle that closes with range, range/closing readouts and a RANGE →
 * FINAL → CONTACT mode switch — is driven from the same scrubbed timeline. A fixed field of
 * sparse debris passes the camera as it travels; periodic RCS puffs come from a small
 * CPU-managed particle pool.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the approach lags behind the scroll
const RANGE_START = 90; // camera distance to the port at scroll 0
const RANGE_END = 9; // camera distance to the port at scroll 1
const PORT_Z = 6.2; // docking port sits on this end of the hub
const METER_SCALE = 3.4; // scene units to displayed metres
const RING_SPIN = 0.14; // rad/s habitation ring rotation
const BEACON_RATE = 2.6; // beacon blink period, seconds
const PUFF_PERIOD = 2.6; // seconds between RCS puffs
const PUFF_COUNT = 60; // particles per puff
const PUFF_POOL = PUFF_COUNT * 8;
const DEBRIS_COUNT = 2200;
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const stage = document.querySelector('.stage');
const reticle = document.querySelector('[data-reticle]');
const modeEl = document.querySelector('[data-mode]');
const distEl = document.querySelector('[data-dist]');
const rateEl = document.querySelector('[data-rate]');
const alignEl = document.querySelector('[data-align]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#04070b');

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.3, 900);

const keyLight = new THREE.DirectionalLight(0xfff2dd, 2.1);
keyLight.position.set(40, 26, 34);
scene.add(keyLight);
scene.add(new THREE.HemisphereLight(0x3a4c66, 0x0a0e14, 0.5));
const rimLight = new THREE.PointLight(0x6fa8dc, 90, 160, 2);
rimLight.position.set(-30, 18, -60);
scene.add(rimLight);

// The station: static hub + trusses, rotating habitation ring, docking port with beacons.
let seed = 31;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const station = new THREE.Group();
scene.add(station);
const ringAssembly = new THREE.Group();
{
  const hull = new THREE.MeshStandardMaterial({ color: 0xb9bfc9, metalness: 0.65, roughness: 0.42 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x39404b, metalness: 0.4, roughness: 0.6 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xc9992e, metalness: 0.7, roughness: 0.35 });

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 12, 24), hull);
  hub.rotation.x = Math.PI / 2;
  station.add(hub);

  // Docking port assembly on the +z end, facing the camera.
  const port = new THREE.Group();
  port.position.z = PORT_Z;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.9, 1.6, 24), gold);
  collar.rotation.x = Math.PI / 2;
  port.add(collar);
  const throatRing = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.16, 10, 36), dark);
  port.add(throatRing);
  const throat = new THREE.Mesh(
    new THREE.CircleGeometry(1.05, 24),
    new THREE.MeshStandardMaterial({ color: 0x12151b, roughness: 0.9 })
  );
  throat.position.z = 0.05;
  port.add(throat);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const greeble = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.3), dark);
    greeble.position.set(Math.cos(a) * 1.35, Math.sin(a) * 1.35, 0.35);
    greeble.rotation.z = a;
    port.add(greeble);
  }
  station.add(port);

  // Habitation ring + spokes rotate about z.
  const hab = new THREE.Mesh(new THREE.TorusGeometry(5.5, 0.55, 12, 48), hull);
  ringAssembly.add(hab);
  for (let i = 0; i < 4; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 5.2), dark);
    spoke.position.set(Math.cos((i / 4) * TAU) * 2.75, Math.sin((i / 4) * TAU) * 2.75, 0);
    spoke.rotation.z = (i / 4) * TAU;
    ringAssembly.add(spoke);
  }
  ringAssembly.position.z = 2.4;
  station.add(ringAssembly);

  // Trusses with solar arrays (static).
  for (const side of [-1, 1]) {
    const truss = new THREE.Mesh(new THREE.BoxGeometry(11, 0.5, 0.5), dark);
    truss.position.set(side * 8.5, 0.4, -1.5);
    station.add(truss);
    for (let i = 0; i < 2; i++) {
      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(4.6, 0.1, 1.9),
        new THREE.MeshStandardMaterial({
          color: 0x182c58,
          emissive: 0x0e1e44,
          emissiveIntensity: 0.8,
          metalness: 0.3,
          roughness: 0.5,
        })
      );
      panel.position.set(side * (6.6 + i * 4.6), 1.15, -1.5);
      station.add(panel);
    }
  }
}

// Blinking port beacons (each on its own phase; period >= 0.9 s).
const beacons = [];
for (let i = 0; i < 4; i++) {
  const a = (i / 4) * TAU + Math.PI / 8;
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xff5c5c, emissive: 0xff3b3b, emissiveIntensity: 1 })
  );
  beacon.position.set(Math.cos(a) * 1.75, Math.sin(a) * 1.75, PORT_Z + 0.7);
  beacons.push({ mesh: beacon, phase: i * 1.6 });
  station.add(beacon);
}

// Sparse debris field in a long tube along the approach axis: the camera flies through it.
{
  const positions = new Float32Array(DEBRIS_COUNT * 3);
  for (let i = 0; i < DEBRIS_COUNT; i++) {
    const ang = rnd() * TAU;
    const rad = 3 + rnd() * 42;
    positions[i * 3] = Math.cos(ang) * rad;
    positions[i * 3 + 1] = Math.sin(ang) * rad;
    positions[i * 3 + 2] = -430 + rnd() * 470;
  }
  const debris = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(positions, 3)),
    new THREE.PointsMaterial({
      size: 1.6,
      sizeAttenuation: false,
      color: 0xaebdc9,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    })
  );
  scene.add(debris);
}

// RCS puff pool: small, CPU-managed, parked far away when dead.
const puff = {
  x: new Float32Array(PUFF_POOL),
  y: new Float32Array(PUFF_POOL),
  z: new Float32Array(PUFF_POOL),
  vx: new Float32Array(PUFF_POOL),
  vy: new Float32Array(PUFF_POOL),
  vz: new Float32Array(PUFF_POOL),
  life: new Float32Array(PUFF_POOL),
  head: 0,
};
const puffGeometry = new THREE.BufferGeometry();
puffGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PUFF_POOL * 3).fill(-9999), 3));
const puffs = new THREE.Points(
  puffGeometry,
  new THREE.PointsMaterial({
    size: 2.4,
    sizeAttenuation: false,
    color: 0xd7ecff,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
);
puffs.frustumCulled = false;
scene.add(puffs);

function spawnPuff() {
  const origin = new THREE.Vector3(0.9, -0.75, -1.6).applyQuaternion(camera.quaternion).add(camera.position);
  const dir = new THREE.Vector3(2.2, -1.7, -0.5).normalize().applyQuaternion(camera.quaternion);
  for (let i = 0; i < PUFF_COUNT; i++) {
    const slot = puff.head;
    puff.head = (puff.head + 1) % PUFF_POOL;
    puff.x[slot] = origin.x;
    puff.y[slot] = origin.y;
    puff.z[slot] = origin.z;
    const speed = 2.2 + rnd() * 1.6;
    const spread = 0.9;
    puff.vx[slot] = dir.x * speed + (rnd() - 0.5) * spread;
    puff.vy[slot] = dir.y * speed + (rnd() - 0.5) * spread;
    puff.vz[slot] = dir.z * speed + (rnd() - 0.5) * spread;
    puff.life[slot] = 1;
  }
}

// Scroll choreography: one scrubbed timeline drives range, HUD and reticle.
const approach = { p: 0 };
let lastRange = RANGE_START;
let lastUpdate = performance.now();

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const now = performance.now();
      const dt = Math.max(0.01, (now - lastUpdate) / 1000);
      lastUpdate = now;
      const range = RANGE_START + (RANGE_END - RANGE_START) * self.progress;
      const closing = Math.max(0, ((lastRange - range) * METER_SCALE) / dt);
      distEl.textContent = `${(range * METER_SCALE).toFixed(1)} M`;
      rateEl.textContent = `${Math.min(99.9, closing).toFixed(2)} M/S`;
      lastRange = range;
      const scale = 0.5 + 0.85 * (range / RANGE_START);
      reticle.style.transform = `scale(${scale.toFixed(3)})`;
      const mode = self.progress < 0.45 ? 'RANGE' : self.progress < 0.85 ? 'FINAL' : 'CONTACT';
      if (modeEl.textContent !== mode) {
        modeEl.textContent = mode;
        modeEl.classList.toggle('contact', mode === 'CONTACT');
      }
    },
  },
});
timeline.to(approach, { p: 1, ease: 'none', duration: 1 }, 0);

renderer.render(scene, camera); // synchronous first frame

let sincePuff = 0;
let lastMs = 0;
const puffPositions = puffGeometry.attributes.position;

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  const dt = Math.min(0.1, (ms - lastMs) / 1000 || 0.016);
  lastMs = ms;

  // Rotating ring + blinking beacons keep the frame alive at every scroll stop.
  ringAssembly.rotation.z = t * RING_SPIN;
  for (const beacon of beacons) {
    const pulse = 0.5 + 0.5 * Math.sin((t * TAU) / BEACON_RATE + beacon.phase);
    beacon.mesh.material.emissiveIntensity = 0.4 + pulse * 2.6;
  }

  // Camera down the docking axis with a gentle sway.
  const range = RANGE_START + (RANGE_END - RANGE_START) * approach.p;
  camera.position.set(Math.sin(t * 0.3) * 0.35, 0.25 + Math.sin(t * 0.23) * 0.2, PORT_Z + range);
  camera.lookAt(0, 0.1, PORT_Z - 0.5);

  // Periodic RCS puffs, drifting away from the camera pod.
  sincePuff += dt;
  if (sincePuff > PUFF_PERIOD) {
    sincePuff = 0;
    spawnPuff();
  }
  for (let i = 0; i < PUFF_POOL; i++) {
    if (puff.life[i] <= 0) continue;
    puff.life[i] -= dt * 0.55;
    if (puff.life[i] <= 0) {
      puffPositions.setXYZ(i, 0, -9999, 0);
      continue;
    }
    puff.x[i] += puff.vx[i] * dt;
    puff.y[i] += puff.vy[i] * dt;
    puff.z[i] += puff.vz[i] * dt;
    puffPositions.setXYZ(i, puff.x[i], puff.y[i], puff.z[i]);
  }
  puffPositions.needsUpdate = true;

  renderer.render(scene, camera);

  // Idle readouts: closing rate decays to zero while the scroll rests.
  if (performance.now() - lastUpdate > 300) rateEl.textContent = '0.00 M/S';
  const align = 0.04 * Math.sin(t * 1.7);
  alignEl.textContent = `${align >= 0 ? '+' : ''}${align.toFixed(2)}°`;
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
