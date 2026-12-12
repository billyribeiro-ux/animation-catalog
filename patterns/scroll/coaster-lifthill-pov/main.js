/**
 * POV roller coaster scrubbed along a true track spline. The camera sits 1.7 m above a
 * Catmull-Rom curve, rolled to the bank angle at every station of the scroll: station brake
 * run, chain-lift crest with the park far below, then a banked helix with wind streaks and a
 * live G-meter. Ties, rails, chain dogs and supports are all placed on the same banked
 * frames, so every still feels fast.
 */

import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 620;      // scroll range, viewport heights
const RIDER_H = 1.7;       // eye height above the track, metres
const TIE_COUNT = 460;     // banked ties along the whole spline
const CHAIN_COUNT = 70;    // chain dogs on the lift hill
const FOV_DEG = 78;        // POV field of view
const STREAKS = 30;        // wind-line budget for the speed overlay
const BANK_MAX = -46;      // sustained bank through the helix, degrees
// ---------------------------------------------------------------------------------------------

function evalKeys(keys, u) {
  if (u <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [a, va] = keys[i];
    const [b, vb] = keys[i + 1];
    if (u <= b) return va + (vb - va) * ((u - a) / (b - a));
  }
  return keys[keys.length - 1][1];
}
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

const stage = document.querySelector('.stage');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xdfe9ee, 90, 620);
const camera = new THREE.PerspectiveCamera(FOV_DEG, window.innerWidth / window.innerHeight, 0.1, 1600);

// Sky dome with a warm horizon band.
const skyCanvas = document.createElement('canvas');
skyCanvas.width = 16;
skyCanvas.height = 256;
const sctx = skyCanvas.getContext('2d');
const grad = sctx.createLinearGradient(0, 0, 0, 256);
grad.addColorStop(0, '#7fa8c4');
grad.addColorStop(0.55, '#dfe9ee');
grad.addColorStop(0.8, '#f2e4cd');
grad.addColorStop(1, '#e8d9c2');
sctx.fillStyle = grad;
sctx.fillRect(0, 0, 16, 256);
scene.add(new THREE.Mesh(
  new THREE.SphereGeometry(760, 20, 14),
  new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(skyCanvas), side: THREE.BackSide, fog: false })
));

// --- The spline: station, chain lift, crest, first drop, turn, 300-degree helix ---------------
const pts = [
  [0, 2.2, -46], [0, 2.2, -30], [0, 2.2, -14], [0, 2.2, -2],
  [0, 6, 14], [0, 12, 30], [0, 19, 46], [0, 26, 60], [0, 33, 74], [0, 39, 88], [0, 41, 96], [0, 41.5, 102],
  [0, 36, 112], [0, 24, 124], [0, 10, 136], [0, 4.2, 148],
  [-7, 4.6, 158], [-14, 4.8, 166],
].map((p) => new THREE.Vector3(...p));
const helixCentre = new THREE.Vector3(-26, 4.6, 184);
let helixMid = new THREE.Vector3();
for (let a = -60; a <= 240; a += 20) {
  const rad = (a * Math.PI) / 180;
  const p = new THREE.Vector3(
    helixCentre.x + Math.cos(rad) * 15,
    4.8 - ((a + 60) / 300) * 1.2,
    helixCentre.z + Math.sin(rad) * 15
  );
  pts.push(p);
  if (a === 120) helixMid.copy(p);
}
const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
curve.arcLengthDivisions = 1200;
curve.getLength();

