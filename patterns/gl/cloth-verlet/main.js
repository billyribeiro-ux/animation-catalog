/**
 * Verlet cloth. A point grid with structural distance constraints is integrated with
 * Verlet at a fixed timestep driven by the wall clock; the top edge hangs from a brass
 * rail and a slow draft keeps it alive. ScrollTrigger scrubs one progress value that
 * moves an invisible grab point through the cloth, dragging its hem toward the camera.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const NX = 43;             // points across
const NY = 31;             // points down
const CLOTH_W = 5.4;       // world width
const CLOTH_H = 3.8;       // world height
const DAMPING = 0.965;     // velocity kept each step; lower settles faster
const GRAVITY = -4.6;
const ITERATIONS = 3;      // constraint relaxation passes per step
const FIXED_DT = 1 / 60;   // simulation timestep
const MAX_STEPS = 5;       // substeps per frame under slow rendering
const WIND = 0.5;          // ambient draft strength
const PULL_RADIUS = 1.45;  // how much cloth the grab takes hold of
const PULL_STRENGTH = 0.24; // blend toward the grab target per step
const PINCH = 0.55;        // grabbed points gather toward the grab centre
const PULL_OFFSET = { x: 0, y: -3.2, z: 3.4 }; // where the hem ends up at full scroll
const SCRUB = 0.6;         // seconds the pull lags the scroll
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const stateEl = document.querySelector('[data-state]');
const valueEl = document.querySelector('[data-value]');
const fillEl = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#efe9df');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0.2, 0.4, 10.8);
camera.lookAt(2.1, 0.1, 0);

// --- Cloth data --------------------------------------------------------------------------------
const N = NX * NY;
const SX = CLOTH_W / (NX - 1);
const SY = CLOTH_H / (NY - 1);
const CX = 2.3;
const CY = 1.1;
const X0 = CX - CLOTH_W / 2;
const Y0 = CY + CLOTH_H / 2;

const rest = new Float32Array(N * 3);
const pos = new Float32Array(N * 3);
const prev = new Float32Array(N * 3);
const pinned = new Uint8Array(N);
const pinList = [];
const weight = new Float32Array(N);

for (let j = 0; j < NY; j++) {
  for (let i = 0; i < NX; i++) {
    const idx = j * NX + i;
    const o = idx * 3;
    rest[o] = X0 + i * SX;
    rest[o + 1] = Y0 - j * SY;
    rest[o + 2] = (Math.sin(i * 1.7 + j * 2.3) * 0.5) * 0.012;
    pos[o] = rest[o];
    pos[o + 1] = rest[o + 1];
    pos[o + 2] = rest[o + 2] + Math.sin(i * 0.4) * 0.01;
    prev[o] = pos[o];
    prev[o + 1] = pos[o + 1];
    prev[o + 2] = pos[o + 2];
    if (j === 0 && (i % 7 === 0 || i === NX - 1)) {
      pinned[idx] = 1;
      pinList.push(idx);
    }
  }
}

// The grab takes hold around the lower centre of the resting cloth.
const GRAB_BASE = { x: CX, y: CY - CLOTH_H * 0.33, z: 0 };
for (let idx = 0; idx < N; idx++) {
  const o = idx * 3;
  const d = Math.hypot(rest[o] - GRAB_BASE.x, rest[o + 1] - GRAB_BASE.y, rest[o + 2] - GRAB_BASE.z);
  let w = Math.max(0, 1 - d / PULL_RADIUS);
  weight[idx] = w * w * (3 - 2 * w);
}

// Structural constraints: right and down neighbours.
const constraints = [];
for (let j = 0; j < NY; j++) {
  for (let i = 0; i < NX; i++) {
    const idx = j * NX + i;
    if (i < NX - 1) constraints.push(idx, idx + 1, SX);
    if (j < NY - 1) constraints.push(idx, idx + NX, SY);
  }
}

// --- Rendering ---------------------------------------------------------------------------------
const satin = new THREE.MeshPhysicalMaterial({
  color: 0x1e5d55,
  roughness: 0.6,
  metalness: 0.05,
  sheen: 1.0,
  sheenColor: 0x9fd8cb,
  sheenRoughness: 0.45,
  side: THREE.DoubleSide,
  envMapIntensity: 0.6,
});

const clothGeo = new THREE.BufferGeometry();
clothGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage));
const indices = [];
for (let j = 0; j < NY - 1; j++) {
  for (let i = 0; i < NX - 1; i++) {
    const a = j * NX + i;
    const b = a + 1;
    const c = a + NX;
    const d = c + 1;
    indices.push(a, c, b, b, c, d);
  }
}
clothGeo.setIndex(indices);
const cloth = new THREE.Mesh(clothGeo, satin);
cloth.frustumCulled = false;
scene.add(cloth);

const bronze = new THREE.MeshStandardMaterial({ color: 0x4a3a28, metalness: 0.85, roughness: 0.35 });
const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, CLOTH_W + 0.9, 12), bronze);
rail.rotation.z = Math.PI / 2;
rail.position.set(X0 + CLOTH_W / 2, Y0 + 0.03, 0);
scene.add(rail);
const pinGeo = new THREE.SphereGeometry(0.055, 12, 12);
for (const idx of pinList) {
  const o = idx * 3;
  const pin = new THREE.Mesh(pinGeo, bronze);
  pin.position.set(rest[o], rest[o + 1], rest[o + 2]);
  scene.add(pin);
}

scene.add(new THREE.DirectionalLight(0xfff2e2, 2.4).translateX(-6).translateY(6).translateZ(8));
const fill = new THREE.PointLight(0xffd9c2, 22, 30, 2);
fill.position.set(7, -2, 6);
scene.add(fill);

// --- Simulation ---------------------------------------------------------------------------------
const state = { progress: 0, smooth: 0 };
const grab = { x: GRAB_BASE.x, y: GRAB_BASE.y, z: GRAB_BASE.z };

function step(dt, time) {
  state.smooth += (state.progress - state.smooth) * 0.09;
  const eased = state.smooth * state.smooth * (3 - 2 * state.smooth);
  grab.x = GRAB_BASE.x + PULL_OFFSET.x * eased;
  grab.y = GRAB_BASE.y + PULL_OFFSET.y * eased;
  grab.z = GRAB_BASE.z + PULL_OFFSET.z * eased;

  for (let idx = 0; idx < N; idx++) {
    if (pinned[idx]) continue;
    const o = idx * 3;
    const vx = (pos[o] - prev[o]) * DAMPING;
    const vy = (pos[o + 1] - prev[o + 1]) * DAMPING;
    const vz = (pos[o + 2] - prev[o + 2]) * DAMPING;
    prev[o] = pos[o];
    prev[o + 1] = pos[o + 1];
    prev[o + 2] = pos[o + 2];
    const az = WIND * Math.sin(time * 1.35 + rest[o] * 1.7 + rest[o + 1] * 1.1) + WIND * 0.3 * Math.sin(time * 0.6 + rest[o + 1] * 0.9);
    pos[o] += vx;
    pos[o + 1] += vy + GRAVITY * dt * dt;
    pos[o + 2] += vz + az * dt * dt;
  }

  for (let idx = 0; idx < N; idx++) {
    const w = weight[idx];
    if (w <= 0) continue;
    const o = idx * 3;
    const tx = grab.x + (rest[o] - GRAB_BASE.x) * PINCH;
    const ty = grab.y + (rest[o + 1] - GRAB_BASE.y) * PINCH;
    const tz = grab.z + (rest[o + 2] - GRAB_BASE.z) * PINCH;
    pos[o] += (tx - pos[o]) * PULL_STRENGTH * w;
    pos[o + 1] += (ty - pos[o + 1]) * PULL_STRENGTH * w;
    pos[o + 2] += (tz - pos[o + 2]) * PULL_STRENGTH * w;
    prev[o] += (pos[o] - prev[o]) * 0.5;
    prev[o + 1] += (pos[o + 1] - prev[o + 1]) * 0.5;
    prev[o + 2] += (pos[o + 2] - prev[o + 2]) * 0.5;
  }

  const nc = constraints.length;
  for (let iter = 0; iter < ITERATIONS; iter++) {
    for (let c = 0; c < nc; c += 3) {
      const ia = constraints[c] * 3;
      const ib = constraints[c + 1] * 3;
      const restLen = constraints[c + 2];
      let dx = pos[ib] - pos[ia];
      let dy = pos[ib + 1] - pos[ia + 1];
      let dz = pos[ib + 2] - pos[ia + 2];
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
      const diff = ((d - restLen) / d) * 0.5;
      dx *= diff;
      dy *= diff;
      dz *= diff;
      const pa = pinned[constraints[c]];
      const pb = pinned[constraints[c + 1]];
      if (!pa && !pb) {
        pos[ia] += dx; pos[ia + 1] += dy; pos[ia + 2] += dz;
        pos[ib] -= dx; pos[ib + 1] -= dy; pos[ib + 2] -= dz;
      } else if (!pa) {
        pos[ia] += dx * 2; pos[ia + 1] += dy * 2; pos[ia + 2] += dz * 2;
      } else if (!pb) {
        pos[ib] -= dx * 2; pos[ib + 1] -= dy * 2; pos[ib + 2] -= dz * 2;
      }
    }
    for (const idx of pinList) {
      const o = idx * 3;
      pos[o] = rest[o];
      pos[o + 1] = rest[o + 1];
      pos[o + 2] = rest[o + 2];
    }
  }
}

const positionAttr = clothGeo.getAttribute('position');
function updateGeometry() {
  positionAttr.array.set(pos);
  positionAttr.needsUpdate = true;
  clothGeo.computeVertexNormals();
}

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      state.progress = self.progress;
      const p = Math.round(self.progress * 100);
      valueEl.textContent = String(p).padStart(3, '0');
      stateEl.textContent = p < 8 ? 'Pinned' : p < 45 ? 'Taking hold' : p < 85 ? 'Pulling' : 'Taut';
      gsap.set(fillEl, { scaleX: self.progress });
    },
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

let last = performance.now();
let acc = 0;
function frame(now) {
  const dtMs = Math.min(100, now - last);
  last = now;
  acc += dtMs / 1000;
  let steps = 0;
  const time = now / 1000;
  while (acc >= FIXED_DT && steps < MAX_STEPS) {
    step(FIXED_DT, time);
    acc -= FIXED_DT;
    steps++;
  }
  if (steps === MAX_STEPS) acc = 0;
  updateGeometry();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
