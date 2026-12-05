/**
 * Virtual wind tunnel. A matte speedform sits in a lit test section; smoke streamlines are
 * integrated through an analytic potential flow (two source dipoles approximating the hull)
 * with a Karman-style shedding wake that grows as the model yaws. Scroll sweeps the yaw
 * through the test range — attached flow, vortex shedding, deep stall — the pointer adds a
 * live tilt, and the streak colour maps local speed to surface pressure. Streaks are fat
 * screen-space lines (Line2) so they read at a glance.
 */
import * as THREE from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1;        // seconds the sweep lags the scroll
const YAW_MAX = 26;       // degrees of yaw at the end of the sweep
const POINTER_YAW = 8;    // extra degrees the pointer can tilt the model
const STREAMS = 150;      // smoke streamlines
const TRAIL = 20;         // points kept per streak
const U = 6.2;            // freestream speed, units per second
const BODY = new THREE.Vector3(0, 0.86, 0); // hull centre in world space
const HOT = [1.0, 0.42, 0.12];   // stalled / stagnation
const MID = [1.0, 0.8, 0.35];
const COOL = [0.45, 0.85, 1.0];  // attached, accelerated
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const yawEl = document.querySelector('[data-yaw]');
const stateEl = document.querySelector('[data-state]');
const cdEl = document.querySelector('[data-cd]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.3;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0d1118');
scene.fog = new THREE.Fog('#0d1118', 10, 34);

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 2.05, 7.7);
camera.lookAt(0.8, 0.95, 0);

scene.add(new THREE.HemisphereLight(0x2e3644, 0x11141a, 0.7));
const key = new THREE.DirectionalLight(0xdde9fb, 2.6);
key.position.set(3.5, 6, 5.5);
scene.add(key);
const rim = new THREE.DirectionalLight(0x3d5a8f, 1.7);
rim.position.set(-5, 3, -4);
scene.add(rim);
const under = new THREE.PointLight(0x3a6ea8, 24, 0, 2);
under.position.set(-4, 0.6, 2.6);
scene.add(under);

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(44, 16),
  new THREE.MeshStandardMaterial({ color: 0x1b2027, roughness: 0.8 })
);
floor.rotation.x = -Math.PI / 2;
floor.position.z = 1;
scene.add(floor);

const grid = new THREE.GridHelper(36, 46, 0x36404e, 0x232b36);
grid.position.y = 0.012;
grid.material.transparent = true;
grid.material.opacity = 0.7;
scene.add(grid);

for (const z of [2.3, -2.3]) {
  const strip = new THREE.Mesh(
    new THREE.BoxGeometry(15, 0.06, 0.16),
    new THREE.MeshBasicMaterial({ color: 0x3d4e64 })
  );
  strip.position.set(0, 3.6, z);
  scene.add(strip);
}

// Measurement-section frames along the tunnel axis.
const frameMat = new THREE.MeshStandardMaterial({ color: 0x2a323c, roughness: 0.4, metalness: 0.5 });
for (const x of [-3.6, 0, 3.6]) {
  const g = new THREE.Group();
  const mk = (w, h, d, px, py, pz) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), frameMat);
    m.position.set(px, py, pz);
    g.add(m);
  };
  mk(0.08, 0.08, 4.1, 0, 3.45, 0);
  mk(0.08, 0.08, 4.1, 0, 0.04, 0);
  mk(0.08, 3.5, 0.08, 0, 1.75, 2.05);
  mk(0.08, 3.5, 0.08, 0, 1.75, -2.05);
  g.position.x = x;
  scene.add(g);
}

// The speedform: a lathed teardrop, brushed graphite.
const bodyGroup = new THREE.Group();
bodyGroup.position.copy(BODY);
scene.add(bodyGroup);
const profile = [
  [0.001, 0], [0.34, 0.16], [0.54, 0.55], [0.62, 1.05], [0.58, 1.62],
  [0.48, 2.32], [0.34, 3.12], [0.16, 3.94], [0.001, 4.58],
].map(([r, h]) => new THREE.Vector2(r, h));
const bodyMesh = new THREE.Mesh(
  new THREE.LatheGeometry(profile, 48),
  new THREE.MeshStandardMaterial({ color: 0x3d4552, roughness: 0.42, metalness: 0.3 })
);
bodyMesh.rotation.z = -Math.PI / 2;
bodyMesh.position.x = -2.29;
bodyMesh.scale.set(0.78, 1, 0.72);
bodyGroup.add(bodyMesh);