// Landmarks as arc-length fractions, found by scanning the spline once.
const SAMPLES = 700;
const samples = [];
for (let i = 0; i <= SAMPLES; i++) samples.push(curve.getPointAt(i / SAMPLES));
const uOf = (x, y, z) => {
  let best = 0;
  let bd = Infinity;
  for (let i = 0; i <= SAMPLES; i++) {
    const p = samples[i];
    const d = (p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2;
    if (d < bd) { bd = d; best = i / SAMPLES; }
  }
  return best;
};
const uSta = uOf(0, 2.2, -14);
const uCrest = uOf(0, 41.5, 102);
const uPlunge = uOf(0, 24, 124);
const uDrop = uOf(0, 4.2, 148);
const uTurn = uOf(-14, 4.8, 166);
const uMidLift = uOf(0, 26, 60);
const uHel = uOf(helixMid.x, helixMid.y, helixMid.z);

const SCROLL_MAP = [
  [0, Math.max(0.012, uSta - 0.02)],
  [0.5, uCrest],
  [1, Math.min(0.985, uHel)],
];
function uFromScroll(p) {
  if (p <= 0) return SCROLL_MAP[0][1];
  for (let i = 0; i < SCROLL_MAP.length - 1; i++) {
    const [a, ua] = SCROLL_MAP[i];
    const [b, ub] = SCROLL_MAP[i + 1];
    if (p <= b) {
      let t = (p - a) / (b - a);
      t = t * t * (3 - 2 * t);
      return ua + (ub - ua) * t;
    }
  }
  return SCROLL_MAP[SCROLL_MAP.length - 1][1];
}

const D2R = Math.PI / 180;
const ROLL_KEYS = [[0, 0], [uSta, 0], [uOf(0, 36, 112), -4], [uDrop, -32], [uTurn, -44], [uHel, BANK_MAX], [1, BANK_MAX]];
const SPEED_KEYS = [[0, 3], [uSta, 4], [uMidLift, 8], [uCrest, 6], [uPlunge, 76], [uDrop, 97], [uHel, 88], [1, 84]];
const G_KEYS = [[0, 0.2], [uSta, 0.2], [uCrest, 0.4], [uPlunge, 2.1], [uDrop, 1.5], [uHel, 3.9], [1, 3.7]];

// Banked frame at any arc-length fraction.
const UP = new THREE.Vector3(0, 1, 0);
function frame(u) {
  const uu = Math.max(0.001, Math.min(0.999, u));
  const P = curve.getPointAt(uu);
  const T = curve.getTangentAt(uu).normalize();
  const side = new THREE.Vector3().crossVectors(UP, T).normalize();
  const up0 = new THREE.Vector3().crossVectors(T, side).normalize();
  const r = evalKeys(ROLL_KEYS, uu) * D2R;
  const cos = Math.cos(r);
  const sin = Math.sin(r);
  const up = up0.clone().multiplyScalar(cos).addScaledVector(side, sin);
  const sd = side.clone().multiplyScalar(cos).addScaledVector(up0, -sin);
  return { P, T, up, sd };
}

const tmpM = new THREE.Object3D();
const basis = new THREE.Matrix4();

// Banked ties.
const ties = new THREE.InstancedMesh(
  new THREE.BoxGeometry(2.6, 0.12, 0.55),
  new THREE.MeshStandardMaterial({ color: 0x4a453e, roughness: 0.85 }),
  TIE_COUNT
);
for (let i = 0; i < TIE_COUNT; i++) {
  const f = frame(i / TIE_COUNT);
  tmpM.position.copy(f.P);
  tmpM.scale.setScalar(1);
  tmpM.rotation.set(0, 0, 0);
  basis.makeBasis(f.sd, f.up, f.T);
  tmpM.quaternion.setFromRotationMatrix(basis);
  tmpM.updateMatrix();
  ties.setMatrixAt(i, tmpM.matrix);
}
scene.add(ties);

// Rails, offset on the same banked frames.
const railMat = new THREE.MeshStandardMaterial({ color: 0x9aa4ac, metalness: 0.65, roughness: 0.35 });
for (const sgn of [-1, 1]) {
  const rp = [];
  for (let i = 0; i <= 420; i++) {
    const f = frame(i / 420);
    rp.push(f.P.clone().addScaledVector(f.sd, sgn * 1.1).addScaledVector(f.up, 0.16));
  }
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rp), 560, 0.09, 6), railMat));
}

// Chain dogs on the lift hill.
const chain = new THREE.InstancedMesh(
  new THREE.BoxGeometry(0.16, 0.16, 0.62),
  new THREE.MeshStandardMaterial({ color: 0xc9a24a, roughness: 0.5, metalness: 0.3 }),
  CHAIN_COUNT
);
for (let i = 0; i < CHAIN_COUNT; i++) {
  const f = frame(lerp(uSta, uCrest - 0.01, i / (CHAIN_COUNT - 1)));
  tmpM.position.copy(f.P).addScaledVector(f.up, -0.32);
  basis.makeBasis(f.sd, f.up, f.T);
  tmpM.quaternion.setFromRotationMatrix(basis);
  tmpM.updateMatrix();
  chain.setMatrixAt(i, tmpM.matrix);
}
scene.add(chain);

