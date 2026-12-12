/**
 * Click Pit — a full pit stop on one press.
 *
 * Every moving part is a pure function of (now - clickStart) in seconds, so the stop is
 * deterministic: the four wheel guns rise and chatter, the jacks lift the car, the old
 * wheels fly off on arcs with smears behind them, fresh wheels fly on from the carts, the
 * car drops with a suspension bounce and is released 2.2 seconds after the press. Before
 * the click the crew waits at its marks with hot brakes glowing through the wheel spokes.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const GUNS_ON = 0.30;      // guns reach the wheels
const LIFT = [0.30, 0.72]; // jacks raise the car
const OFF_START = 0.70;    // first old wheel leaves its hub
const OFF_STAG = 0.10;     // stagger between corners
const OFF_DUR = 0.55;      // flight time of an old wheel
const ON_START = 1.18;     // first fresh wheel leaves its cart
const ON_STAG = 0.10;
const ON_DUR = 0.52;
const DROP = [1.82, 2.16]; // jacks lower the car
const RELEASE = 2.20;      // clock freezes: car released
const CREW_COUNT = 11;
const BRAKE_T0 = 640;      // disc temperature at arrival, deg C
const BRAKE_DECAY = 0.35;  // cooling per second
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const statusEl = document.querySelector('[data-status]');
const clockEl = document.querySelector('[data-clock]');
const tempEl = document.querySelector('[data-temp]');
const runBtn = document.querySelector('.run-btn');

let t0 = null;
runBtn.addEventListener('click', () => {
  t0 = performance.now();
});

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0b0c0f');
scene.fog = new THREE.Fog('#0b0c0f', 15, 36);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(5.69, 3.72, 12.58);
camera.lookAt(-2.33, 0.95, 1.72);

scene.add(new THREE.HemisphereLight(0x8892a4, 0x0c0d10, 0.5));
const key = new THREE.DirectionalLight(0xfff1e0, 1.6);
key.position.set(6, 9, 7);
scene.add(key);
const rim = new THREE.DirectionalLight(0x9fb6ff, 0.7);
rim.position.set(-7, 5, -6);
scene.add(rim);
const overhead = new THREE.PointLight(0xffe8cc, 90, 22, 2);
overhead.position.set(0, 4.4, 1.2);
scene.add(overhead);
const coolFill = new THREE.PointLight(0x9fb6ff, 26, 14, 2);
coolFill.position.set(-5, 2.5, -3);
scene.add(coolFill);

// --- Pit lane set -----------------------------------------------------------------------------
const asphalt = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.MeshStandardMaterial({ color: 0x131417, roughness: 0.94, metalness: 0.05 }));
asphalt.rotation.x = -Math.PI / 2;
scene.add(asphalt);

const lineMat = new THREE.MeshBasicMaterial({ color: 0xc9ccd2, transparent: true, opacity: 0.5 });
function pitLine(w, d, x, z) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), lineMat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, 0.013, z);
  scene.add(m);
}
pitLine(7.8, 0.14, 0, 2.7);
pitLine(7.8, 0.14, 0, -2.7);
pitLine(0.14, 5.5, 3.9, 0);
pitLine(0.14, 5.5, -3.9, 0);

function makeCanvasTexture(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  return new THREE.CanvasTexture(c);
}
const p1Tex = makeCanvasTexture(256, (g, s) => {
  g.fillStyle = 'rgba(215, 218, 222, 0.85)';
  g.font = `700 ${Math.round(s * 0.42)}px ui-monospace, Menlo, monospace`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('P1', s / 2, s / 2);
});
const p1 = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: p1Tex, transparent: true }));
p1.rotation.x = -Math.PI / 2;
p1.rotateZ(-0.7);
p1.position.set(3.0, 0.013, 1.55);
scene.add(p1);

const poolTex = makeCanvasTexture(256, (g, s) => {
  const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  gr.addColorStop(0, 'rgba(255, 184, 119, 0.55)');
  gr.addColorStop(1, 'rgba(255, 184, 119, 0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, s, s);
});
const pool = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
pool.rotation.x = -Math.PI / 2;
pool.position.y = 0.011;
scene.add(pool);

const wall = new THREE.Mesh(new THREE.PlaneGeometry(44, 12), new THREE.MeshStandardMaterial({ color: 0x14161b, roughness: 0.9 }));
wall.position.set(0, 5.9, -9);
scene.add(wall);
const stripTex = makeCanvasTexture(256, (g, s) => {
  const gr = g.createLinearGradient(0, 0, 0, s);
  gr.addColorStop(0, 'rgba(255, 176, 102, 0)');
  gr.addColorStop(0.5, 'rgba(255, 176, 102, 0.9)');
  gr.addColorStop(1, 'rgba(255, 176, 102, 0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, s, s);
});
const strip = new THREE.Mesh(new THREE.PlaneGeometry(26, 0.5), new THREE.MeshBasicMaterial({ map: stripTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.35 }));
strip.position.set(0, 3.6, -8.9);
scene.add(strip);

const glowTex = makeCanvasTexture(128, (g, s) => {
  const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  gr.addColorStop(0, 'rgba(255, 240, 214, 0.9)');
  gr.addColorStop(1, 'rgba(255, 240, 214, 0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, s, s);
});
[-1.9, 1.9].forEach((x) => {
  const bar = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.1, 0.55), new THREE.MeshStandardMaterial({ color: 0x2a2c31, emissive: 0xfff2dc, emissiveIntensity: 2.2 }));
  bar.position.set(x, 5.4, 0.6);
  scene.add(bar);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.3 }));
  glow.scale.setScalar(3.2);
  glow.position.set(x, 5.4, 0.6);
  scene.add(glow);
});

// Rubber marbles around the box.
let seed = 4711;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};
const marbleGeo = new THREE.SphereGeometry(1, 6, 5);
const marbles = new THREE.InstancedMesh(marbleGeo, new THREE.MeshStandardMaterial({ color: 0x1b1c20, roughness: 0.55, metalness: 0.1 }), 240);
const dummy = new THREE.Object3D();
for (let i = 0; i < 240; i++) {
  const a = rand() * Math.PI * 2;
  const d = 2.2 + rand() * 4.6;
  const s = 0.05 + rand() * 0.05;
  dummy.position.set(Math.cos(a) * d, s * 0.6, Math.sin(a) * d * 0.8);
  dummy.scale.set(s, s * 0.62, s);
  dummy.rotation.set(0, rand() * Math.PI, 0);
  dummy.updateMatrix();
  marbles.setMatrixAt(i, dummy.matrix);
}
marbles.instanceMatrix.needsUpdate = true;
marbles.frustumCulled = false;
scene.add(marbles);

// --- The car ----------------------------------------------------------------------------------
const carbon = new THREE.MeshStandardMaterial({ color: 0x15161a, metalness: 0.35, roughness: 0.5 });
const livery = new THREE.MeshStandardMaterial({ color: 0x2fd6c8, metalness: 0.2, roughness: 0.4 });
const tireMat = new THREE.MeshStandardMaterial({ color: 0x141518, roughness: 0.92 });
const rimMetal = new THREE.MeshStandardMaterial({ color: 0x8f939c, metalness: 1, roughness: 0.28 });
const discMat = new THREE.MeshStandardMaterial({ color: 0x2a1006, emissive: 0xff4400, emissiveIntensity: 2.45, roughness: 0.6 });

function box(parent, w, h, d, x, y, z, m) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

const car = new THREE.Group();
scene.add(car);
box(car, 4.4, 0.16, 1.6, -0.1, 0.62, 0, carbon);
box(car, 2.4, 0.5, 1.1, -0.2, 0.95, 0, carbon);
box(car, 1.7, 0.26, 0.62, 1.75, 0.82, 0, carbon);
box(car, 0.62, 0.05, 2.0, 2.95, 0.3, 0, livery);
box(car, 0.62, 0.22, 0.05, 2.95, 0.4, 1.0, carbon);
box(car, 0.62, 0.22, 0.05, 2.95, 0.4, -1.0, carbon);
box(car, 0.55, 0.06, 1.5, -2.7, 1.42, 0, carbon);
box(car, 0.55, 0.44, 0.05, -2.7, 1.3, 0.75, carbon);
box(car, 0.55, 0.44, 0.05, -2.7, 1.3, -0.75, carbon);
box(car, 0.08, 0.5, 0.08, -2.7, 1.1, 0, carbon);
box(car, 1.5, 0.36, 0.42, -0.9, 0.8, 0.78, carbon);
box(car, 1.5, 0.36, 0.42, -0.9, 0.8, -0.78, carbon);
box(car, 0.7, 0.36, 0.42, -1.35, 1.32, 0, carbon);
box(car, 2.4, 0.05, 1.12, -0.2, 1.22, 0, livery);
box(car, 1.7, 0.04, 0.5, 1.75, 0.96, 0, livery);
const halo = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.045, 8, 20, Math.PI), carbon);
halo.rotation.y = Math.PI / 2;
halo.position.set(0.35, 1.08, 0);
car.add(halo);
box(car, 0.05, 0.3, 0.05, 0.35, 0.95, 0, carbon);
box(car, 0.1, 0.14, 0.06, -2.95, 0.75, 0, new THREE.MeshStandardMaterial({ color: 0x330505, emissive: 0xff2020, emissiveIntensity: 1.4 }));

const HUBS = [
  new THREE.Vector3(1.72, 0.47, 0.98),
  new THREE.Vector3(-1.72, 0.47, 0.98),
  new THREE.Vector3(1.72, 0.47, -0.98),
  new THREE.Vector3(-1.72, 0.47, -0.98),
];
HUBS.forEach((h) => {
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.07, 20), discMat);
  disc.rotation.x = Math.PI / 2;
  disc.position.copy(h);
  car.add(disc);
});

function buildWheel() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.13, 14, 28), tireMat));
  g.add(new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.028, 6, 20), rimMetal));
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.26, 10), rimMetal);
  hub.rotation.x = Math.PI / 2;
  g.add(hub);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.045, 0.05), rimMetal);
    spoke.position.set(Math.cos(a) * 0.105, Math.sin(a) * 0.105, 0);
    spoke.rotation.z = a;
    g.add(spoke);
  }
  return g;
}

const LANDS = [
  new THREE.Vector3(3.5, 0.47, 2.75),
  new THREE.Vector3(-3.4, 0.47, 3.0),
  new THREE.Vector3(4.4, 0.47, 3.35),
  new THREE.Vector3(-4.4, 0.47, 3.55),
];
const CARTS = [
  new THREE.Vector3(2.3, 0.47, 3.6),
  new THREE.Vector3(-2.3, 0.47, 3.8),
  new THREE.Vector3(3.3, 0.47, 4.05),
  new THREE.Vector3(-3.4, 0.47, 4.2),
];
CARTS.forEach((p) => {
  box(scene, 0.4, 0.12, 0.5, p.x, 0.06, p.z, new THREE.MeshStandardMaterial({ color: 0x26282c, roughness: 0.6 }));
});

const UP = new THREE.Vector3(0, 1, 0);
const wheels = [];
for (let i = 0; i < 4; i++) {
  const oldWheel = buildWheel();
  scene.add(oldWheel);
  oldWheel.position.copy(HUBS[i]);
  const newWheel = buildWheel();
  scene.add(newWheel);
  newWheel.position.copy(CARTS[i]);
  const trail = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffb070, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  trail.scale.set(0.13, 1.4, 0.13);
  scene.add(trail);
  wheels.push({ kind: 'old', idx: i, group: oldWheel, hub: HUBS[i], land: LANDS[i], trail, prev: oldWheel.position.clone() });
  wheels.push({ kind: 'new', idx: i, group: newWheel, hub: HUBS[i], cart: CARTS[i], trail, prev: newWheel.position.clone() });
}

// --- The crew ---------------------------------------------------------------------------------
const darkSuit = new THREE.MeshStandardMaterial({ color: 0x1d1f24, roughness: 0.75 });
function buildCrew(color) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.5, 4, 10), new THREE.MeshStandardMaterial({ color, roughness: 0.72 }));
  body.position.y = 0.62;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), new THREE.MeshStandardMaterial({ color, roughness: 0.4 }));
  head.position.y = 1.06;
  const legs = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.28, 4, 8), darkSuit);
  legs.position.y = 0.2;
  g.add(body, head, legs);
  return g;
}
const crewDefs = [
  { x: 2.75, z: 1.8, c: 0x1f8f86 },
  { x: -2.75, z: 1.8, c: 0x1f8f86 },
  { x: 2.75, z: -1.8, c: 0x1f8f86 },
  { x: -2.75, z: -1.8, c: 0x1f8f86 },
  { x: 4.35, z: 0, c: 0xd97a2a },
  { x: -4.5, z: 0, c: 0xd97a2a },
  { x: 0.3, z: 1.95, c: 0x1f8f86 },
  { x: -0.3, z: -1.95, c: 0x1f8f86 },
  { x: 4.9, z: 1.25, c: 0xe8e4da },
  { x: -1.0, z: 3.1, c: 0xd97a2a },
  { x: 1.1, z: 3.1, c: 0xd97a2a },
];
const crew = crewDefs.map((d, i) => {
  const g = buildCrew(d.c);
  g.position.set(d.x, 0, d.z);
  scene.add(g);
  return { g, base: new THREE.Vector3(d.x, 0, d.z), dir: new THREE.Vector3(-d.x, 0, -d.z).normalize(), bob: i * 1.3 };
});

// Wheel guns.
const guns = HUBS.map((hub, i) => {
  const g = new THREE.Group();
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.26, 0.09), darkSuit);
  grip.position.set(0, -0.1, 0);
  g.add(grip);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.4, 8), rimMetal);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.set(0, 0.02, 0.22);
  g.add(shaft);
  const nozzle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.12), new THREE.MeshStandardMaterial({ color: 0xd97a2a, roughness: 0.4 }));
  nozzle.position.set(0, 0.02, 0.46);
  g.add(nozzle);
  scene.add(g);
  return { g, hub, out: new THREE.Vector3(Math.sign(hub.x), 0, Math.sign(hub.z)).normalize(), i };
});

// Jacks.
const jackMat = new THREE.MeshStandardMaterial({ color: 0x8f939c, metalness: 0.8, roughness: 0.35 });
const jacks = [
  { g: new THREE.Group(), x: 4.35, dir: 1 },
  { g: new THREE.Group(), x: -4.5, dir: -1 },
];
jacks.forEach((j) => {
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.07, 0.2), jackMat);
  arm.position.y = 0.5;
  j.g.add(arm);
  const lever = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.55, 0.09), jackMat);
  lever.position.set(0.35 * j.dir, 0.22, 0.12);
  lever.rotation.z = 0.4 * j.dir;
  j.g.add(lever);
  j.g.position.set(j.x + 1.2 * j.dir, 0, 0);
  scene.add(j.g);
});

// Lollipop sign.
const texHold = makeCanvasTexture(256, (g, s) => {
  g.fillStyle = '#a32b20';
  g.fillRect(0, 0, s, s);
  g.fillStyle = '#ffe9d8';
  g.font = `700 ${Math.round(s * 0.34)}px ui-monospace, Menlo, monospace`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('HOLD', s / 2, s / 2);
});
const texGo = makeCanvasTexture(256, (g, s) => {
  g.fillStyle = '#1e7d4f';
  g.fillRect(0, 0, s, s);
  g.fillStyle = '#eaffe9';
  g.font = `700 ${Math.round(s * 0.4)}px ui-monospace, Menlo, monospace`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('GO', s / 2, s / 2);
});
const lollipop = new THREE.Group();
const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.7, 8), jackMat);
pole.position.y = 0.85;
lollipop.add(pole);
const signMat = new THREE.MeshBasicMaterial({ map: texHold });
const sign = new THREE.Mesh(new THREE.CircleGeometry(0.36, 24), signMat);
sign.position.y = 1.75;
lollipop.add(sign);
lollipop.position.set(4.9, 0, 1.25);
lollipop.rotation.y = 0.25;
scene.add(lollipop);

// --- Sparks -----------------------------------------------------------------------------------
const SPARKS = 240;
const sparkGeo = new THREE.BufferGeometry();
const sparkPos = new Float32Array(SPARKS * 3).fill(-50);
sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
const sparkPts = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: 0xffd9a0, size: 0.06, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
sparkPts.frustumCulled = false;
scene.add(sparkPts);
const sparkPool = [];
for (let i = 0; i < SPARKS; i++) sparkPool.push({ life: 0, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0 });
let sparkCursor = 0;
function spawnSpark(x, y, z) {
  const s = sparkPool[sparkCursor++ % SPARKS];
  s.life = 0.3;
  s.x = x;
  s.y = y;
  s.z = z;
  s.vx = (Math.random() - 0.5) * 3;
  s.vy = Math.random() * 2.4 + 0.4;
  s.vz = (Math.random() - 0.5) * 3;
}

// --- Choreography -----------------------------------------------------------------------------
const seg = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a)));
const sm = (x) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};
const TMP = new THREE.Vector3();
const TMP2 = new THREE.Vector3();

function engaged(i, t) {
  const s1 = OFF_START + i * OFF_STAG;
  const s2 = ON_START + i * ON_STAG;
  return (t > s1 && t < s1 + 0.35) || (t > s2 && t < s2 + 0.35);
}

function wheelPose(w, t, carY) {
  const hubW = TMP.set(w.hub.x, w.hub.y + carY, w.hub.z);
  let flying = false;
  if (w.kind === 'old') {
    const s = OFF_START + w.idx * OFF_STAG;
    const p = seg(t, s, s + OFF_DUR);
    if (p <= 0) {
      w.group.position.copy(hubW);
      w.group.rotation.z = 0;
    } else if (p < 1) {
      w.group.position.lerpVectors(hubW, w.land, sm(p));
      w.group.position.y += Math.sin(p * Math.PI) * 1.5;
      w.group.rotation.z = p * 9;
      flying = true;
    } else {
      w.group.position.copy(w.land);
    }
  } else {
    const s = ON_START + w.idx * ON_STAG;
    const p = seg(t, s, s + ON_DUR);
    if (p <= 0) {
      w.group.position.copy(w.cart);
      w.group.rotation.z = 0;
    } else if (p < 1) {
      w.group.position.lerpVectors(w.cart, hubW, sm(p));
      w.group.position.y += Math.sin(p * Math.PI) * 1.3;
      w.group.rotation.z = p * 9;
      flying = true;
    } else {
      w.group.position.copy(hubW);
    }
  }
  return flying;
}

function updateStop(t, now, dt) {
  const pre = t < 0;
  let carY = 0.38 * (sm(seg(t, LIFT[0], LIFT[1])) - sm(seg(t, DROP[0], DROP[1])));
  const tb = t - DROP[1];
  if (tb > 0) carY += 0.09 * Math.exp(-6.5 * tb) * Math.abs(Math.sin(tb * 15));
  car.position.y = carY;

  discMat.emissiveIntensity = pre
    ? 2.45 * (0.94 + 0.06 * Math.sin(now * 2.2))
    : 0.25 + 2.2 * Math.exp(-Math.max(0, t) * BRAKE_DECAY);

  for (const w of wheels) {
    const flying = wheelPose(w, t, carY);
    if (flying && dt > 0.001) {
      TMP2.subVectors(w.group.position, w.prev);
      const speed = TMP2.length() / dt;
      if (speed > 0.5) {
        TMP2.divideScalar(speed);
        w.trail.position.copy(w.group.position).addScaledVector(TMP2, -0.85);
        w.trail.quaternion.setFromUnitVectors(UP, TMP2);
        w.trail.scale.set(0.13, Math.min(2.2, 0.4 + speed * 0.1), 0.13);
        w.trail.material.opacity = 0.38;
      }
    } else {
      w.trail.material.opacity = 0;
    }
    w.prev.copy(w.group.position);
  }

  const shift = 0.22 * (seg(t, 0.02, 0.4) - seg(t, 2.35, 3.2));
  for (const c of crew) {
    c.g.position.set(c.base.x + c.dir.x * shift, 0.02 * Math.sin(now * 2.1 + c.bob), c.base.z + c.dir.z * shift);
  }

  const raiseW = sm(seg(t, 0.05, GUNS_ON)) * (1 - sm(seg(t, 1.95, 2.3)));
  for (const gun of guns) {
    const hubY = gun.hub.y + carY;
    gun.g.position.set(gun.hub.x + gun.out.x * 0.85, 0.8 + (hubY + 0.1 - 0.8) * raiseW, gun.hub.z + gun.out.z * 0.85);
    gun.g.lookAt(TMP.set(gun.hub.x, hubY, gun.hub.z));
    if (!pre && engaged(gun.i, t)) {
      gun.g.rotateZ(0.06 * Math.sin(t * 70 + gun.i * 2.1));
      const tip = gun.g.localToWorld(TMP2.set(0, 0.02, 0.5));
      spawnSpark(tip.x, tip.y, tip.z);
      spawnSpark(tip.x, tip.y, tip.z);
    }
  }

  jacks.forEach((j) => {
    j.g.position.x = j.x + 1.2 * j.dir * (1 - seg(t, 0.02, 0.3));
    j.g.children[0].position.y = 0.5 + carY;
  });

  signMat.map = !pre && t >= RELEASE ? texGo : texHold;
  signMat.needsUpdate = true;
  sign.rotation.x = -0.6 * (1 - seg(t, RELEASE, RELEASE + 0.25));

  for (let i = 0; i < SPARKS; i++) {
    const s = sparkPool[i];
    if (s.life > 0) {
      s.life -= dt;
      s.vy -= 8.5 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      if (s.y < 0.02) {
        s.y = 0.02;
        s.vy *= -0.3;
      }
    } else {
      s.y = -50;
    }
    sparkPos[i * 3] = s.x;
    sparkPos[i * 3 + 1] = s.y;
    sparkPos[i * 3 + 2] = s.z;
  }
  sparkGeo.attributes.position.needsUpdate = true;

  clockEl.textContent = (pre ? 0 : Math.min(t, RELEASE)).toFixed(2);
  tempEl.textContent = String(Math.round(BRAKE_T0 * Math.exp(-Math.max(0, t) * BRAKE_DECAY)));
  statusEl.textContent = pre ? 'CREW READY — AWAITING GO' : t < RELEASE ? 'SWAP IN PROGRESS — 4 GUNS' : 'CAR RELEASED — CLEAR';
}

let prevNow = null;
function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = prevNow == null ? 0.016 : Math.min(0.1, (nowMs - prevNow) / 1000);
  prevNow = nowMs;
  const t = t0 == null ? -1 : (nowMs - t0) / 1000;
  updateStop(t, now, dt);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', onResize);

// Paint the ready state synchronously so the pre-click frame is never blank.
updateStop(-1, 0, 0.016);
renderer.render(scene, camera);
requestAnimationFrame(frame);
