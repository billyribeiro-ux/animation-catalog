// Solver for the frame-0 camera of gl.galaxy-collision-tidal-tails.
// Finds a camera position/target at scroll progress p=0 that renders both galaxy disks
// large (>= a third of the 720px frame height), clear of the caption panel, the readout
// and all viewport edges, while the original camera path is restored exactly at p=0.5.
// Pure math, no deps; mirrors three.js lookAt/Euler conventions.

const W = 1280, H = 720;
const F = (H / 2) / Math.tan((46 * Math.PI / 180) / 2); // ~848.1 px

const M = [0, 0.05, 0.5]; // midpoint of the two galaxy centers
const GAL = [
  { c: [-12, 0.8, -5], r: 5.6, tilt: [0.5, 0.15, 0.2] },
  { c: [12, -0.7, 6], r: 4.8, tilt: [0.45, 0.3, -0.2] },
];
const PANEL = [64, 325, 470, 677];   // caption panel rect (measured on preview-0)
const READOUT = [1035, 36, 1215, 100];
const EDGE = 60, UI_MARGIN = 10, PAIR_GAP = 12, MIN_H = 240, MIN_RATIO = 0.42;

// --- three.js conventions -----------------------------------------------------------------
function eulerXYZ(t) {
  const [cx, sx] = [Math.cos(t[0]), Math.sin(t[0])];
  const [cy, sy] = [Math.cos(t[1]), Math.sin(t[1])];
  const [cz, sz] = [Math.cos(t[2]), Math.sin(t[2])];
  // Matrix4.makeRotationFromEuler, order XYZ (column-major elements)
  return [
    cy * cz, sx * sz + cx * sz * sy, cx * sz - sx * sy * cz, 0,
    -cy * sz, cx * cz - sx * sy * sz, sx * cz + cx * sy * sz, 0,
    sy, -sx * cy, cx * cy, 0,
    0, 0, 0, 1,
  ];
}
function applyEuler(t, v) {
  const m = eulerXYZ(t);
  return [
    m[0] * v[0] + m[4] * v[1] + m[8] * v[2],
    m[1] * v[0] + m[5] * v[1] + m[9] * v[2],
    m[2] * v[0] + m[6] * v[1] + m[10] * v[2],
  ];
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a); return scale(a, 1 / l); };

function basis(cam, target) {
  const z = norm(sub(cam, target)); // camera backward
  let x = cross([0, 1, 0], z);
  const xl = Math.hypot(...x);
  x = scale(x, 1 / xl);
  const y = cross(z, x);
  return { x, y, z };
}
function project(P, cam, B) {
  const v = sub(P, cam);
  const zc = dot(v, B.z); // negative in front of the camera
  return [W / 2 + (F * dot(v, B.x)) / -zc, H / 2 - (F * dot(v, B.y)) / -zc];
}

const N = 192;
const RIMS = GAL.map((g) => {
  const pts = [];
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2;
    pts.push(applyEuler(g.tilt, [g.r * Math.cos(t), 0, g.r * Math.sin(t)]));
  }
  return pts;
});

function rimScreen(gi, cam, B) {
  return RIMS[gi].map((p) => project(add(p, GAL[gi].c), cam, B));
}