// --- Flow field -------------------------------------------------------------------------------
const LOBES = [
  { x: 0.25, y: 0, z: 0, R: 1.25 },
  { x: -1.15, y: 0.06, z: 0, R: 0.8 },
];
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const hash = (n) => {
  const s = Math.sin(n) * 43758.5453;
  return s - Math.floor(s);
};
const vel = { x: 0, y: 0, z: 0 };

function flow(px, py, pz, ca, sa, stall, time, phase) {
  const dxw = px - BODY.x;
  const dyw = py - BODY.y;
  const dzw = pz - BODY.z;
  const lx = ca * dxw - sa * dzw;
  const lz = sa * dxw + ca * dzw;
  const ly = dyw;
  let vx = U;
  let vy = 0.05;
  let vz = 0;
  for (let i = 0; i < 2; i++) {
    const lobe = LOBES[i];
    const dx = lx - lobe.x;
    const dy = ly - lobe.y;
    const dz = lz - lobe.z;
    const r2 = dx * dx + dy * dy + dz * dz;
    const r = Math.sqrt(r2) + 1e-4;
    if (r < lobe.R * 3.5) {
      const k = (U * (lobe.R ** 3) * 0.5) / (r2 * r2 * r);
      vx += k * (r2 - 3 * dx * dx);
      vy += k * (-3 * dx * dy);
      vz += k * (-3 * dx * dz);
    }
  }
  if (lx > 1.6) {
    const back = Math.min(1, (lx - 1.6) / 2.6);
    const near = Math.exp(-(ly * ly + lz * lz) / 1.3);
    const shed = stall * back;
    vy += shed * 2.2 * Math.sin(lx * 1.75 - time * 6.6 + (lz > 0 ? 0 : Math.PI));
    vz += shed * 1.0 * Math.sin(lx * 1.2 - time * 4.9 + phase);
    vx -= shed * 2.6 * near;
    if (stall > 0.02) {
      vy += (hash(phase * 3.1 + time * 7.3) - 0.5) * stall * 3.0 * back;
      vz += (hash(phase * 7.7 + time * 5.1) - 0.5) * stall * 2.0 * back;
    }
  }
  vel.x = ca * vx + sa * vz;
  vel.z = -sa * vx + ca * vz;
  vel.y = vy;
}

// --- Smoke streaks: fat screen-space lines ----------------------------------------------------
const parts = [];
for (let i = 0; i < STREAMS; i++) {
  const p = {
    pos: new THREE.Vector3(-9.5 - Math.random() * 3, 0.18 + Math.random() * 2.5, (Math.random() - 0.5) * 3.6),
    ring: new Float32Array(TRAIL * 3),
    ringC: new Float32Array(TRAIL * 3),
    head: 0,
    age: 20,
    phase: Math.random() * Math.PI * 2,
    bright: 0.7 + Math.random() * 0.45,
    idx: i,
  };
  for (let k = 0; k < TRAIL; k++) {
    p.ring[k * 3] = p.pos.x;
    p.ring[k * 3 + 1] = p.pos.y;
    p.ring[k * 3 + 2] = p.pos.z;
  }
  parts.push(p);
}

