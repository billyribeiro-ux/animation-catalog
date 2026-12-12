/**
 * Drag-strip pre-stage. The click arms the tree; every bulb, the squat, the tire wrinkle
 * and the run down the strip are read off the wall-clock time since that click, so the
 * pass always plays at race pace no matter what the frame rate is doing.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const AMBER_STEP = 0.1;    // seconds between successive amber bulbs
const GREEN_AT = 0.44;     // seconds after the click the green bulb fires
const LAUNCH_AT = 0.48;    // seconds after the click the car leaves the line
const THRUST = 85;         // launch acceleration, scene units / s^2
const VELOCITY_CAP = 42;   // top speed, scene units / s
const SQUAT = 0.075;       // radians the chassis pitches nose-up at the hit
const TIRE_SQUASH = 0.12;  // rear slick wrinkle at the hit, as a scale loss
const REARM_AT = 3.6;      // seconds after the click the stage resets
const HAZE_PLANES = 9;     // burnout fog billboards over the start line
// ---------------------------------------------------------------------------------------------

const stageEl = document.querySelector('.stage');
const stateEl = document.querySelector('[data-state]');
const speedEl = document.querySelector('[data-speed]');
const button = document.querySelector('.launch-btn');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
stageEl.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0a0908');
scene.fog = new THREE.Fog('#0a0908', 42, 128);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.05).texture;

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 240);
const CAM_POS = new THREE.Vector3(0.4, 2.3, -7.5);
const CAM_LOOK = new THREE.Vector3(0, 1.4, 10);
camera.position.copy(CAM_POS);

// --- shared canvas textures -------------------------------------------------------------------
function glowTexture(inner, mid) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.35, mid);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
function blobTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  for (let i = 5; i >= 1; i--) {
    const r = 16 + i * 11;
    g.fillStyle = `rgba(214, 206, 195, ${0.05 * (6 - i)})`;
    g.beginPath();
    g.arc(64 + Math.sin(i * 2.1) * 14, 64 + Math.cos(i * 1.7) * 10, r, 0, Math.PI * 2);
    g.fill();
  }
  const grad = g.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(222, 216, 206, 0.5)');
  grad.addColorStop(1, 'rgba(222, 216, 206, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
const GLOW_WHITE = glowTexture('rgba(255,244,214,0.95)', 'rgba(255,214,140,0.4)');
const GLOW_AMBER = glowTexture('rgba(255,176,55,0.95)', 'rgba(255,120,20,0.4)');
const GLOW_GREEN = glowTexture('rgba(120,255,140,0.95)', 'rgba(40,200,80,0.4)');
const GLOW_EXHAUST = glowTexture('rgba(255,240,200,1)', 'rgba(255,140,40,0.55)');
const GLOW_TAIL = glowTexture('rgba(255,60,40,0.9)', 'rgba(180,20,10,0.35)');
const HAZE_TEX = blobTexture();

// --- lights -----------------------------------------------------------------------------------
scene.add(new THREE.HemisphereLight(0x2a3240, 0x0b0a08, 0.5));
const moon = new THREE.DirectionalLight(0x8fa3c0, 0.55);
moon.position.set(-14, 18, -10);
scene.add(moon);

function floodlight(x, z, withLamp) {
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x2e3138, roughness: 0.7, metalness: 0.4 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 9, 10), poleMat);
  pole.position.set(x, 4.5, z);
  scene.add(pole);
  const head = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.5, 0.4),
    new THREE.MeshStandardMaterial({ color: 0x111214, emissive: 0xffe9c4, emissiveIntensity: 2.4 })
  );
  head.position.set(x, 9, z);
  head.lookAt(x * -0.2, 0, z + 4);
  scene.add(head);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: GLOW_WHITE, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.55, depthWrite: false, fog: false,
  }));
  halo.scale.setScalar(3.2);
  halo.position.copy(head.position);
  scene.add(halo);
  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(2.7, 8.6, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffdfae, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, fog: false,
    })
  );
  cone.position.set(x * 0.82, 5.2, z + 1.4);
  cone.lookAt(x * 0.4, 0, z + 5);
  cone.rotateX(Math.PI / 2);
  scene.add(cone);
  if (withLamp) {
    const spot = new THREE.SpotLight(0xffd9a3, 2600, 90, 0.6, 0.65, 2);
    spot.position.set(x, 8.8, z);
    spot.target.position.set(0, 0, z + 4);
    scene.add(spot, spot.target);
  }
}
floodlight(-5.8, 6, true);
floodlight(5.8, 6, false);
floodlight(-5.8, 28, true);
floodlight(5.8, 28, false);
floodlight(-5.8, 54, false);
floodlight(5.8, 54, false);
floodlight(-5.8, 84, false);
floodlight(5.8, 84, false);

// --- strip ------------------------------------------------------------------------------------
const asphalt = new THREE.Mesh(
  new THREE.PlaneGeometry(30, 180),
  new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.94 })
);
asphalt.rotation.x = -Math.PI / 2;
asphalt.position.set(0, 0, 52);
scene.add(asphalt);

for (const side of [-3.7, 3.7]) {
  const line = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.03, 130),
    new THREE.MeshStandardMaterial({ color: 0xcfcabb, roughness: 0.8 })
  );
  line.position.set(side, 0.015, 55);
  scene.add(line);
}
const dashes = new THREE.InstancedMesh(
  new THREE.BoxGeometry(0.16, 0.02, 2.4),
  new THREE.MeshStandardMaterial({ color: 0xd8c36a, roughness: 0.8 }),
  22
);
const dummy = new THREE.Object3D();
for (let i = 0; i < 22; i++) {
  dummy.position.set(0, 0.02, 6 + i * 5.4);
  dummy.updateMatrix();
  dashes.setMatrixAt(i, dummy.matrix);
}
scene.add(dashes);

// start-line checkerboard
const check = document.createElement('canvas');
check.width = 160; check.height = 40;
const cg = check.getContext('2d');
for (let x = 0; x < 8; x++) for (let y = 0; y < 2; y++) {
  cg.fillStyle = (x + y) % 2 ? '#d9d4c8' : '#191a1d';
  cg.fillRect(x * 20, y * 20, 20, 20);
}
const startLine = new THREE.Mesh(
  new THREE.PlaneGeometry(7.4, 1),
  new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(check), roughness: 0.85 })
);
startLine.rotation.x = -Math.PI / 2;
startLine.position.set(0, 0.02, 0.2);
scene.add(startLine);

for (const side of [-6.4, 6.4]) {
  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 1, 130),
    new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: 0.9 })
  );
  wall.position.set(side, 0.5, 55);
  scene.add(wall);
  const rail = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.16, 130),
    new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.4, metalness: 0.7 })
  );
  rail.position.set(side, 1.08, 55);
  scene.add(rail);
}

// --- christmas tree ---------------------------------------------------------------------------
const tree = new THREE.Group();
tree.position.set(2.1, 0, 0.9);
scene.add(tree);
const treeBoard = new THREE.Mesh(
  new THREE.BoxGeometry(0.56, 2.9, 0.24),
  new THREE.MeshStandardMaterial({ color: 0x17181c, roughness: 0.6, metalness: 0.4 })
);
treeBoard.position.y = 1.6;
tree.add(treeBoard);
const bulbs = { whites: [], ambers: [], green: null, red: null };
function bulb(kind, y) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0x14100c, roughness: 0.4, emissive: 0x000000 })
  );
  mesh.position.set(0, y, 0.14);
  tree.add(mesh);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: kind === 'white' ? GLOW_WHITE : kind === 'amber' ? GLOW_AMBER : GLOW_GREEN,
    blending: THREE.AdditiveBlending, transparent: true, opacity: 0.85, depthWrite: false, fog: false,
  }));
  halo.scale.setScalar(0.85);
  halo.position.copy(mesh.position);
  halo.visible = false;
  tree.add(halo);
  const slot = { mesh, halo };
  if (kind === 'white') bulbs.whites.push(slot);
  else if (kind === 'amber') bulbs.ambers.push(slot);
  else if (kind === 'green') bulbs.green = slot;
  else bulbs.red = slot;
}
bulb('white', 2.78); bulb('white', 2.54);
bulb('amber', 2.26); bulb('amber', 2.02); bulb('amber', 1.78);
bulb('green', 1.52); bulb('red', 1.26);
const treeStem = new THREE.Mesh(
  new THREE.CylinderGeometry(0.05, 0.07, 0.5, 8),
  new THREE.MeshStandardMaterial({ color: 0x2e3138, roughness: 0.7, metalness: 0.4 })
);
treeStem.position.y = 0.25;
tree.add(treeStem);

// --- dragster ---------------------------------------------------------------------------------
const chrome = new THREE.MeshStandardMaterial({ color: 0xd8dde6, metalness: 1, roughness: 0.14 });
const darkSteel = new THREE.MeshStandardMaterial({ color: 0x33383f, metalness: 0.9, roughness: 0.32 });
const tireMat = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.92 });
const amberTrim = new THREE.MeshStandardMaterial({ color: 0xff8a2a, metalness: 0.75, roughness: 0.3 });

const car = new THREE.Group();
car.position.set(0.3, 0, 0);
scene.add(car);
const body = new THREE.Group(); // pivots at the rear axle for the squat
body.position.set(0, 0, -2);
car.add(body);

const rail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.1, 4.6), chrome);
rail.position.set(-0.32, 0.42, 1.8);
body.add(rail);
const rail2 = rail.clone();
rail2.position.x = 0.32;
body.add(rail2);
const shell = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 2.6), chrome);
shell.position.set(0, 0.78, 1.4);
body.add(shell);
const nose = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.28, 1.5), chrome);
nose.position.set(0, 0.6, 3.35);
body.add(nose);
const canopy = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.34, 6, 12), darkSteel);
canopy.rotation.x = Math.PI / 2;
canopy.position.set(0, 1.06, 0.95);
body.add(canopy);
const engine = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.52, 0.85), darkSteel);
engine.position.set(0, 0.98, 0.08);
body.add(engine);
const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.24, 0.4), amberTrim);
scoop.position.set(0, 1.3, 0.14);
body.add(scoop);
const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.06, 2.2), amberTrim);
stripe.position.set(0, 0.99, 1.5);
body.add(stripe);
const wing = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.07, 0.52), chrome);
wing.position.set(0, 1.66, -0.9);
body.add(wing);
for (const x of [-0.55, 0.55]) {
  const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.7, 0.08), darkSteel);
  strut.position.set(x, 1.3, -0.9);
  body.add(strut);
}
for (const x of [-0.3, 0.3]) {
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 1.7), chrome);
  bar.position.set(x, 0.3, -1.2);
  body.add(bar);
}
const tailGlow = new THREE.Sprite(new THREE.SpriteMaterial({
  map: GLOW_TAIL, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.8, depthWrite: false, fog: false,
}));
tailGlow.scale.setScalar(0.7);
tailGlow.position.set(0, 0.5, -0.98);
body.add(tailGlow);

function wheel(radius, width, x, y, z) {
  const geo = new THREE.CylinderGeometry(radius, radius, width, 22);
  geo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(geo, tireMat);
  tire.position.set(x, y, z);
  car.add(tire);
  const hubGeo = new THREE.CylinderGeometry(radius * 0.45, radius * 0.45, width + 0.02, 14);
  hubGeo.rotateZ(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, chrome);
  hub.position.set(x, y, z);
  car.add(hub);
  return tire;
}
const frontL = wheel(0.3, 0.2, -0.62, 0.3, 2.1);
const frontR = wheel(0.3, 0.2, 0.62, 0.3, 2.1);
const rearL = wheel(0.66, 0.6, -0.74, 0.66, -2);
const rearR = wheel(0.66, 0.6, 0.74, 0.66, -2);

const exhaust = new THREE.Sprite(new THREE.SpriteMaterial({
  map: GLOW_EXHAUST, blending: THREE.AdditiveBlending, transparent: true, opacity: 0, depthWrite: false, fog: false,
}));
exhaust.position.set(0, 0.95, -2.5);
car.add(exhaust);

// --- burnout haze -----------------------------------------------------------------------------
const haze = [];
for (let i = 0; i < HAZE_PLANES; i++) {
  const mat = new THREE.MeshBasicMaterial({
    map: HAZE_TEX, transparent: true, opacity: 0, depthWrite: false, fog: false,
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 3.8), mat);
  const seed = i * 2.399;
  plane.position.set(Math.sin(seed) * 2.2, 1 + (i % 3) * 0.45, 0.6 + (i % 5) * 1.3);
  plane.lookAt(camera.position);
  scene.add(plane);
  haze.push({ plane, mat, seed, base: plane.position.clone() });
}

// --- the pass ---------------------------------------------------------------------------------
let clickT = null;
let hazeFade = 0;
button.addEventListener('click', () => {
  if (clickT === null) clickT = performance.now() / 1000;
});

function setBulb(slot, on) {
  slot.halo.visible = on;
  slot.mesh.material.emissiveIntensity = on ? 3 : 0;
  if (on) {
    const map = slot.halo.material.map;
    slot.mesh.material.emissive.set(
      map === GLOW_WHITE ? 0xffe9c4 : map === GLOW_AMBER ? 0xffa028 : 0x55e070
    );
  } else {
    slot.mesh.material.emissive.set(0x000000);
  }
}
function allBulbs(off) {
  bulbs.whites.forEach((s) => setBulb(s, !off));
  bulbs.ambers.forEach((s) => setBulb(s, !off));
  setBulb(bulbs.green, !off);
  setBulb(bulbs.red, false);
}
allBulbs(true);

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function renderFrame(now) {
  const time = now / 1000;
  const t = clickT === null ? -1 : time - clickT;

  if (clickT !== null && t > REARM_AT) {
    clickT = null;
    allBulbs(true);
    car.position.z = 0;
    body.rotation.x = 0;
    exhaust.material.opacity = 0;
    [rearL, rearR].forEach((w) => { w.scale.set(1, 1, 1); });
    stateEl.textContent = 'READY';
    speedEl.textContent = '000 MPH';
  }

  if (t >= 0) {
    const launched = t >= LAUNCH_AT;
    setBulb(bulbs.whites[0], true);
    setBulb(bulbs.whites[1], t > 0.05);
    bulbs.ambers.forEach((slot, i) => setBulb(slot, t > 0.12 + i * AMBER_STEP));
    setBulb(bulbs.green, t > GREEN_AT);

    if (launched) {
      const s = t - LAUNCH_AT;
      const v = Math.min(VELOCITY_CAP, THRUST * s);
      const capT = VELOCITY_CAP / THRUST;
      car.position.z = s < capT
        ? 0.5 * THRUST * s * s
        : 0.5 * THRUST * capT * capT + (s - capT) * VELOCITY_CAP;
      const squatRise = smooth(0, 0.3, s) * (1 - smooth(0.55, 1.1, s));
      body.rotation.x = -SQUAT * squatRise;
      const squash = smooth(0, 0.18, s) * (1 - smooth(0.4, 0.9, s));
      [rearL, rearR].forEach((w) => {
        w.scale.set(1 + 0.05 * squash, 1 - TIRE_SQUASH * squash, 1 + 0.05 * squash);
      });
      exhaust.material.opacity = Math.max(0, 1.0 * (1 - s / 1.1)) * (0.7 + 0.3 * Math.sin(time * 60));
      exhaust.scale.setScalar(0.9 + 0.8 * Math.sin(time * 47) * Math.sin(time * 31));
      const mph = Math.round(v * 5.4);
      speedEl.textContent = String(Math.min(330, mph)).padStart(3, '0') + ' MPH';
      stateEl.textContent = t > GREEN_AT ? 'LAUNCH' : 'GREEN';
    } else {
      stateEl.textContent = t > 0.12 ? 'AMBERS' : 'STAGED';
    }
  }

  const hazeTarget = clickT !== null && t > 0.35 && t < REARM_AT - 0.4 ? 1 : 0;
  hazeFade += (hazeTarget - hazeFade) * 0.05;
  haze.forEach((h) => {
    h.mat.opacity = hazeFade * (0.2 + 0.12 * Math.abs(Math.sin(h.seed)));
    h.plane.position.y = h.base.y + 0.18 * Math.sin(time * 0.4 + h.seed * 3);
    h.plane.position.x = h.base.x + 0.3 * Math.sin(time * 0.23 + h.seed);
  });

  camera.position.x = CAM_POS.x + Math.sin(time * 0.21) * 0.07;
  camera.position.y = CAM_POS.y + Math.sin(time * 0.17 + 1) * 0.04;
  camera.lookAt(CAM_LOOK);

  renderer.render(scene, camera);
}

renderer.setAnimationLoop((now) => renderFrame(now));
renderFrame(performance.now());

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