function aabbOf(pts) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const [x, y] of pts) {
    if (x < x0) x0 = x; if (x > x1) x1 = x;
    if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return [x0, y0, x1, y1];
}
function pointInPoly(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
// does the ellipse region intersect rect grown by m?
function hitsRect(pts, poly, rect, m) {
  const [rx0, ry0, rx1, ry1] = [rect[0] - m, rect[1] - m, rect[2] + m, rect[3] + m];
  for (const [x, y] of pts) if (x > rx0 && x < rx1 && y > ry0 && y < ry1) return true;
  for (const [cx, cy] of [[rx0, ry0], [rx1, ry0], [rx1, ry1], [rx0, ry1]])
    if (pointInPoly(cx, cy, poly)) return true;
  return false;
}

function evaluate(cam, target, detail = false) {
  const B = basis(cam, target);
  const rims = [rimScreen(0, cam, B), rimScreen(1, cam, B)];
  const boxes = rims.map(aabbOf);
  const out = { ok: true, why: '', score: -1e9, boxes, rims };
  const margins = [];
  for (let i = 0; i < 2; i++) {
    const [x0, y0, x1, y1] = boxes[i];
    const w = x1 - x0, h = y1 - y0;
    if (h < MIN_H) { out.ok = false; out.why = `galaxy ${i} height ${h | 0} < ${MIN_H}`; return out; }
    const ratio = h / w > 1 ? w / h : h / w; // roundness: keep spirals face-on enough
    if (ratio < MIN_RATIO) { out.ok = false; out.why = `galaxy ${i} too edge-on (${ratio.toFixed(2)})`; return out; }
    margins.push(x0 - EDGE, W - EDGE - x1, y0 - EDGE, H - EDGE - y1);
    if (hitsRect(rims[i], rims[i], PANEL, UI_MARGIN)) { out.ok = false; out.why = `galaxy ${i} hits panel`; return out; }
    if (hitsRect(rims[i], rims[i], READOUT, UI_MARGIN)) { out.ok = false; out.why = `galaxy ${i} hits readout`; return out; }
  }
  const d = Math.hypot(boxes[0][0] - boxes[1][0], boxes[0][1] - boxes[1][1]);
  if (d < (boxes[0][3] - boxes[0][1]) / 2 + (boxes[1][3] - boxes[1][1]) / 2 + PAIR_GAP) {
    out.ok = false; out.why = `disks overlap (${d | 0}px apart)`; return out;
  }
  const minMargin = Math.min(...margins);
  const minH = Math.min(boxes[0][3] - boxes[0][1], boxes[1][3] - boxes[1][1]);
  out.score = minH * 2 + minMargin * 3; // both matter; margins keep the result robust
  if (detail) out.minMargin = minMargin;
  return out;
}

// --- calibration: the original camera -------------------------------------------------------
const origCam0 = [-7.4, 14.2, 23], origTgt = [0, 0.2, 0];
{
  const B = basis(origCam0, origTgt);
  const ca = project(GAL[0].c, origCam0, B), cb = project(GAL[1].c, origCam0, B);
  const b0 = aabbOf(rimScreen(0, origCam0, B)), b1 = aabbOf(rimScreen(1, origCam0, B));
  console.log(`calibration: A core (${ca[0] | 0},${ca[1] | 0}) disk ${b0[2] - b0[0] | 0}x${b0[3] - b0[1] | 0}  B core (${cb[0] | 0},${cb[1] | 0}) disk ${b1[2] - b1[0] | 0}x${b1[3] - b1[1] | 0}`);
  console.log(`  A box [${b0.map((v) => v | 0).join(', ')}]  B box [${b1.map((v) => v | 0).join(', ')}]`);
}

// --- search ---------------------------------------------------------------------------------
function dirOf(theta, phi) {
  return [Math.cos(phi) * Math.cos(theta), Math.sin(phi), Math.cos(phi) * Math.sin(theta)];
}
let best = null;
const tryCfg = (cam, target, tag) => {
  if (dot(sub(cam, M), sub(cam, M)) < 22 * 22) return;
  const r = evaluate(cam, target, true);
  if (r.ok && (!best || r.score > best.r.score)) best = { cam: [...cam], target: [...target], r, tag };
};
const D2R = Math.PI / 180;
for (let rho = 26; rho <= 40; rho += 2)
  for (let th = 0; th < 360; th += 12)
    for (let ph = -15; ph <= 70; ph += 12)
      for (let ox = -5; ox <= 5; ox += 2.5)
        for (let oy = -3; oy <= 3; oy += 1.5)
          tryCfg(add(M, scale(dirOf(th * D2R, ph * D2R), rho)), add(M, [ox, oy, 0]));

console.log(`coarse best score ${best ? best.r.score.toFixed(1) : 'none'}`);
if (!best) { console.log('no feasible config found'); process.exit(1); }

// local refine: random perturbations with shrinking radius
let cur = best;
for (let radius = 3, iter = 0; iter < 4000; iter++) {
  if (iter % 800 === 799) radius = Math.max(0.05, radius / 2);
  const cam = add(cur.cam, [(Math.random() - 0.5) * radius, (Math.random() - 0.5) * radius, (Math.random() - 0.5) * radius]);
  const target = add(cur.target, [(Math.random() - 0.5) * radius * 0.6, (Math.random() - 0.5) * radius * 0.6, (Math.random() - 0.5) * radius * 0.6]);
  const r = evaluate(cam, target, true);
  if (r.ok && r.score >= cur.r.score) cur = { cam, target, r };
}
best = cur;

// --- report ---------------------------------------------------------------------------------
const { cam, target, r } = best;
const B = basis(cam, target);
const ca = project(GAL[0].c, cam, B), cb = project(GAL[1].c, cam, B);
console.log(`\nBEST  score ${r.score.toFixed(1)}  minMargin ${r.minMargin.toFixed(1)}px`);
console.log(`camera  position [${cam.map((v) => v.toFixed(2)).join(', ')}]`);
console.log(`camera  target   [${target.map((v) => v.toFixed(2)).join(', ')}]`);
console.log(`galaxy A core screen (${ca[0] | 0}, ${ca[1] | 0})  box [${r.boxes[0].map((v) => v | 0).join(', ')}]  size ${r.boxes[0][2] - r.boxes[0][0] | 0}x${r.boxes[0][3] - r.boxes[0][1] | 0}`);
console.log(`galaxy B core screen (${cb[0] | 0}, ${cb[1] | 0})  box [${r.boxes[1].map((v) => v | 0).join(', ')}]  size ${r.boxes[1][2] - r.boxes[1][0] | 0}x${r.boxes[1][3] - r.boxes[1][1] | 0}`);
console.log(`frame coverage: x ${r.boxes[0][0] | 0}..${Math.max(r.boxes[0][2], r.boxes[1][2]) | 0}, y ${Math.min(r.boxes[0][1], r.boxes[1][1]) | 0}..${Math.max(r.boxes[0][3], r.boxes[1][3]) | 0}`);

// sanity: blended path p in (0, 0.5) stays away from the cores
const blendW = (p) => { const t = Math.min(1, Math.max(0, p / 0.5)); return 1 - (t * t * (3 - 2 * t)); };
let minDist = 1e9;
for (let p = 0.02; p < 0.5; p += 0.02) {
  const w = blendW(p);
  const pos = [
    -7.4 + 8.6 * p + (cam[0] + 7.4) * w,
    14.2 - 4 * p + (cam[1] - 14.2) * w,
    23 - 6.2 * p + (cam[2] - 23) * w,
  ];
  for (const g of GAL) minDist = Math.min(minDist, Math.hypot(...sub(pos, g.c)));
}
console.log(`blend path: closest camera approach to a core ${minDist.toFixed(1)} world units (want > 12)`);
console.log(`offsets: pos (${(cam[0] + 7.4).toFixed(2)}, ${(cam[1] - 14.2).toFixed(2)}, ${(cam[2] - 23).toFixed(2)})  tgt (${(target[0] - 0).toFixed(2)}, ${(target[1] - 0.2).toFixed(2)}, ${(target[2] - 0).toFixed(2)})`);
