/**
 * Pantograph spark run. A trackside night shot of a tram whose pantograph rides a sagging
 * copper catenary. Scroll drives the distance travelled: masts, joints, sleepers and the
 * wire itself translate past a fixed camera, the shoe follows the local sag of the wire,
 * and when a joint passes the shoe a blue arc flashes, kicks the wire and lights the roof.
 * Every position is a pure function of scroll progress, so the captured stops are stable.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0;        // seconds the scene lags behind the scroll
const RUN = 24;           // world units travelled across the full scroll
const MAST = 16;          // mast spacing (world units)
const JOINT = 8;          // joint spacing on the contact wire
const JOINT_PHASE = 6.3;  // joint offset chosen so the flash lands at progress 0.5
const SHOE_X = 2.3;       // pantograph position along the tram
const WIRE_Y = 4.55;      // contact wire height at a mast
const SAG = 0.11;         // contact wire sag at mid-span
const MES_Y = 5.35;       // messenger wire height at a mast
const MES_SAG = 0.52;     // messenger sag at mid-span
const WIRE_LEN = 96;      // length of the wire geometry
const SPARK_WIDTH = 1.15; // joint distance over which the arc rises and falls
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const arcReadout = document.querySelector('[data-arc]');
const runReadout = document.querySelector('[data-run]');
const fill = document.querySelector('[data-fill]');

let seed = 23;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const mod = (a, n) => ((a % n) + n) % n;
const clamp01 = (v) => Math.min(1, Math.max(0, v));

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#06121a');
scene.fog = new THREE.Fog('#06121a', 22, 62);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(0, 2.4, 9.2);
camera.lookAt(0.15, 3.05, 0);

function radialTexture(stops, size = 128) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([o, col]) => grad.addColorStop(o, col));
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// --- Lights -----------------------------------------------------------------------------------
scene.add(new THREE.HemisphereLight('#1c3a46', '#05070a', 0.55));
const moon = new THREE.DirectionalLight('#9fd4e8', 0.85);
moon.position.set(-6, 10, 4);
scene.add(moon);
const interior = new THREE.PointLight('#ffb877', 26, 9, 2);
interior.position.set(0, 2.3, 1.6);
scene.add(interior);
const sparkLight = new THREE.PointLight('#7fb8ff', 0, 16, 2);
scene.add(sparkLight);

// --- Track, ground, backdrop ------------------------------------------------------------------
const groundTex = canvasTexture(256, 256, (g, w, h) => {
  g.fillStyle = '#0b1014';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9; i++) {
    const x = rnd() * w;
    const wd = 2 + rnd() * 5;
    const grad = g.createLinearGradient(0, 0, 0, h);
    const warm = rnd() > 0.5;
    grad.addColorStop(0, warm ? 'rgba(255,184,119,0.13)' : 'rgba(127,216,232,0.11)');
    grad.addColorStop(0.5, warm ? 'rgba(255,184,119,0.03)' : 'rgba(127,216,232,0.03)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(x, 0, wd, h);
  }
});
groundTex.repeat.set(14, 2);
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(160, 80),
  new THREE.MeshStandardMaterial({ map: groundTex, color: '#ffffff', roughness: 0.85, metalness: 0.1 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.set(0, 0, -6);
scene.add(ground);

const ballast = new THREE.Mesh(
  new THREE.BoxGeometry(130, 0.1, 3.2),
  new THREE.MeshStandardMaterial({ color: '#0e1216', roughness: 0.95 })
);
ballast.position.set(0, 0.0, 0);
scene.add(ballast);

const sleeperGeo = new THREE.BoxGeometry(2.3, 0.05, 0.55);
const sleeperMat = new THREE.MeshStandardMaterial({ color: '#171b20', roughness: 0.9 });
const SLEEPERS = 100;
const sleepers = new THREE.InstancedMesh(sleeperGeo, sleeperMat, SLEEPERS);
const dummy = new THREE.Object3D();
scene.add(sleepers);

const railMat = new THREE.MeshStandardMaterial({ color: '#5a6470', metalness: 0.55, roughness: 0.3 });
for (const z of [-0.75, 0.75]) {
  const rail = new THREE.Mesh(new THREE.BoxGeometry(130, 0.06, 0.09), railMat);
  rail.position.set(0, 0.09, z);
  scene.add(rail);
  const shine = new THREE.Mesh(
    new THREE.PlaneGeometry(130, 0.07),
    new THREE.MeshBasicMaterial({ color: '#5fc8d8', transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  shine.rotation.x = -Math.PI / 2;
  shine.position.set(0, 0.125, z);
  scene.add(shine);
}

const windowTex = canvasTexture(128, 256, (g, w, h) => {
  g.fillStyle = '#000000';
  g.fillRect(0, 0, w, h);
  const cols = ['#ffc27a', '#9fd8e8', '#ffe9c9'];
  for (let cx = 0; cx < 16; cx++) {
    for (let cy = 0; cy < 30; cy++) {
      if (rnd() < 0.16) {
        g.globalAlpha = 0.45 + rnd() * 0.55;
        g.fillStyle = cols[(rnd() * 3) | 0];
        g.fillRect(cx * 8 + 2, cy * 8 + 2, 4, 5);
      }
    }
  }
  g.globalAlpha = 1;
});
const buildingMat = new THREE.MeshStandardMaterial({ color: '#0a1116', roughness: 0.9, emissive: '#ffffff', emissiveMap: windowTex, emissiveIntensity: 0.55 });
const buildings = [];
const buildingBaseX = [];
[[-38, -34, 7, 13], [-27, -42, 6, 9], [-18, -30, 8, 15], [-11, -38, 5, 8], [-4, -27, 6, 11], [3, -35, 7, 14], [10, -29, 5, 7], [17, -40, 8, 12], [25, -32, 6, 10], [34, -44, 9, 16], [-45, -28, 6, 8], [44, -36, 7, 12]].forEach(([x, z, w, h]) => {
  const geo = new THREE.BoxGeometry(w, h, 3 + rnd() * 2);
  geo.translate(0, h / 2, 0);
  const b = new THREE.Mesh(geo, buildingMat);
  b.position.set(x, 0, z);
  scene.add(b);
  buildings.push(b);
  buildingBaseX.push(x);
});

const skyCount = 320;
const skyGeo = new THREE.BufferGeometry();
const skyPos = new Float32Array(skyCount * 3);
for (let i = 0; i < skyCount; i++) {
  skyPos[i * 3] = (rnd() * 2 - 1) * 80;
  skyPos[i * 3 + 1] = 12 + rnd() * 40;
  skyPos[i * 3 + 2] = -30 - rnd() * 30;
}
skyGeo.setAttribute('position', new THREE.BufferAttribute(skyPos, 3));
scene.add(new THREE.Points(skyGeo, new THREE.PointsMaterial({ size: 1.8, sizeAttenuation: false, color: '#8fa8bc', transparent: true, opacity: 0.7, depthWrite: false })));

// --- The tram (fixed; the world moves past it) ------------------------------------------------
const tram = new THREE.Group();
const bodyMat = new THREE.MeshStandardMaterial({ color: '#1d232b', roughness: 0.5, metalness: 0.2 });
const body = new THREE.Mesh(new THREE.BoxGeometry(10.4, 2.3, 2.2), bodyMat);
body.position.y = 2.05;
tram.add(body);
const skirt = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.7, 2.0), new THREE.MeshStandardMaterial({ color: '#10151a', roughness: 0.8 }));
skirt.position.y = 1.0;
tram.add(skirt);
const roof = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.16, 2.0), new THREE.MeshStandardMaterial({ color: '#262e36', roughness: 0.55, metalness: 0.3 }));
roof.position.y = 3.28;
tram.add(roof);
const winTex = canvasTexture(512, 64, (g, w, h) => {
  g.fillStyle = '#000000';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i++) {
    const x = 14 + i * 62;
    g.fillStyle = i % 3 === 1 ? '#e8b87f' : '#ffcf9a';
    g.globalAlpha = 0.75 + rnd() * 0.25;
    g.beginPath();
    if (g.roundRect) g.roundRect(x, 14, 44, 36, 5);
    else g.rect(x, 14, 44, 36);
    g.fill();
  }
  g.globalAlpha = 1;
});
const band = new THREE.Mesh(
  new THREE.BoxGeometry(5.2, 0.72, 2.24),
  new THREE.MeshStandardMaterial({ color: '#101418', emissive: '#ffc98c', emissiveMap: winTex, emissiveIntensity: 1.5, roughness: 0.4 })
);
band.position.set(2.35, 2.45, 0);
tram.add(band);
const stripe = new THREE.Mesh(new THREE.BoxGeometry(10.42, 0.1, 2.24), new THREE.MeshStandardMaterial({ color: '#2e6e6e', roughness: 0.5 }));
stripe.position.y = 1.75;
tram.add(stripe);
for (const dx of [-2.9, 2.9]) {
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.9, 2.26), new THREE.MeshStandardMaterial({ color: '#161b22', roughness: 0.6 }));
  door.position.set(dx, 1.95, 0);
  tram.add(door);
}
const screen = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.1, 1.9), new THREE.MeshStandardMaterial({ color: '#0b0f13', roughness: 0.2, metalness: 0.4 }));
screen.position.set(-5.23, 2.5, 0);
tram.add(screen);
const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.18, 0.5), new THREE.MeshStandardMaterial({ color: '#fff1d0', emissive: '#ffd9a0', emissiveIntensity: 2.2 }));
lamp.position.set(-5.26, 1.35, 0);
tram.add(lamp);
const texHeadGlow = radialTexture([
  [0, 'rgba(255,236,200,1)'],
  [0.3, 'rgba(255,205,140,0.55)'],
  [1, 'rgba(255,190,110,0)'],
]);
const headGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: texHeadGlow, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
headGlow.position.set(-5.45, 1.35, 0);
headGlow.scale.set(1.6, 1.6, 1);
tram.add(headGlow);
scene.add(tram);

// --- Catenary: messenger + contact wire + droppers + joints, all in one shifting group --------
const contactYLocal = (x) => WIRE_Y - SAG * (0.5 - 0.5 * Math.cos((2 * Math.PI * x) / MAST));
const mesYLocal = (x) => MES_Y - MES_SAG * (0.5 - 0.5 * Math.cos((2 * Math.PI * x) / MAST));

class WirePath extends THREE.Curve {
  constructor(fn) {
    super();
    this.fn = fn;
  }
  getPoint(t, target = new THREE.Vector3()) {
    const x = -WIRE_LEN / 2 + t * WIRE_LEN;
    return target.set(x, this.fn(x), 0);
  }
}

const wireGroup = new THREE.Group();
scene.add(wireGroup);

const contactGeo = new THREE.TubeGeometry(new WirePath(contactYLocal), 480, 0.035, 5, false);
const contactBase = contactGeo.attributes.position.array.slice();
const contact = new THREE.Mesh(contactGeo, new THREE.MeshBasicMaterial({ color: '#d19255' }));
wireGroup.add(contact);

const messenger = new THREE.Mesh(
  new THREE.TubeGeometry(new WirePath(mesYLocal), 480, 0.05, 5, false),
  new THREE.MeshBasicMaterial({ color: '#8a5c33' })
);
wireGroup.add(messenger);

const DROPPERS = 24;
const droppers = new THREE.InstancedMesh(
  new THREE.BoxGeometry(0.024, 1, 0.024),
  new THREE.MeshBasicMaterial({ color: '#6e4a28' }),
  DROPPERS
);
for (let i = 0; i < DROPPERS; i++) {
  const x = -WIRE_LEN / 2 + 2 + i * 4;
  const top = mesYLocal(x);
  const bot = contactYLocal(x);
  dummy.position.set(x, (top + bot) / 2, 0);
  dummy.scale.set(1, top - bot, 1);
  dummy.rotation.set(0, 0, 0);
  dummy.updateMatrix();
  droppers.setMatrixAt(i, dummy.matrix);
}
dummy.scale.set(1, 1, 1);
wireGroup.add(droppers);

const JOINTS = 12;
const joints = new THREE.InstancedMesh(
  new THREE.BoxGeometry(0.14, 0.11, 0.14),
  new THREE.MeshBasicMaterial({ color: '#e0b070' }),
  JOINTS
);
for (let i = 0; i < JOINTS; i++) {
  const x = -JOINT * 6 + i * JOINT + JOINT_PHASE;
  dummy.position.set(x, contactYLocal(x), 0);
  dummy.updateMatrix();
  joints.setMatrixAt(i, dummy.matrix);
}
wireGroup.add(joints);

// --- Masts ------------------------------------------------------------------------------------
const mastMat = new THREE.MeshStandardMaterial({ color: '#313a42', roughness: 0.5, metalness: 0.55 });
const upVec = new THREE.Vector3(0, 1, 0);
const tmpDir = new THREE.Vector3();
function setCyl(mesh, a, b) {
  mesh.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  tmpDir.subVectors(b, a);
  const len = tmpDir.length() || 0.001;
  mesh.scale.set(1, len, 1);
  mesh.quaternion.setFromUnitVectors(upVec, tmpDir.normalize());
}
function buildMast() {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.095, 6.6, 8), mastMat);
  pole.position.set(0, 3.3, -3.3);
  g.add(pole);
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.24, 0.4), mastMat);
  base.position.set(0, 0.12, -3.3);
  g.add(base);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 6), mastMat);
  setCyl(arm, new THREE.Vector3(0, MES_Y, -3.3), new THREE.Vector3(0, MES_Y, -0.05));
  g.add(arm);
  const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 6), mastMat);
  setCyl(brace, new THREE.Vector3(0, 4.1, -3.3), new THREE.Vector3(0, MES_Y - 0.05, -0.7));
  g.add(brace);
  const steady = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1, 5), mastMat);
  setCyl(steady, new THREE.Vector3(0, MES_Y, 0), new THREE.Vector3(0, WIRE_Y, 0));
  g.add(steady);
  return g;
}
const MAST_COUNT = 7;
const masts = [];
for (let k = 0; k < MAST_COUNT; k++) {
  const m = buildMast();
  scene.add(m);
  masts.push(m);
}

// --- Pantograph -------------------------------------------------------------------------------
const pantoMat = new THREE.MeshStandardMaterial({ color: '#4d5964', roughness: 0.4, metalness: 0.5 });
const copperMat = new THREE.MeshStandardMaterial({ color: '#d89a55', roughness: 0.35, metalness: 0.6 });
const B0_Y = 3.52;
for (const z of [-0.55, 0.55]) {
  const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.16, 8), new THREE.MeshStandardMaterial({ color: '#5a4a3a', roughness: 0.6 }));
  ins.position.set(SHOE_X - 0.25, 3.4, z);
  tram.add(ins);
}
const baseBar = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.07, 1.25), pantoMat);
baseBar.position.set(SHOE_X - 0.25, 3.5, 0);
tram.add(baseBar);

const armGeoLower = new THREE.CylinderGeometry(0.04, 0.04, 1, 6);
const armGeoUpper = new THREE.CylinderGeometry(0.028, 0.028, 1, 6);
const arms = [];
for (const z of [-0.45, 0.45]) {
  const lower = new THREE.Mesh(armGeoLower, pantoMat);
  const upper = new THREE.Mesh(armGeoUpper, pantoMat);
  scene.add(lower, upper);
  arms.push({ lower, upper, z });
}
const headGroup = new THREE.Group();
const headBar = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.05, 0.2), pantoMat);
headGroup.add(headBar);
for (const z of [-0.06, 0.06]) {
  const strip = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.028, 0.045), copperMat);
  strip.position.set(0, 0.039, z);
  headGroup.add(strip);
}
scene.add(headGroup);

// --- Spark ------------------------------------------------------------------------------------
const texSpark = radialTexture([
  [0, 'rgba(255,255,255,1)'],
  [0.2, 'rgba(210,235,255,0.9)'],
  [0.5, 'rgba(110,180,255,0.35)'],
  [1, 'rgba(80,140,255,0)'],
]);
const sparkSprite = new THREE.Sprite(
  new THREE.SpriteMaterial({ map: texSpark, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
);
sparkSprite.scale.set(1, 1, 1);
scene.add(sparkSprite);
const arcStreak = new THREE.Sprite(
  new THREE.SpriteMaterial({ map: texSpark, color: '#9fd0ff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
);
scene.add(arcStreak);

const SPARK_PTS = 26;
const sparkGeo = new THREE.BufferGeometry();
const sparkPos = new Float32Array(SPARK_PTS * 3);
sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
const spDirs = [];
const spReach = [];
for (let i = 0; i < SPARK_PTS; i++) {
  const a = rnd() * Math.PI * 2;
  const up = 0.35 + rnd() * 0.9;
  spDirs.push(new THREE.Vector3(Math.cos(a) * 0.55 + 0.5, up, Math.sin(a) * 0.35).normalize());
  spReach.push(0.25 + rnd() * 1.9);
}
const sparkPts = new THREE.Points(
  sparkGeo,
  new THREE.PointsMaterial({ color: '#cfe6ff', size: 0.05, sizeAttenuation: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
);
scene.add(sparkPts);

// --- Per-stop state ---------------------------------------------------------------------------
const lastEnv = { v: 0 };
const knee = new THREE.Vector3();
const topP = new THREE.Vector3();
const baseP = new THREE.Vector3(SHOE_X, B0_Y, 0);

function updateWave(dmod, env2, amp) {
  const pos = contactGeo.attributes.position.array;
  const count = contactGeo.attributes.position.count;
  const shift = -dmod;
  for (let i = 0; i < count; i++) {
    const j = i * 3;
    const dx = contactBase[j] + shift - SHOE_X;
    pos[j + 1] = contactBase[j + 1] + amp * Math.cos(dx * 2.2) * Math.exp(-Math.abs(dx) / 2.6);
  }
  contactGeo.attributes.position.needsUpdate = true;
}

function applyProgress(p) {
  const d = RUN * clamp01(p);
  const dmod = mod(d, MAST);
  wireGroup.position.x = -dmod;

  for (let k = 0; k < MAST_COUNT; k++) {
    masts[k].position.x = mod(k * MAST + 8 - d, MAST_COUNT * MAST) - (MAST_COUNT * MAST) / 2;
  }
  for (let i = 0; i < SLEEPERS; i++) {
    dummy.position.set(mod(i * 1.2 + 60 - d, 120) - 60, 0.045, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    sleepers.setMatrixAt(i, dummy.matrix);
  }
  sleepers.instanceMatrix.needsUpdate = true;
  for (let i = 0; i < buildings.length; i++) {
    buildings[i].position.x = buildingBaseX[i] - d;
  }

  // Spark: how close the nearest joint is to the shoe.
  const du = mod(SHOE_X - JOINT_PHASE + dmod, JOINT);
  const dist = Math.min(du, JOINT - du);
  const spark = Math.exp(-(dist * dist) / (SPARK_WIDTH * SPARK_WIDTH));
  const env2 = Math.exp(-(dist * dist) / 6.76);

  const wireYAtShoe = contactYLocal(SHOE_X + dmod) + 0.15 * env2;
  const shoeY = wireYAtShoe - 0.075;
  headGroup.position.set(SHOE_X, shoeY, 0);
  topP.set(SHOE_X, shoeY, 0);
  knee.set(SHOE_X - 0.85, (B0_Y + shoeY) / 2 + 0.42, 0);
  for (const a of arms) {
    baseP.set(SHOE_X, B0_Y, a.z);
    setCyl(a.lower, baseP, knee);
    topP.set(SHOE_X, shoeY, a.z);
    setCyl(a.upper, knee, topP);
    topP.set(SHOE_X, shoeY, 0);
  }

  sparkSprite.position.set(SHOE_X, shoeY + 0.08, 0);
  sparkSprite.material.opacity = spark;
  const ss = 0.5 + 2.4 * spark;
  sparkSprite.scale.set(ss, ss, 1);
  arcStreak.position.set(SHOE_X + 0.2, shoeY + 0.12, 0);
  arcStreak.material.opacity = spark * 0.8;
  arcStreak.scale.set(0.5 + 3.6 * spark, 0.26 + 0.7 * spark, 1);
  sparkLight.position.set(SHOE_X, shoeY + 0.35, 0.4);
  sparkLight.intensity = 340 * spark;

  for (let i = 0; i < SPARK_PTS; i++) {
    const t = spReach[i] * spark;
    sparkPos[i * 3] = SHOE_X + spDirs[i].x * t;
    sparkPos[i * 3 + 1] = shoeY + 0.08 + spDirs[i].y * t;
    sparkPos[i * 3 + 2] = spDirs[i].z * t;
  }
  sparkGeo.attributes.position.needsUpdate = true;
  sparkPts.material.opacity = 0.85 * spark;

  if (env2 > 0.004 || lastEnv.v > 0.004) updateWave(dmod, env2, 0.15 * env2);
  lastEnv.v = env2;

  arcReadout.textContent = (spark * 2.6).toFixed(2) + ' kA';
  runReadout.textContent = String(Math.round(d * 12.5)).padStart(3, '0') + ' m';
  fill.style.transform = 'scaleX(' + clamp01(p).toFixed(4) + ')';
}

const move = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  defaults: { duration: 1 },
});
timeline.to(move, { progress: 1, ease: 'none' }, 0);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

applyProgress(0);
renderer.render(scene, camera);

let lastP = -1;
function frame() {
  if (Math.abs(move.progress - lastP) > 0.00035) {
    lastP = move.progress;
    applyProgress(lastP);
  }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