// Station: platform, canopy roof, posts, brake fins.
const stationMat = new THREE.MeshStandardMaterial({ color: 0x454f58, roughness: 0.7 });
const roofMat = new THREE.MeshStandardMaterial({ color: 0x3d4750, roughness: 0.6, emissive: 0x12171b });
function stationBox(w, h, d, mat, sOff, uOff, aOff) {
  const f = frame(uSta + aOff);
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.copy(f.P).addScaledVector(f.sd, sOff).addScaledVector(f.up, uOff);
  basis.makeBasis(f.sd, f.up, f.T);
  m.quaternion.setFromRotationMatrix(basis);
  scene.add(m);
}
stationBox(3.4, 0.6, 34, stationMat, -2.9, -0.75, 0);
stationBox(8.6, 0.28, 30, roofMat, 0, 5.6, 0);
for (const s of [-3.9, 3.9]) for (const a of [-14, -4.5, 5, 14]) stationBox(0.3, 4.8, 0.3, stationMat, s, 2.4, a);
for (const s of [-1.45, 1.45]) for (let k = -12; k <= 12; k += 4) stationBox(0.18, 0.5, 1.4, stationMat, s, -0.12, k);

// Support columns under high track.
const supportMat = new THREE.MeshStandardMaterial({ color: 0x79808a, roughness: 0.6 });
for (let i = 0; i < TIE_COUNT; i += 5) {
  const f = frame(i / TIE_COUNT);
  if (f.P.y > 3.2 && f.P.y < 45) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.42, f.P.y, 0.42), supportMat);
    m.position.set(f.P.x, f.P.y / 2, f.P.z);
    scene.add(m);
  }
}

// Ground and park props.
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1000, 1000), new THREE.MeshStandardMaterial({ color: 0x334038, roughness: 1 }));
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.06;
scene.add(ground);

let bseed = 5;
const brand = () => { bseed = (bseed * 16807) % 2147483647; return bseed / 2147483647; };
const nearTrack = (x, z) => {
  for (let i = 0; i < samples.length; i += 12) {
    const p = samples[i];
    if ((p.x - x) ** 2 + (p.z - z) ** 2 < 110) return true;
  }
  return false;
};
const buildings = new THREE.InstancedMesh(
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.MeshStandardMaterial({ color: 0x4d5f66, roughness: 0.9 }),
  70
);
let placed = 0;
while (placed < 70) {
  const x = -150 + brand() * 240;
  const z = -80 + brand() * 340;
  if (nearTrack(x, z)) continue;
  const h = 3 + brand() * 12;
  tmpM.position.set(x, h / 2, z);
  tmpM.rotation.set(0, brand() * Math.PI, 0);
  tmpM.scale.set(4 + brand() * 6, h, 4 + brand() * 6);
  tmpM.updateMatrix();
  buildings.setMatrixAt(placed++, tmpM.matrix);
}
scene.add(buildings);

const trees = new THREE.InstancedMesh(
  new THREE.ConeGeometry(1.6, 5.5, 6),
  new THREE.MeshStandardMaterial({ color: 0x3d5a42, roughness: 1 }),
  240
);
placed = 0;
while (placed < 240) {
  const x = -160 + brand() * 260;
  const z = -90 + brand() * 360;
  if (nearTrack(x, z)) continue;
  const s = 0.7 + brand() * 0.9;
  tmpM.position.set(x, 2.75 * s, z);
  tmpM.rotation.set(0, brand() * Math.PI, 0);
  tmpM.scale.setScalar(s);
  tmpM.updateMatrix();
  trees.setMatrixAt(placed++, tmpM.matrix);
}
scene.add(trees);

scene.add(new THREE.HemisphereLight(0xdfeaf2, 0x35413a, 1.15));
const sun = new THREE.DirectionalLight(0xffe8cf, 1.15);
sun.position.set(90, 140, 30);
scene.add(sun);

