/**
 * Plan morph. One city block, redrawn under scroll through three survey eras.
 * Every footprint and lane is stored three times in normalized site coordinates
 * and lerped between eras, so walls slide to their new lines while the outgoing
 * plan lingers beneath the incoming one as ghost linework. The era stamp and the
 * street names swap as the survey moves.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1; // seconds the drawing lags behind the scroll
const MORPH_A = [0.06, 0.44]; // progress window: medieval → Georgian
const MORPH_B = [0.56, 0.94]; // progress window: Georgian → modern
const GHOST_A = 0.15; // alpha of the medieval ghost plan
const GHOST_B = 0.18; // alpha of the Georgian ghost plan
const SLOTS = 16; // footprint slots shared by all three plans
const SEED = 7;
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stage = document.querySelector('.stage');
const pctEl = document.querySelector('[data-pct]');
const fillEl = document.querySelector('[data-fill]');
const nameEl = document.querySelector('[data-era-name]');
const numEl = document.querySelector('[data-era-num]');
const streetEl = document.querySelector('[data-street]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let PX = 0;
let PY = 0;
let PW = 1;
let PH = 1;

let seed = SEED;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const smooth = (t) => {
  t = Math.min(1, Math.max(0, t));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

function bez(ctrl, t) {
  const [p0, p1, p2, p3] = ctrl;
  const u = 1 - t;
  return [
    u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
    u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
  ];
}
function bezTan(ctrl, t) {
  const [p0, p1, p2, p3] = ctrl;
  const u = 1 - t;
  return Math.atan2(
    3 * u * u * (p1[1] - p0[1]) + 6 * u * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1]),
    3 * u * u * (p1[0] - p0[0]) + 6 * u * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0]),
  );
}

// Rectangle perimeter sampled to eight points, rotated about its centre, corners jittered.
function rect8(x, y, w, h, rot = 0, jit = 0) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const pts = [
    [x, y], [x + w / 2, y], [x + w, y],
    [x + w, y + h / 2], [x + w, y + h], [x + w / 2, y + h],
    [x, y + h], [x, y + h / 2],
  ];
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  return pts.map(([px, py]) => {
    let dx = px - cx;
    let dy = py - cy;
    if (jit) {
      dx += (rnd() - 0.5) * jit;
      dy += (rnd() - 0.5) * jit;
    }
    return [cx + dx * cos - dy * sin, cy + dx * sin + dy * cos];
  });
}

// Rectangular ring at a given margin, sampled with exact corners, left open at
// the top-left: the stroke starts at uStop on the top edge and ends at vStop on
// the left edge, so the perimeter road never crosses the panel label.
function perimRing(margin, uStop, vStop) {
  const cs = [[margin, margin], [1 - margin, margin], [1 - margin, 1 - margin], [margin, 1 - margin], [margin, margin]];
  const perStart = (uStop - margin) / (1 - 2 * margin);
  const perEnd = 3 + (1 - margin - vStop) / (1 - 2 * margin);
  const total = perEnd - perStart;
  return Array.from({ length: 24 }, (_, k) => {
    const per = perStart + (k / 23) * total;
    const seg = Math.min(3, Math.floor(per));
    const f = per - seg;
    return [cs[seg][0] + (cs[seg + 1][0] - cs[seg][0]) * f, cs[seg][1] + (cs[seg + 1][1] - cs[seg][1]) * f];
  });
}

const LANES_CTRL = [
  [[0.02, 0.6], [0.3, 0.46], [0.58, 0.64], [0.98, 0.52]],
  [[0.04, 0.22], [0.34, 0.3], [0.6, 0.14], [0.96, 0.24]],
  [[0.52, 0.99], [0.48, 0.82], [0.56, 0.68], [0.62, 0.56]],
];

// eras[e][slot] = { pts } | null — the same sixteen slots resurveyed three times.
const eras = [];
const lanes = [];

// Era 0: medieval crofts along two winding lanes and a south path.
{
  const slots = new Array(SLOTS).fill(null);
  let s = 0;
  LANES_CTRL.slice(0, 2).forEach((ctrl, li) => {
    const n = li === 0 ? 8 : 6;
    for (let k = 0; k < n && s < SLOTS; k++) {
      const t = 0.1 + (k / (n - 1)) * 0.8;
      const [cu, cv] = bez(ctrl, t);
      const ang = bezTan(ctrl, t);
      const side = k % 2 === 0 ? 1 : -1;
      const w = 0.055 + rnd() * 0.05;
      const h = 0.05 + rnd() * 0.05;
      const off = side * (h / 2 + 0.035);
      const pu = cu - Math.sin(ang) * off;
      const pv = cv + Math.cos(ang) * off;
      slots[s] = { pts: rect8(pu - w / 2, pv - h / 2, w, h, ang + (rnd() - 0.5) * 0.5, 0.012) };
      s++;
    }
  });
  slots[14] = { pts: rect8(0.15, 0.75, 0.1, 0.085, -0.18, 0.012) };
  slots[15] = { pts: rect8(0.29, 0.83, 0.09, 0.075, 0.24, 0.012) };
  eras.push(slots);
  lanes.push(LANES_CTRL.map((ctrl) => Array.from({ length: 24 }, (_, k) => bez(ctrl, k / 23))));
}

// Era 1: Georgian terraces around a garden square.
{
  const slots = new Array(SLOTS).fill(null);
  const m = 0.09;
  const terr = 0.14;
  const tw = 1 - 2 * m;
  [
    rect8(m, m, tw * 0.52, terr),
    rect8(m + tw * 0.55, m, tw * 0.45, terr),
    rect8(m, 1 - m - terr, tw * 0.52, terr),
    rect8(m + tw * 0.55, 1 - m - terr, tw * 0.45, terr),
    rect8(m, m + terr + 0.02, terr, 1 - 2 * m - 2 * terr - 0.04),
    rect8(1 - m - terr, m + terr + 0.02, terr, 1 - 2 * m - 2 * terr - 0.04),
    rect8(m + 0.03, m + terr + 0.06, 0.07, 0.07),
    rect8(1 - m - 0.1, 1 - m - terr - 0.13, 0.07, 0.07),
    rect8(0.3, m + terr + 0.05, 0.1, 0.07),
    rect8(0.6, 1 - m - terr - 0.12, 0.1, 0.07),
  ].forEach((pts, i) => {
    if (i < SLOTS) slots[i] = { pts };
  });
  eras.push(slots);
  lanes.push([
    perimRing(m * 0.45, 0.26, 0.09),
    Array.from({ length: 24 }, (_, k) => {
      const t = (k / 23) * Math.PI * 2;
      return [0.5 + Math.cos(t) * 0.24, 0.5 + Math.sin(t) * 0.26];
    }),
    Array.from({ length: 24 }, (_, k) => [0.5 + Math.sin((k / 23) * Math.PI) * 0.03, 0.76 + (k / 23) * 0.2]),
  ]);
}

// Era 2: a modern superblock — four slabs and a thin east wing.
{
  const slots = new Array(SLOTS).fill(null);
  const shapes = {
    0: [0.05, 0.06, 0.39, 0.28],
    3: [0.56, 0.06, 0.39, 0.28],
    8: [0.05, 0.66, 0.39, 0.28],
    11: [0.56, 0.66, 0.39, 0.28],
    14: [0.56, 0.36, 0.38, 0.1],
  };
  Object.entries(shapes).forEach(([i, [x, y, w, h]]) => {
    slots[+i] = { pts: rect8(x, y, w, h) };
  });
  eras.push(slots);
  lanes.push([
    Array.from({ length: 24 }, (_, k) => [0.485 + Math.sin((k / 23) * Math.PI) * 0.008, k / 23]),
    Array.from({ length: 24 }, (_, k) => [k / 23, 0.5 + Math.sin((k / 23) * Math.PI) * 0.008]),
    perimRing(0.028, 0.26, 0.09),
  ]);
}

const ERA_STYLE = [
  { fill: [214, 178, 112], stroke: [244, 231, 196], lane: [216, 190, 140], laneW: 3.5, name: 'Medieval lanes', num: 'c.1350', street: 'Goodbrother Lane · Hatters Row' },
  { fill: [233, 227, 210], stroke: [250, 247, 238], lane: [225, 220, 205], laneW: 5, name: 'Georgian square', num: '1826', street: 'Regent Terrace · Square Walk' },
  { fill: [40, 58, 88], stroke: [255, 90, 31], lane: [168, 186, 210], laneW: 8, name: 'Modern superblock', num: '2026', street: 'Congeston Boulevard' },
];
const TREES = [[0.44, 0.4, 0.02], [0.56, 0.4, 0.02], [0.38, 0.55, 0.017], [0.5, 0.63, 0.02], [0.62, 0.55, 0.017]];

function mixStyle(a, b, t) {
  return { fill: mix(a.fill, b.fill, t), stroke: mix(a.stroke, b.stroke, t), lane: mix(a.lane, b.lane, t), laneW: a.laneW + (b.laneW - a.laneW) * t };
}
function styleAt(p) {
  const e1 = smooth((p - MORPH_A[0]) / (MORPH_A[1] - MORPH_A[0]));
  const e2 = smooth((p - MORPH_B[0]) / (MORPH_B[1] - MORPH_B[0]));
  return { e1, e2, s: mixStyle(mixStyle(ERA_STYLE[0], ERA_STYLE[1], e1), ERA_STYLE[2], e2) };
}

const centroid = (pts) => pts.reduce((acc, p) => [acc[0] + p[0] / pts.length, acc[1] + p[1] / pts.length], [0, 0]);
const lerpPts = (a, b, t) => a.map((p, i) => [p[0] + (b[i][0] - p[0]) * t, p[1] + (b[i][1] - p[1]) * t]);

function slotPts(entry, target, e) {
  if (entry && target) return { pts: lerpPts(entry.pts, target.pts, e), alpha: 1 };
  if (entry) {
    const c = centroid(entry.pts);
    return { pts: lerpPts(entry.pts, Array(8).fill(c), e), alpha: 1 - e * 0.9 };
  }
  if (target) {
    const c = centroid(target.pts);
    return { pts: lerpPts(Array(8).fill(c), target.pts, e), alpha: e };
  }
  return null;
}

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (W >= 900) {
    PX = Math.round(W * 0.38);
    PW = Math.round(W * 0.55);
    PY = Math.round(H * 0.12);
    PH = Math.round(H * 0.78);
  } else {
    PX = Math.round(W * 0.06);
    PW = Math.round(W * 0.88);
    PY = Math.round(H * 0.44);
    PH = Math.round(H * 0.48);
  }
}

function roundRectPath(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function strokePoly(line, style, width, dash) {
  ctx.beginPath();
  line.forEach(([u, v], k) => (k ? ctx.lineTo(PX + u * PW, PY + v * PH) : ctx.moveTo(PX + u * PW, PY + v * PH)));
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (dash) ctx.setLineDash(dash);
  ctx.stroke();
  if (dash) ctx.setLineDash([]);
}

function drawGrid() {
  ctx.strokeStyle = 'rgba(233, 227, 210, 0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 64; x < W; x += 64) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
  }
  for (let y = 64; y < H; y += 64) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();
}

function drawGhost(eraIndex, alpha) {
  if (alpha <= 0.01) return;
  ctx.setLineDash([5, 5]);
  eras[eraIndex].forEach((slot) => {
    if (!slot) return;
    ctx.beginPath();
    slot.pts.forEach(([u, v], k) => (k ? ctx.lineTo(PX + u * PW, PY + v * PH) : ctx.moveTo(PX + u * PW, PY + v * PH)));
    ctx.closePath();
    ctx.strokeStyle = `rgba(233, 227, 210, ${alpha})`;
    ctx.lineWidth = 1;
    ctx.stroke();
  });
  lanes[eraIndex].forEach((line) => strokePoly(line, `rgba(233, 227, 210, ${alpha * 0.8})`, 1.2, [4, 6]));
  ctx.setLineDash([]);
}

function drawGarden(alpha) {
  if (alpha <= 0.01) return;
  roundRectPath(PX + 0.28 * PW, PY + 0.27 * PH, 0.44 * PW, 0.46 * PH, 14);
  ctx.fillStyle = `rgba(96, 140, 104, ${0.3 * alpha})`;
  ctx.fill();
  ctx.strokeStyle = `rgba(233, 227, 210, ${0.5 * alpha})`;
  ctx.lineWidth = 1;
  ctx.stroke();
  TREES.forEach(([u, v, r]) => {
    ctx.beginPath();
    ctx.arc(PX + u * PW, PY + v * PH, r * PW, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(233, 227, 210, ${0.75 * alpha})`;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PX + u * PW, PY + v * PH, 1.8, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(233, 227, 210, ${0.75 * alpha})`;
    ctx.fill();
  });
}

function drawBuildings(from, to, e, s) {
  for (let i = 0; i < SLOTS; i++) {
    const st = slotPts(eras[from][i], eras[to][i], e);
    if (!st) continue;
    ctx.beginPath();
    st.pts.forEach(([u, v], k) => (k ? ctx.lineTo(PX + u * PW, PY + v * PH) : ctx.moveTo(PX + u * PW, PY + v * PH)));
    ctx.closePath();
    ctx.fillStyle = `rgba(${s.fill[0]}, ${s.fill[1]}, ${s.fill[2]}, ${0.92 * st.alpha})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(${s.stroke[0]}, ${s.stroke[1]}, ${s.stroke[2]}, ${0.95 * st.alpha})`;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function drawBoundary() {
  roundRectPath(PX, PY, PW, PH, 10);
  ctx.strokeStyle = 'rgba(233, 227, 210, 0.65)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  roundRectPath(PX + 8, PY + 8, PW - 16, PH - 16, 6);
  ctx.strokeStyle = 'rgba(233, 227, 210, 0.2)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawFurniture() {
  const cx = PX + PW + 34;
  const cy = PY + 40;
  ctx.strokeStyle = 'rgba(233, 227, 210, 0.7)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, cy + 9);
  ctx.lineTo(cx, cy - 9);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 4, cy - 4);
  ctx.lineTo(cx, cy - 9);
  ctx.lineTo(cx + 4, cy - 4);
  ctx.stroke();
  ctx.font = '600 10px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(233, 227, 210, 0.8)';
  ctx.fillText('N', cx, cy - 18);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(233, 227, 210, 0.55)';
  ctx.font = '500 10px "Inter Var", system-ui, sans-serif';
  ctx.fillText('BLOCK VII · EAST PARISH', PX + 14, PY + 24);
  const bx = PX + 14;
  const by = PY + PH + 22;
  ctx.strokeStyle = 'rgba(233, 227, 210, 0.6)';
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(bx + 96, by);
  ctx.stroke();
  for (const k of [0, 0.5, 1]) {
    ctx.beginPath();
    ctx.moveTo(bx + 96 * k, by - 4);
    ctx.lineTo(bx + 96 * k, by + 4);
    ctx.stroke();
  }
  ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = 'rgba(233, 227, 210, 0.7)';
  ctx.fillText('0', bx - 3, by + 16);
  ctx.fillText('80 m', bx + 78, by + 16);
}

function draw(p) {
  const { e1, e2, s } = styleAt(p);
  ctx.clearRect(0, 0, W, H);
  drawGrid();
  drawBoundary();
  drawGhost(0, Math.min(1, e1 * 1.8) * GHOST_A);
  drawGhost(1, e2 * GHOST_B);
  const from = e2 > 0 ? 1 : 0;
  const to = from + 1;
  const e = e2 > 0 ? e2 : e1;
  lanes[from].forEach((line, i) => {
    const lerped = line.map((pt, k) => [pt[0] + (lanes[to][i][k][0] - pt[0]) * e, pt[1] + (lanes[to][i][k][1] - pt[1]) * e]);
    strokePoly(lerped, `rgba(${s.lane[0]}, ${s.lane[1]}, ${s.lane[2]}, 0.55)`, s.laneW);
  });
  drawGarden(e1 * (1 - e2));
  drawBuildings(from, to, e, s);
  drawFurniture();
}

let eraShown = -1;
function hud(p) {
  gsap.set(fillEl, { scaleX: p });
  pctEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')} %`;
  const idx = p < 0.25 ? 0 : p < 0.75 ? 1 : 2;
  if (idx !== eraShown) {
    eraShown = idx;
    nameEl.textContent = ERA_STYLE[idx].name;
    numEl.textContent = ERA_STYLE[idx].num;
    streetEl.textContent = ERA_STYLE[idx].street;
    gsap.fromTo([nameEl, numEl, streetEl], { y: 10, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.45, ease: 'power2.out', stagger: 0.06, overwrite: true });
  }
}

const move = { p: 0 };
const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: { trigger: '[data-scroll-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  onUpdate() {
    draw(move.p);
    hud(move.p);
  },
});
timeline.to(move, { p: 1, ease: 'none' }, 0);

layout();
draw(0);
hud(0);

window.addEventListener('resize', () => {
  layout();
  draw(move.p);
  hud(move.p);
});
document.fonts.ready.then(() => {
  draw(move.p);
});
