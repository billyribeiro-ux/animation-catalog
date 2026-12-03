/**
 * Soft-body jelly cube. A 4×4×4 lattice of point masses is wired with structural, shear and
 * flex springs and integrated with fixed sub-steps on the CPU. The render mesh is a segmented
 * box whose every surface vertex is trilinearly interpolated from the lattice each frame, so
 * the skin, the normals and a compression-driven rose tint all follow the simulation. A click
 * raycasts onto the front face and kicks the masses near the hit.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const GRID = 4; // lattice points per axis
const SIZE = 1.3; // rest cube edge, world units
const CENTER = new THREE.Vector3(0, 0.85, 0); // lattice centre; base sits just above the floor
const K_STRUCT = 260; // edge springs
const K_SHEAR = 150; // face-diagonal springs
const K_FLEX = 90; // body-diagonal springs
const DAMPING = 1.6; // spring damping coefficient
const GRAVITY = -2.6;
const H = 1 / 240; // physics sub-step
const POKE_RADIUS = 0.8;
const POKE_STRENGTH = 9.0;
const STRESS_TINT = 2.2; // how quickly stress drives the rose tint
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const impactsEl = document.querySelector('[data-impacts]');
const energyEl = document.querySelector('[data-energy]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#101014');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 1.6, 4.9);
camera.lookAt(0, 0.8, 0);

scene.add(new THREE.HemisphereLight(0x9aa4b2, 0x14161a, 0.28));
const spot = new THREE.SpotLight(0xffffff, 110);
spot.position.set(3.2, 5.4, 4);
spot.angle = 0.5;
spot.penumbra = 0.6;
scene.add(spot);
const rim = new THREE.PointLight(0x7a5cff, 18, 20, 2);
rim.position.set(-4, 2.2, -2.5);
scene.add(rim);

const floor = new THREE.Mesh(
  new THREE.CircleGeometry(7, 40),
  new THREE.MeshStandardMaterial({ color: 0x191920, roughness: 0.85 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

function glowTexture(inner, outer) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  gr.addColorStop(0, inner);
  gr.addColorStop(1, outer);
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
const shadow = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: glowTexture('rgba(0, 0, 0, 0.85)', 'rgba(0, 0, 0, 0)'),
    transparent: true,
    depthWrite: false,
  })
);
shadow.scale.set(2.6, 1, 1);
shadow.position.set(CENTER.x, 0.015, CENTER.z);
scene.add(shadow);

// --- The lattice ------------------------------------------------------------------------------
const N = GRID;
const SPACING = SIZE / (N - 1);
const COUNT = N * N * N;
const HALF = SIZE / 2;
const rest = new Float32Array(COUNT * 3);
const pos = new Float32Array(COUNT * 3);
const vel = new Float32Array(COUNT * 3);
const pinned = new Uint8Array(COUNT);
const at = (x, y, z) => x + y * N + z * N * N;
for (let z = 0; z < N; z++) {
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = at(x, y, z);
      rest[i * 3 + 0] = CENTER.x + (x / (N - 1) - 0.5) * SIZE;
      rest[i * 3 + 1] = CENTER.y + (y / (N - 1) - 0.5) * SIZE;
      rest[i * 3 + 2] = CENTER.z + (z / (N - 1) - 0.5) * SIZE;
      pos[i * 3 + 0] = rest[i * 3 + 0];
      pos[i * 3 + 1] = rest[i * 3 + 1];
      pos[i * 3 + 2] = rest[i * 3 + 2];
      if (y === 0) pinned[i] = 1;
    }
  }
}
const springs = [];
for (let a = 0; a < COUNT; a++) {
  for (let b = a + 1; b < COUNT; b++) {
    const dx = rest[a * 3] - rest[b * 3];
    const dy = rest[a * 3 + 1] - rest[b * 3 + 1];
    const dz = rest[a * 3 + 2] - rest[b * 3 + 2];
    const d = Math.hypot(dx, dy, dz);
    const cells = d / SPACING;
    let k = 0;
    if (Math.abs(cells - 1) < 0.01) k = K_STRUCT;
    else if (Math.abs(cells - Math.SQRT2) < 0.01) k = K_SHEAR;
    else if (Math.abs(cells - Math.sqrt(3)) < 0.01) k = K_FLEX;
    if (k > 0) springs.push({ a, b, rest: d, k });
  }
}

function step(h) {
  for (let i = 0; i < COUNT; i++) {
    if (!pinned[i]) vel[i * 3 + 1] += GRAVITY * h;
  }
  for (const s of springs) {
    const ax = pos[s.a * 3];
    const ay = pos[s.a * 3 + 1];
    const az = pos[s.a * 3 + 2];
    let dx = pos[s.b * 3] - ax;
    let dy = pos[s.b * 3 + 1] - ay;
    let dz = pos[s.b * 3 + 2] - az;
    const len = Math.hypot(dx, dy, dz) || 1e-6;
    const inv = 1 / len;
    dx *= inv;
    dy *= inv;
    dz *= inv;
    const f = s.k * (len - s.rest);
    const rv = (vel[s.b * 3] - vel[s.a * 3]) * dx + (vel[s.b * 3 + 1] - vel[s.a * 3 + 1]) * dy + (vel[s.b * 3 + 2] - vel[s.a * 3 + 2]) * dz;
    const impulse = (f + DAMPING * rv) * h;
    if (!pinned[s.a]) {
      vel[s.a * 3] += dx * impulse;
      vel[s.a * 3 + 1] += dy * impulse;
      vel[s.a * 3 + 2] += dz * impulse;
    }
    if (!pinned[s.b]) {
      vel[s.b * 3] -= dx * impulse;
      vel[s.b * 3 + 1] -= dy * impulse;
      vel[s.b * 3 + 2] -= dz * impulse;
    }
  }
  for (let i = 0; i < COUNT; i++) {
    if (pinned[i]) continue;
    vel[i * 3] = Math.max(-30, Math.min(30, vel[i * 3]));
    vel[i * 3 + 1] = Math.max(-30, Math.min(30, vel[i * 3 + 1]));
    vel[i * 3 + 2] = Math.max(-30, Math.min(30, vel[i * 3 + 2]));
    pos[i * 3] += vel[i * 3] * h;
    pos[i * 3 + 1] += vel[i * 3 + 1] * h;
    pos[i * 3 + 2] += vel[i * 3 + 2] * h;
    if (pos[i * 3 + 1] < 0.05) {
      pos[i * 3 + 1] = 0.05;
      vel[i * 3 + 1] *= -0.2;
      vel[i * 3] *= 0.7;
      vel[i * 3 + 2] *= 0.7;
    }
  }
}

// --- Render mesh driven by the lattice --------------------------------------------------------
const SEG = 6;
const boxGeo = new THREE.BoxGeometry(SIZE, SIZE, SIZE, SEG, SEG, SEG);
const surf = boxGeo.attributes.position;
const surfCount = surf.count;
const colors = new Float32Array(surfCount * 3);
boxGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
// Precompute each surface vertex's 8 lattice indices and trilinear weights.
const nodeIdx = new Uint16Array(surfCount * 8);
const nodeW = new Float32Array(surfCount * 8);
{
  const v = new THREE.Vector3();
  for (let i = 0; i < surfCount; i++) {
    v.fromBufferAttribute(surf, i);
    const gx = (v.x / SIZE + 0.5) * (N - 1);
    const gy = (v.y / SIZE + 0.5) * (N - 1);
    const gz = (v.z / SIZE + 0.5) * (N - 1);
    const x0 = Math.min(N - 2, Math.max(0, Math.floor(gx)));
    const y0 = Math.min(N - 2, Math.max(0, Math.floor(gy)));
    const z0 = Math.min(N - 2, Math.max(0, Math.floor(gz)));
    const fx = gx - x0;
    const fy = gy - y0;
    const fz = gz - z0;
    for (let c = 0; c < 8; c++) {
      const ox = c & 1;
      const oy = (c >> 1) & 1;
      const oz = (c >> 2) & 1;
      nodeIdx[i * 8 + c] = at(x0 + ox, y0 + oy, z0 + oz);
      nodeW[i * 8 + c] =
        (ox ? fx : 1 - fx) * (oy ? fy : 1 - fy) * (oz ? fz : 1 - fz);
    }
  }
}
const nodeStress = new Float32Array(COUNT);
const jellyMat = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  vertexColors: true,
  roughness: 0.18,
  metalness: 0,
  transparent: true,
  opacity: 0.86,
  emissive: 0x06342a,
  emissiveIntensity: 0.4,
  envMapIntensity: 1.35,
});
const jelly = new THREE.Mesh(boxGeo, jellyMat);
jelly.frustumCulled = false;
scene.add(jelly);

const aqua = new THREE.Color(0x46e0b0);
const rose = new THREE.Color(0xff5f8f);
const tmp = new THREE.Color();
function syncMesh() {
  for (let i = 0; i < COUNT; i++) {
    nodeStress[i] = Math.min(
      1.5,
      Math.hypot(pos[i * 3] - rest[i * 3], pos[i * 3 + 1] - rest[i * 3 + 1], pos[i * 3 + 2] - rest[i * 3 + 2]) / 0.34
    );
  }
  for (let i = 0; i < surfCount; i++) {
    let px = 0;
    let py = 0;
    let pz = 0;
    let stress = 0;
    for (let c = 0; c < 8; c++) {
      const n = nodeIdx[i * 8 + c];
      const w = nodeW[i * 8 + c];
      px += pos[n * 3] * w;
      py += pos[n * 3 + 1] * w;
      pz += pos[n * 3 + 2] * w;
      stress += nodeStress[n] * w;
    }
    surf.setXYZ(i, px, py, pz);
    tmp.copy(aqua).lerp(rose, Math.min(1, stress * STRESS_TINT));
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  surf.needsUpdate = true;
  boxGeo.attributes.color.needsUpdate = true;
  boxGeo.computeVertexNormals();
}

// --- Poking -----------------------------------------------------------------------------------
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const hit = new THREE.Vector3();
const pushDir = new THREE.Vector3();
let impacts = 0;
let energy = 0;
stage.addEventListener('pointerdown', (e) => {
  ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const planeZ = CENTER.z + HALF;
  const t = (planeZ - raycaster.ray.origin.z) / raycaster.ray.direction.z;
  if (t <= 0) return;
  hit.copy(raycaster.ray.origin).addScaledVector(raycaster.ray.direction, t);
  pushDir.set(CENTER.x - hit.x, CENTER.y - hit.y, -1.4).normalize();
  for (let i = 0; i < COUNT; i++) {
    if (pinned[i]) continue;
    const dx = pos[i * 3] - hit.x;
    const dy = pos[i * 3 + 1] - hit.y;
    const dz = pos[i * 3 + 2] - hit.z;
    const w = Math.exp(-(dx * dx + dy * dy + dz * dz) / (POKE_RADIUS * POKE_RADIUS));
    if (w > 0.01) {
      vel[i * 3] += pushDir.x * POKE_STRENGTH * w;
      vel[i * 3 + 1] += pushDir.y * POKE_STRENGTH * w;
      vel[i * 3 + 2] += pushDir.z * POKE_STRENGTH * w;
    }
  }
  impacts++;
  impactsEl.textContent = String(impacts);
});

function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', resize);

let acc = 0;
let last = performance.now() / 1000;
renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  const dt = Math.min(0.05, Math.max(0.001, t - last));
  last = t;
  acc += dt;
  while (acc > H) {
    step(H);
    acc -= H;
  }
  syncMesh();
  let e = 0;
  for (let i = 0; i < COUNT; i++) {
    e += (vel[i * 3] * vel[i * 3] + vel[i * 3 + 1] * vel[i * 3 + 1] + vel[i * 3 + 2] * vel[i * 3 + 2]) * 0.5;
  }
  energy += (e - energy) * 0.2;
  energyEl.textContent = `${energy.toFixed(2)} J`;
  shadow.material.opacity = Math.max(0.25, 0.8 - energy * 0.05);
  camera.position.x = Math.sin(t * 0.22) * 0.3;
  camera.lookAt(0, 0.8, 0);
  renderer.render(scene, camera);
});
syncMesh();
renderer.render(scene, camera);