const SEGS = STREAMS * (TRAIL - 1);
const segGeo = new LineSegmentsGeometry();
segGeo.setPositions(new Float32Array(SEGS * 6));
segGeo.setColors(new Float32Array(SEGS * 6));
const posBuf = segGeo.attributes.instanceStart.data;  // InstancedInterleavedBuffer, stride 6
const colBuf = segGeo.attributes.instanceColorStart.data;
const lineMat = new LineMaterial({
  linewidth: 2.4,
  vertexColors: true,
  transparent: true,
  opacity: 0.95,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
lineMat.resolution.set(window.innerWidth, window.innerHeight);
const smoke = new LineSegments2(segGeo, lineMat);
smoke.frustumCulled = false;
scene.add(smoke);

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const headPos = new Float32Array(STREAMS * 3);
const headCol = new Float32Array(STREAMS * 3);
const headGeo = new THREE.BufferGeometry();
headGeo.setAttribute('position', new THREE.BufferAttribute(headPos, 3));
headGeo.setAttribute('color', new THREE.BufferAttribute(headCol, 3));
const heads = new THREE.Points(headGeo, new THREE.PointsMaterial({
  map: glowTexture(),
  size: 0.16,
  transparent: true,
  opacity: 1,
  vertexColors: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  sizeAttenuation: true,
}));
heads.frustumCulled = false;
scene.add(heads);

function respawn(p) {
  p.pos.set(-9.5 - Math.random() * 3, 0.18 + Math.random() * 2.5, (Math.random() - 0.5) * 3.6);
  for (let k = 0; k < TRAIL; k++) {
    p.ring[k * 3] = p.pos.x;
    p.ring[k * 3 + 1] = p.pos.y;
    p.ring[k * 3 + 2] = p.pos.z;
    p.ringC[k * 3] = 0;
    p.ringC[k * 3 + 1] = 0;
    p.ringC[k * 3 + 2] = 0;
  }
  p.head = 0;
  p.age = 0;
}

// Pressure colour: slow flow is hot (stagnation), fast flow is cool (suction).
function pressureColour(speed, out) {
  const t = Math.min(1, Math.max(0, (speed - 2.2) / 3.4));
  let r, g, b;
  if (t < 0.5) {
    const u = t / 0.5;
    r = HOT[0] + (MID[0] - HOT[0]) * u;
    g = HOT[1] + (MID[1] - HOT[1]) * u;
    b = HOT[2] + (MID[2] - HOT[2]) * u;
  } else {
    const u = (t - 0.5) / 0.5;
    r = MID[0] + (COOL[0] - MID[0]) * u;
    g = MID[1] + (COOL[1] - MID[1]) * u;
    b = MID[2] + (COOL[2] - MID[2]) * u;
  }
  out[0] = r;
  out[1] = g;
  out[2] = b;
}

const tint = [0, 0, 0];
function stepParticles(dt, yawDeg, yawRad, time) {
  const ca = Math.cos(yawRad);
  const sa = Math.sin(yawRad);
  const stall = smooth(5, 13, Math.abs(yawDeg));
  const sub = Math.min(6, Math.max(1, Math.ceil(dt / 0.02)));
  const h = dt / sub;
  for (const p of parts) {
    for (let s = 0; s < sub; s++) {
      flow(p.pos.x, p.pos.y, p.pos.z, ca, sa, stall, time, p.phase);
      p.pos.x += vel.x * h;
      p.pos.y += vel.y * h;
      p.pos.z += vel.z * h;
    }
    // Keep the smoke out of the hull (body-frame ellipsoid push-out).
    const dxw = p.pos.x - BODY.x;
    const dyw = p.pos.y - BODY.y;
    const dzw = p.pos.z - BODY.z;
    const lx = ca * dxw - sa * dzw;
    const lz = sa * dxw + ca * dzw;
    const ex = lx / 2.4;
    const ey = dyw / 0.66;
    const ez = lz / 0.52;
    const q = ex * ex + ey * ey + ez * ez;
    if (q < 1) {
      const sc = 1 / (Math.sqrt(q) + 1e-5);
      const lx2 = lx * sc;
      const lz2 = lz * sc;
      p.pos.x = BODY.x + ca * lx2 + sa * lz2;
      p.pos.z = BODY.z - sa * lx2 + ca * lz2;
      p.pos.y = BODY.y + dyw * sc;
    }
    if (p.pos.x > 11.5 || p.pos.y < 0.05) respawn(p);

    const speed = Math.hypot(vel.x, vel.y, vel.z);
    pressureColour(speed, tint);
    const fade = Math.min(1, p.age / 1.5);
    const b = p.bright * fade;
    p.ring[p.head * 3] = p.pos.x;
    p.ring[p.head * 3 + 1] = p.pos.y;
    p.ring[p.head * 3 + 2] = p.pos.z;
    p.ringC[p.head * 3] = tint[0] * b;
    p.ringC[p.head * 3 + 1] = tint[1] * b;
    p.ringC[p.head * 3 + 2] = tint[2] * b;
    p.head = (p.head + 1) % TRAIL;
    p.age += dt;

    headPos[p.idx * 3] = p.pos.x;
    headPos[p.idx * 3 + 1] = p.pos.y;
    headPos[p.idx * 3 + 2] = p.pos.z;
    headCol[p.idx * 3] = tint[0] * b * 1.3;
    headCol[p.idx * 3 + 1] = tint[1] * b * 1.3;
    headCol[p.idx * 3 + 2] = tint[2] * b * 1.3;
  }
  let si = 0;
  for (const p of parts) {
    for (let j = 0; j < TRAIL - 1; j++) {
      const ia = (p.head + TRAIL - 2 - j) % TRAIL; // newer
      const ib = (p.head + TRAIL - 3 - j) % TRAIL; // older
      const f = 1 - j / (TRAIL - 1);
      posBuf.array[si] = p.ring[ia * 3];
      posBuf.array[si + 1] = p.ring[ia * 3 + 1];
      posBuf.array[si + 2] = p.ring[ia * 3 + 2];
      posBuf.array[si + 3] = p.ring[ib * 3];
      posBuf.array[si + 4] = p.ring[ib * 3 + 1];
      posBuf.array[si + 5] = p.ring[ib * 3 + 2];
      colBuf.array[si] = p.ringC[ia * 3] * f;
      colBuf.array[si + 1] = p.ringC[ia * 3 + 1] * f;
      colBuf.array[si + 2] = p.ringC[ia * 3 + 2] * f;
      colBuf.array[si + 3] = p.ringC[ib * 3] * f;
      colBuf.array[si + 4] = p.ringC[ib * 3 + 1] * f;
      colBuf.array[si + 5] = p.ringC[ib * 3 + 2] * f;
      si += 6;
    }
  }
  posBuf.needsUpdate = true;
  colBuf.needsUpdate = true;
  headGeo.attributes.position.needsUpdate = true;
  headGeo.attributes.color.needsUpdate = true;
}

// --- Drive ------------------------------------------------------------------------------------
const state = { sweep: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
timeline.to(state, { sweep: 1, ease: 'none', duration: 1 }, 0);

let pointerTarget = 0;
let pointerYaw = 0;
window.addEventListener('pointermove', (e) => {
  pointerTarget = ((e.clientX / window.innerWidth) - 0.5) * 2 * POINTER_YAW;
});
window.addEventListener('pointerleave', () => {
  pointerTarget = 0;
});

const clock = new THREE.Clock();
function render() {
  const dt = Math.min(0.1, clock.getDelta());
  const time = clock.elapsedTime;
  pointerYaw += (pointerTarget - pointerYaw) * Math.min(1, dt * 3);
  const yawDeg = state.sweep * YAW_MAX + pointerYaw;
  const yawRad = (yawDeg * Math.PI) / 180;
  bodyGroup.rotation.y = yawRad;
  stepParticles(dt, yawDeg, yawRad, time);

  const stall = smooth(5, 13, Math.abs(yawDeg));
  yawEl.textContent = Math.abs(yawDeg).toFixed(1) + '°';
  if (Math.abs(yawDeg) < 5.5) {
    stateEl.textContent = 'ATTACHED';
    stateEl.style.color = '#7ee2a8';
  } else if (Math.abs(yawDeg) < 15) {
    stateEl.textContent = 'SHEDDING';
    stateEl.style.color = '#ffc247';
  } else {
    stateEl.textContent = 'STALLED';
    stateEl.style.color = '#ff7a4d';
  }
  cdEl.textContent = (0.09 + stall * 0.38 + Math.abs(yawDeg) * 0.004).toFixed(2);

  renderer.render(scene, camera);
}
render();
renderer.setAnimationLoop(render);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  lineMat.resolution.set(window.innerWidth, window.innerHeight);
});
