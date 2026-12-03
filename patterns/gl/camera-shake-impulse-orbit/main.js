/**
 * Orbiting camera around a monolith. A scripted schedule of shake impulses drives a decaying
 * amplitude; the amplitude displaces the camera off its orbit, rolls it, kicks the field of
 * view and flashes a ground shockwave ring, then damps away exponentially until the next
 * impulse lands. The orbit itself never stops, so the shake reads against a steady move.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const ORBIT_RADIUS = 13.5; // metres from the monolith axis
const ORBIT_HEIGHT = 4.4; // camera height, plus a slow vertical sway
const ORBIT_SPEED = 0.16; // radians per second around the monolith
const LOOP = 4.8; // seconds before the impulse schedule repeats
const IMPULSES = [[0.35, 1.0], [1.85, 0.55], [3.35, 0.78]]; // [time in loop, strength]
const DECAY = 0.5; // seconds of exponential shake decay
const SHAKE_OFFSET = 0.34; // metres of camera displacement at full strength
const ROLL = 0.055; // radians of camera roll at full strength
const FOV_KICK = 5; // extra degrees of fov at full strength
const BASE_FOV = 42;
const RING_LIFE = 1.4; // seconds a ground shockwave ring lives
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const valueEl = document.querySelector('[data-value]');
const barEl = document.querySelector('[data-bar]');
const impulseEl = document.querySelector('[data-impulse]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0a0b0d');
scene.fog = new THREE.FogExp2('#0a0b0d', 0.022);

const camera = new THREE.PerspectiveCamera(BASE_FOV, window.innerWidth / window.innerHeight, 0.1, 220);

// The monolith, its lit seam, the ground, rubble and distant slabs.
const monolith = new THREE.Mesh(
  new THREE.BoxGeometry(1.9, 10, 1.1),
  new THREE.MeshStandardMaterial({ color: 0x1d2026, roughness: 0.42, metalness: 0.2 })
);
monolith.position.y = 5;
scene.add(monolith);

const seamMat = new THREE.MeshStandardMaterial({ color: 0x201008, emissive: 0xff6a1f, emissiveIntensity: 2.2, roughness: 0.5 });
const seam = new THREE.Mesh(new THREE.BoxGeometry(0.12, 9.2, 1.16), seamMat);
seam.position.y = 5;
scene.add(seam);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(70, 48),
  new THREE.MeshStandardMaterial({ color: 0x171a20, roughness: 0.9 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

const rubble = new THREE.InstancedMesh(
  new THREE.BoxGeometry(0.5, 0.5, 0.5),
  new THREE.MeshStandardMaterial({ color: 0x1f2229, roughness: 0.85 }),
  90
);
const slabs = new THREE.InstancedMesh(
  new THREE.BoxGeometry(1.4, 7, 1.4),
  new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.8 }),
  36
);
const dummy = new THREE.Object3D();
let seed = 11;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let i = 0; i < 90; i++) {
  const a = random() * Math.PI * 2;
  const r = 3 + random() * 24;
  dummy.position.set(Math.cos(a) * r, random() * 0.3, Math.sin(a) * r);
  dummy.rotation.set(0, random() * Math.PI, 0);
  dummy.scale.set(0.6 + random() * 1.6, 0.4 + random() * 0.9, 0.6 + random() * 1.6);
  dummy.updateMatrix();
  rubble.setMatrixAt(i, dummy.matrix);
}
for (let i = 0; i < 36; i++) {
  const a = random() * Math.PI * 2;
  const r = 24 + random() * 22;
  dummy.position.set(Math.cos(a) * r, -1 + random() * 2, Math.sin(a) * r);
  dummy.rotation.set(0, random() * Math.PI, 0);
  dummy.scale.set(1, 0.7 + random() * 1.6, 1);
  dummy.updateMatrix();
  slabs.setMatrixAt(i, dummy.matrix);
}
scene.add(rubble, slabs);

// One shockwave ring per scheduled impulse.
const rings = IMPULSES.map(() => {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.94, 1.0, 72),
    new THREE.MeshBasicMaterial({ color: 0xff8a4a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  scene.add(ring);
  return ring;
});

scene.add(new THREE.HemisphereLight(0x3a4356, 0x0a0b0d, 0.8));
const keyLight = new THREE.DirectionalLight(0x9fb4ff, 1.6);
keyLight.position.set(6, 14, 5);
scene.add(keyLight);
const ember = new THREE.PointLight(0xff7a2f, 55, 30, 2);
ember.position.set(0, 1.4, 3.4);
scene.add(ember);
const rimLight = new THREE.PointLight(0x4a6cff, 40, 36, 2);
rimLight.position.set(-8, 5, -5);
scene.add(rimLight);

const base = new THREE.Vector3();

function impulseState(seconds) {
  const tl = seconds % LOOP;
  let amp = 0;
  let active = -1;
  IMPULSES.forEach(([t0, strength], i) => {
    const local = (tl - t0 + LOOP) % LOOP;
    amp += strength * Math.exp(-local / DECAY);
    if (local < 1.0) active = i;
  });
  return { amp, active };
}

function renderFrame(ms) {
  const t = ms / 1000;
  const { amp, active } = impulseState(t);
  const a = t * ORBIT_SPEED;
  base.set(Math.cos(a) * ORBIT_RADIUS, ORBIT_HEIGHT + Math.sin(t * 0.21) * 0.35, Math.sin(a) * ORBIT_RADIUS);
  const k = amp * SHAKE_OFFSET;
  camera.position.set(
    base.x + (Math.sin(t * 43.1) * 0.62 + Math.sin(t * 29.7 + 1.3) * 0.38) * k,
    base.y + (Math.sin(t * 37.9 + 2.1) * 0.55 + Math.sin(t * 51.3) * 0.45) * k,
    base.z + (Math.sin(t * 33.7 + 4.2) * 0.6 + Math.sin(t * 47.1 + 0.7) * 0.4) * k
  );
  camera.lookAt(0, 3.8, 0);
  camera.rotateZ(Math.sin(t * 31.7) * amp * ROLL);
  camera.fov = BASE_FOV + amp * FOV_KICK;
  camera.updateProjectionMatrix();

  rings.forEach((ring, i) => {
    const local = ((t % LOOP) - IMPULSES[i][0] + LOOP) % LOOP;
    if (local < RING_LIFE) {
      const phase = local / RING_LIFE;
      ring.scale.setScalar(1 + phase * 22);
      ring.material.opacity = 0.5 * (1 - phase) * (1 - phase);
    } else {
      ring.material.opacity = 0;
    }
  });
  seamMat.emissiveIntensity = 2.2 + amp * 2.6;

  barEl.style.transform = `scaleX(${Math.min(1, amp).toFixed(3)})`;
  valueEl.textContent = `${amp.toFixed(2)} g`;
  impulseEl.textContent = active >= 0 ? `IMPULSE ${active + 1} — FIRING` : 'standing by';
  impulseEl.classList.toggle('on', active >= 0);

  renderer.render(scene, camera);
}

renderer.setAnimationLoop(renderFrame);
renderFrame(0); // one synchronous frame so the first capture never meets a blank canvas

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
