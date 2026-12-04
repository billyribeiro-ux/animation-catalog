/**
 * Delaunay mesh breathe. Drifting vertices are retriangulated every frame with a
 * Bowyer–Watson pass; each facet shades from a four-stop gradient keyed to its centroid and
 * a slow travelling band, while the whole field swells and releases on a breath cycle. The
 * triangulation visibly snaps between neighbouring vertices as the points wander.
 */

// --- Tunables ---------------------------------------------------------------------------------
const POINTS = 118; // drifting interior vertices
const BREATHE = 0.055; // fraction of the frame radius the mesh swells at the peak
const BREATHE_PERIOD = 9; // seconds for one full swell and release
const DRIFT = 16; // pixels a vertex wanders around its anchor
const BAND_SPEED = 0.45; // radians per second the shading band travels
const WARMUP = 2.6; // seconds of age the field starts with
const BG = '#0b0e16';
const SHADING = [ // four-stop gradient, low facets to high
  [26, 33, 56],
  [23, 97, 104],
  [224, 146, 64],
  [243, 236, 219],
];
// ---------------------------------------------------------------------------------------------

const LEVELS = 32; // quantised shading palette, string-cached once
const PALETTE = [];
for (let i = 0; i < LEVELS; i++) {
  const t = (i / (LEVELS - 1)) * (SHADING.length - 1);
  const k = Math.min(SHADING.length - 2, Math.floor(t));
  const f = t - k;
  const mix = (j) => Math.round(SHADING[k][j] + (SHADING[k + 1][j] - SHADING[k][j]) * f);
  PALETTE.push(`rgb(${mix(0)},${mix(1)},${mix(2)})`);
}

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const readout = document.querySelector('[data-readout]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;

// Deterministic scatter so every visit arranges the same field.
let state = 41;
const random = () => {
  state = (state * 16807) % 2147483647;
  return state / 2147483647;
};

// Interior vertices keep their anchors as frame fractions, so a resize re-seats them.
const points = [];
for (let i = 0; i < POINTS; i++) {
  points.push({
    fx: 0.06 + random() * 0.88,
    fy: 0.08 + random() * 0.84,
    f1: 0.12 + random() * 0.3,
    f2: 0.12 + random() * 0.3,
    p1: random() * Math.PI * 2,
    p2: random() * Math.PI * 2,
    x: 0,
    y: 0,
  });
}
// Pinned vertices in a ring just outside the frame keep facets over the corners.
const ring = [];
const STEP = 8;
for (let i = 0; i <= STEP; i++) {
  const f = i / STEP;
  ring.push({ fx: -0.035, fy: f, x: 0, y: 0 });
  ring.push({ fx: 1.035, fy: f, x: 0, y: 0 });
  ring.push({ fx: f, fy: -0.055, x: 0, y: 0 });
  ring.push({ fx: f, fy: 1.055, x: 0, y: 0 });
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  for (const p of ring) {
    p.x = p.fx * width;
    p.y = p.fy * height;
  }
}

function makeTriangle(pts, a, b, c) {
  const ax = pts[a].x;
  const ay = pts[a].y;
  const bx = pts[b].x;
  const by = pts[b].y;
  const cx = pts[c].x;
  const cy = pts[c].y;
  let d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
  if (Math.abs(d) < 1e-9) d = 1e-9;
  const a2 = ax * ax + ay * ay;
  const b2 = bx * bx + by * by;
  const c2 = cx * cx + cy * cy;
  const ux = (a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / d;
  const uy = (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / d;
  const ex = ax - ux;
  const ey = ay - uy;
  return { a, b, c, cx: ux, cy: uy, r2: ex * ex + ey * ey, bad: false };
}

function noteEdge(map, a, b) {
  const key = a < b ? a * 4096 + b : b * 4096 + a;
  const edge = map.get(key);
  if (edge) edge.n += 1;
  else map.set(key, { a, b, n: 1 });
}

// Bowyer–Watson: insert every point, drop the triangles whose circumcircle it breaks, and
// re-stitch along the boundary edges those triangles left behind.
function triangulate(pts, minX, minY, maxX, maxY) {
  const count = pts.length;
  const dmax = Math.max(maxX - minX, maxY - minY) * 10;
  const midx = (minX + maxX) / 2;
  const midy = (minY + maxY) / 2;
  const s0 = count;
  const s1 = count + 1;
  const s2 = count + 2;
  pts.push({ x: midx - dmax, y: midy - dmax }, { x: midx, y: midy + dmax }, { x: midx + dmax, y: midy - dmax });
  let tris = [makeTriangle(pts, s0, s1, s2)];
  for (let i = 0; i < count; i++) {
    const px = pts[i].x;
    const py = pts[i].y;
    for (const tri of tris) {
      const ox = px - tri.cx;
      const oy = py - tri.cy;
      tri.bad = ox * ox + oy * oy < tri.r2 - 0.5;
    }
    const polygon = new Map();
    for (const tri of tris) {
      if (!tri.bad) continue;
      noteEdge(polygon, tri.a, tri.b);
      noteEdge(polygon, tri.b, tri.c);
      noteEdge(polygon, tri.c, tri.a);
    }
    tris = tris.filter((tri) => !tri.bad);
    for (const edge of polygon.values()) {
      if (edge.n === 1) tris.push(makeTriangle(pts, edge.a, edge.b, i));
    }
  }
  return tris.filter((tri) => tri.a < count && tri.b < count && tri.c < count);
}

function render(time) {
  const cx = width / 2;
  const cy = height / 2;
  const phase = (Math.PI * 2 * time) / BREATHE_PERIOD;
  const breathe = 1 + BREATHE * Math.sin(phase);
  for (const p of points) {
    const ax = p.fx * width + Math.cos(time * p.f1 + p.p1) * DRIFT;
    const ay = p.fy * height + Math.sin(time * p.f2 + p.p2) * DRIFT;
    p.x = cx + (ax - cx) * breathe;
    p.y = cy + (ay - cy) * breathe;
  }

  const all = points.concat(ring);
  const tris = triangulate(all, -80, -80, width + 80, height + 80);

  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, width, height);

  for (const tri of tris) {
    const a = all[tri.a];
    const b = all[tri.b];
    const c = all[tri.c];
    const gx = (a.x + b.x + c.x) / 3;
    const gy = (a.y + b.y + c.y) / 3;
    let v = 0.5 + 0.5 * Math.sin(gy * 0.008 + gx * 0.003 + time * BAND_SPEED);
    v *= 0.72 + 0.28 * Math.cos(gx * 0.0042 - time * BAND_SPEED * 0.6 + gy * 0.002);
    const idx = Math.max(0, Math.min(LEVELS - 1, Math.round(v * (LEVELS - 1))));
    ctx.fillStyle = PALETTE[idx];
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.closePath();
    ctx.fill();
  }

  ctx.beginPath();
  for (const tri of tris) {
    const a = all[tri.a];
    const b = all[tri.b];
    const c = all[tri.c];
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.closePath();
  }
  ctx.strokeStyle = 'rgba(233, 240, 244, 0.07)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = 'rgba(243, 238, 226, 0.85)';
  for (const p of points) ctx.fillRect(p.x - 1.1, p.y - 1.1, 2.2, 2.2);

  readout.textContent = `TRIANGLES ${String(tris.length).padStart(3, '0')} · VERTICES ${String(all.length).padStart(3, '0')} · BREATH ${String(Math.round((Math.sin(phase) + 1) * 50)).padStart(3, '0')}%`;
}

function frame(now) {
  render(now / 1000 + WARMUP);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
render(WARMUP);
requestAnimationFrame(frame);