// --- Wind-line overlay ------------------------------------------------------------------------
const sc = document.querySelector('[data-streaks]');
const lineCtx = sc.getContext('2d');
function sizeStreaks() {
  sc.width = window.innerWidth;
  sc.height = window.innerHeight;
}
sizeStreaks();
function frac(v) { return v - Math.floor(v); }
function drawStreaks(t, spd) {
  const sNorm = clamp01((spd - 18) / 80);
  lineCtx.clearRect(0, 0, sc.width, sc.height);
  if (sNorm <= 0.02) return;
  const cx = sc.width / 2;
  const cy = sc.height / 2;
  const R = Math.hypot(cx, cy);
  const n = Math.round(10 + STREAKS * sNorm);
  for (let i = 0; i < n; i++) {
    const r1 = frac(Math.sin(i * 127.1) * 43758.5);
    const r2 = frac(Math.sin(i * 311.7) * 12543.8);
    const r3 = frac(Math.sin(i * 74.7) * 9621.5);
    const ang = r1 * Math.PI * 2;
    const travel = (t * (160 + 620 * sNorm) + r3 * 900) % (R * 0.75);
    const r0 = R * (0.3 + 0.34 * r2) + travel;
    const len = (26 + 170 * sNorm) * (0.4 + 0.6 * r3);
    const alpha = sNorm * 0.62 * Math.max(0, 1 - r0 / (R * 1.02)) * (0.35 + 0.65 * r2);
    if (alpha <= 0.01) continue;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    lineCtx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
    lineCtx.lineWidth = 1 + r3 * 1.6;
    lineCtx.beginPath();
    lineCtx.moveTo(cx + ca * r0, cy + sa * r0);
    lineCtx.lineTo(cx + ca * (r0 + len), cy + sa * (r0 + len));
    lineCtx.stroke();
  }
}

// --- HUD and captions -------------------------------------------------------------------------
const spdEl = document.querySelector('[data-spd]');
const gEl = document.querySelector('[data-g]');
const arcEl = document.querySelector('[data-arc]');
const bankEl = document.querySelector('[data-bank]');
const ARC_LEN = 126;
function updateHUD(u) {
  spdEl.textContent = Math.round(evalKeys(SPEED_KEYS, u));
  const g = evalKeys(G_KEYS, u);
  gEl.textContent = g.toFixed(1);
  arcEl.style.strokeDashoffset = (ARC_LEN * (1 - Math.min(g, 5) / 5)).toFixed(1);
  bankEl.textContent = `${Math.round(evalKeys(ROLL_KEYS, u))}\u00B0`;
}

const caps = [...document.querySelectorAll('[data-cap]')];
const CAP_WINDOWS = [[-1, -0.5, 0.26, 0.34], [0.42, 0.48, 0.56, 0.63], [0.74, 0.8, 2, 3]];
function win(p, a, b, c, d) {
  if (p <= a || p >= d) return 0;
  if (p < b) return (p - a) / (b - a);
  if (p <= c) return 1;
  return 1 - (p - c) / (d - c);
}
function updateCaps(p) {
  caps.forEach((el, i) => {
    const o = win(p, ...CAP_WINDOWS[i]);
    el.style.opacity = o.toFixed(3);
    el.style.transform = `translateY(${((1 - o) * 16).toFixed(1)}px)`;
    el.style.visibility = o > 0.01 ? 'visible' : 'hidden';
  });
}

document.querySelector('[data-track]').style.height = TRACK_VH + 'vh';

function progress() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? clamp01(window.scrollY / max) : 0;
}

const lookPt = new THREE.Vector3();
function updateCamera(u) {
  const f = frame(u);
  const f2 = frame(Math.min(u + 0.018, 0.999));
  camera.position.copy(f.P).addScaledVector(f.up, RIDER_H);
  camera.up.copy(f.up);
  lookPt.copy(f2.P).addScaledVector(f.up, RIDER_H * 0.92);
  camera.lookAt(lookPt);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  sizeStreaks();
});

function frameLoop(nowMs) {
  const t = nowMs / 1000;
  const p = progress();
  const u = uFromScroll(p);
  updateCamera(u);
  renderer.render(scene, camera);
  drawStreaks(t, evalKeys(SPEED_KEYS, u));
  updateHUD(u);
  updateCaps(p);
  requestAnimationFrame(frameLoop);
}
updateCamera(uFromScroll(0));
renderer.render(scene, camera);
requestAnimationFrame(frameLoop);
