/**
 * Tesla coil arc discharge. The topload discharges to nearby copper rods: each arc is a
 * midpoint-displacement channel with side branches, written into one additive LineSegments
 * buffer and regenerated every frame while it lives, which is what gives the flicker. A
 * periodic surge forces every target to strike at once.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const CHANNEL_POINTS = 33; // points along the main channel (5 displacement iterations)
const ROUGHNESS = 0.17; // channel jitter as a fraction of the strike distance
const BRANCHES = 3; // side branches per arc
const HOLD = [0.12, 0.42]; // seconds an arc stays alive
const GAP = [0.1, 0.6]; // seconds between re-strikes at one target
const SURGE_EVERY = 5.5; // seconds between all-target surges
const SURGE_LEN = 1.2; // seconds a surge lasts
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readoutGap = document.querySelector('[data-gap]');
const readoutStrikes = document.querySelector('[data-strikes]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(DPR);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#120d09');
scene.fog = new THREE.FogExp2('#120d09', 0.055);

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 50);
camera.position.set(0.4, 1.9, 7.2);
camera.lookAt(-0.2, 1.15, 0);

// Workshop floor.
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(12, 48),
  new THREE.MeshStandardMaterial({ color: 0x1a120a, roughness: 0.9, metalness: 0.05 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

scene.add(new THREE.HemisphereLight(0x4a4038, 0x0d0906, 0.8));
const key = new THREE.DirectionalLight(0xffd9ac, 0.7);
key.position.set(3, 6, 4);
scene.add(key);

// --- the coil -----------------------------------------------------------------------------------
const coil = new THREE.Group();
coil.position.set(-1.8, 0, 0);
scene.add(coil);

const wood = new THREE.MeshStandardMaterial({ color: 0x2a1a0c, roughness: 0.8 });
const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.4, 1.5), wood);
plinth.position.y = 0.2;
coil.add(plinth);

// Secondary winding: a striped canvas texture over a cylinder.
const windCanvas = document.createElement('canvas');
windCanvas.width = 64;
windCanvas.height = 256;
const wctx = windCanvas.getContext('2d');
for (let y = 0; y < 256; y += 4) {
  wctx.fillStyle = (y / 4) % 2 === 0 ? '#7a4418' : '#1d1006';
  wctx.fillRect(0, y, 64, 4);
}
const windTex = new THREE.CanvasTexture(windCanvas);
windTex.colorSpace = THREE.SRGBColorSpace;
windTex.wrapS = THREE.RepeatWrapping;
windTex.repeat.set(3, 1);
const secondary = new THREE.Mesh(
  new THREE.CylinderGeometry(0.42, 0.42, 1.55, 24),
  new THREE.MeshStandardMaterial({ map: windTex, roughness: 0.55, metalness: 0.3 })
);
secondary.position.y = 1.18;
coil.add(secondary);

const topload = new THREE.Mesh(
  new THREE.TorusGeometry(0.8, 0.24, 20, 48),
  new THREE.MeshStandardMaterial({ color: 0xc8ccd4, metalness: 1, roughness: 0.22 })
);
topload.rotation.x = Math.PI / 2;
topload.position.y = 2.2;
coil.add(topload);
const TOPLOAD_CENTER = new THREE.Vector3(-1.8, 2.2, 0);

function radialTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(210, 226, 255, 0.85)');
  grad.addColorStop(0.35, 'rgba(150, 180, 255, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const corona = new THREE.Sprite(
  new THREE.SpriteMaterial({ map: radialTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })
);
corona.scale.setScalar(3);
corona.position.copy(TOPLOAD_CENTER);
scene.add(corona);

// --- the targets ---------------------------------------------------------------------------------
const copper = new THREE.MeshStandardMaterial({ color: 0xb0703c, metalness: 0.9, roughness: 0.35 });
const targetSpots = [
  [1.6, -0.75],
  [2.1, 0.65],
  [1.0, 1.55],
];
const targets = targetSpots.map(([x, z]) => {
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 1.2, 12), copper);
  rod.position.set(x, 0.6, z);
  scene.add(rod);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), copper);
  cap.position.set(x, 1.22, z);
  scene.add(cap);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.12, 16), wood);
  base.position.set(x, 0.06, z);
  scene.add(base);
  const light = new THREE.PointLight(0x9fc4ff, 0, 6, 2);
  light.position.set(x, 1.3, z);
  scene.add(light);
  return { tip: new THREE.Vector3(x, 1.22, z), light, lit: false, until: 0, nextAt: Math.random() * 1.2 };
});

// --- the arc buffer --------------------------------------------------------------------------------
const MAX_SEGS = 1600;
const arcGeo = new THREE.BufferGeometry();
const arcPos = new Float32Array(MAX_SEGS * 2 * 3);
const arcCol = new Float32Array(MAX_SEGS * 2 * 3);
arcGeo.setAttribute('position', new THREE.BufferAttribute(arcPos, 3).setUsage(THREE.DynamicDrawUsage));
arcGeo.setAttribute('color', new THREE.BufferAttribute(arcCol, 3).setUsage(THREE.DynamicDrawUsage));
const arcs = new THREE.LineSegments(
  arcGeo,
  new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
);
arcs.frustumCulled = false;
scene.add(arcs);

let segCount = 0;
const CORE = new THREE.Color('#eef4ff');
const TIP = new THREE.Color('#7ab0ff');
const tmpColor = new THREE.Color();

function writeSegment(ax, ay, az, bx, by, bz, u, dim) {
  if (segCount >= MAX_SEGS) return;
  const i = segCount * 6;
  arcPos[i] = ax; arcPos[i + 1] = ay; arcPos[i + 2] = az;
  arcPos[i + 3] = bx; arcPos[i + 4] = by; arcPos[i + 5] = bz;
  tmpColor.copy(CORE).lerp(TIP, u).multiplyScalar(dim);
  arcCol[i] = tmpColor.r; arcCol[i + 1] = tmpColor.g; arcCol[i + 2] = tmpColor.b;
  arcCol[i + 3] = tmpColor.r; arcCol[i + 4] = tmpColor.g; arcCol[i + 5] = tmpColor.b;
  segCount++;
}

// Midpoint displacement: subdivide until the channel has CHANNEL_POINTS points.
function jaggedChannel(a, b, out) {
  out.length = 0;
  out.push(a.clone(), b.clone());
  const dist = a.distanceTo(b);
  for (let iter = 0; iter < 5; iter++) {
    const next = [];
    const scale = ROUGHNESS * dist * Math.pow(0.55, iter);
    for (let i = 0; i < out.length - 1; i++) {
      const p = out[i];
      const q = out[i + 1];
      const m = p.clone().add(q).multiplyScalar(0.5);
      m.x += (Math.random() * 2 - 1) * scale;
      m.y += (Math.random() * 2 - 1) * scale;
      m.z += (Math.random() * 2 - 1) * scale;
      next.push(p, m);
    }
    next.push(out[out.length - 1]);
    out = next;
  }
  return out;
}

function drawArc(sourceA, targetB) {
  const pts = jaggedChannel(sourceA, targetB, []);
  const n = pts.length;
  for (let i = 0; i < n - 1; i++) {
    const u = i / (n - 1);
    const flick = 0.55 + Math.random() * 0.45;
    writeSegment(pts[i].x, pts[i].y, pts[i].z, pts[i + 1].x, pts[i + 1].y, pts[i + 1].z, u, flick);
  }
  // side branches
  for (let k = 0; k < BRANCHES; k++) {
    const idx = Math.floor((0.25 + Math.random() * 0.55) * (n - 1));
    const start = pts[idx];
    const dirB = start.clone().sub(sourceA).normalize();
    const end = start
      .clone()
      .addScaledVector(dirB, 0.35 + Math.random() * 0.5)
      .add(
        new THREE.Vector3(
          (Math.random() * 2 - 1) * 0.5,
          (Math.random() * 2 - 1) * 0.4,
          (Math.random() * 2 - 1) * 0.5
        )
      );
    const branch = jaggedChannel(start, end, []);
    for (let i = 0; i < branch.length - 1; i++) {
      const u = idx / (n - 1);
      writeSegment(branch[i].x, branch[i].y, branch[i].z, branch[i + 1].x, branch[i + 1].y, branch[i + 1].z, u, 0.3 + Math.random() * 0.25);
    }
  }
}

// --- strike scheduling -------------------------------------------------------------------------------
let surgeUntil = -1;
let nextSurge = SURGE_EVERY;
let strikesInSecond = 0;
let secondMark = 0;

function scheduleStrikes(t) {
  if (t >= nextSurge) {
    surgeUntil = t + SURGE_LEN;
    nextSurge = t + SURGE_EVERY + Math.random() * 2;
  }
  const surge = t < surgeUntil;
  let live = 0;
  for (const tgt of targets) {
    if (!tgt.lit && t >= tgt.nextAt) {
      tgt.lit = true;
      tgt.until = t + HOLD[0] + Math.random() * (HOLD[1] - HOLD[0]);
      tgt.holdSurge = surge;
      strikesInSecond++;
    }
    if (tgt.lit && (t >= tgt.until && !tgt.holdSurge)) {
      tgt.lit = false;
      const gap = surge ? 0.05 : GAP[0] + Math.random() * (GAP[1] - GAP[0]);
      tgt.nextAt = t + gap;
    }
    if (tgt.lit && tgt.holdSurge && !surge) {
      tgt.lit = false;
      tgt.nextAt = t + GAP[0];
    }
    if (tgt.lit) live++;
  }
  if (t - secondMark > 1) {
    secondMark = t;
    readoutStrikes.textContent = String(strikesInSecond).padStart(2, '0');
    strikesInSecond = 0;
  }
  return live;
}

const strikeA = new THREE.Vector3();

function frame(now) {
  const t = now / 1000;
  const live = scheduleStrikes(t);

  segCount = 0;
  for (const tgt of targets) {
    if (!tgt.lit) {
      tgt.light.intensity = 0;
      continue;
    }
    // the arc leaves the topload rim at a slowly drifting point
    const a = t * 1.7 + tgt.tip.x * 2.3;
    strikeA.set(
      TOPLOAD_CENTER.x + Math.cos(a) * 0.98,
      TOPLOAD_CENTER.y + 0.12,
      TOPLOAD_CENTER.z + Math.sin(a) * 0.98
    );
    drawArc(strikeA, tgt.tip);
    tgt.light.intensity = 50 * (0.35 + Math.random() * 0.65);
  }
  arcGeo.setDrawRange(0, segCount * 2);
  arcGeo.getAttribute('position').needsUpdate = true;
  arcGeo.getAttribute('color').needsUpdate = true;

  const pulse = 0.7 + Math.sin(t * 22) * 0.2 + (t < surgeUntil ? 0.5 : 0);
  corona.scale.setScalar(2.6 + pulse * 0.7);
  corona.material.opacity = 0.5 + pulse * 0.35;
  topload.rotation.z = t * 0.3;

  renderer.render(scene, camera);
  readoutGap.textContent = (2.6 + Math.sin(t * 0.8) * 0.5).toFixed(1) + ' cm';
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

renderer.render(scene, camera); // one synchronous frame before the loop starts
requestAnimationFrame(frame);
