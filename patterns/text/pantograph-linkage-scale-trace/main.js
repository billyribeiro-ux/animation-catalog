/**
 * Pantograph linkage scale trace. A needle tracer glides over the small printed word; a
 * four-bar parallelogram, solved in closed form from the tracer's position, drives the
 * mirrored arm whose nib writes the same curves five times larger in wet ink. The pen is
 * the exact homothetic image of the tracer about the fixed pivot, so the enlarged ink is
 * the traced curve itself.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'INK';
const SCALE = 5;        // how many times larger the pen writes than the tracer moves
const CAP_BIG = 180;    // px cap height of the written word at 720p (= SCALE x the model)
const ARM_SHORT = 72;   // px short bars (pivot-to-elbow, B-to-C)
const ARM_TRACER = 130; // px pivot-to-tracer geometry length (long bars are SCALE x this)
const DRAW_START = 1.6; // s the poised linkage hands over to the tracer
const DRAW_END = 3.65;  // s the giant word is finished and the pen lifts
const LIFT = 0.07;      // s the pen lifts between strokes
const DESCEND = 0.15;   // s the nib lowers onto the model before the first stroke
const HOLD = 5.5;       // s the finished page holds before the loop resets
const FADE = 0.5;       // s the ink fades at the loop's end
// ----------------------------------------------------------------------------------------------
const LOOP = DRAW_END + HOLD + FADE;
const CAP_SMALL = CAP_BIG / SCALE;

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseEl = document.querySelector('[data-phase]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 2;
let H = 2;
let u = 1;
let ox = 0;
let oy = 0;
let paper = null;

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const easeOut = (v) => 1 - (1 - v) ** 3;

// Fixed pivot and the model word's centre, in design pixels (1280x720).
const F = { x: 1151, y: 645 };
const S = { x: 1025, y: 563 };

// Letter strokes in a 0..100 cap box, y down.
const GLYPHS = {
  I: { w: 30, strokes: [[[5, 0], [5, 100]]] },
  N: { w: 70, strokes: [[[5, 100], [5, 0], [63, 100], [63, 0]]] },
  K: { w: 66, strokes: [[[5, 0], [5, 100]], [[7, 48], [61, 2]], [[7, 52], [63, 100]]] },
};

const GAPU = 22;
const ss = CAP_SMALL / 100;
let adv = 0;
const advances = [];
for (const ch of WORD) {
  advances.push(adv);
  adv += (GLYPHS[ch].w + GAPU) * ss;
}
const wordW = adv - GAPU * ss;
const origin = { x: S.x - wordW / 2, y: S.y - 50 * ss };
const smallStrokes = [];
WORD.split('').forEach((ch, li) => {
  const lx = origin.x + advances[li];
  for (const st of GLYPHS[ch].strokes) {
    smallStrokes.push(st.map(([px, py]) => [lx + px * ss, origin.y + py * ss]));
  }
});
// The written word is the image of the model under homothety about the pivot.
const bigStrokes = smallStrokes.map((st) =>
  st.map(([px, py]) => [F.x + (px - F.x) * SCALE, F.y + (py - F.y) * SCALE])
);

const polyLen = (pts) => {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return L;
};
const pointAt = (pts, dist) => {
  let left = Math.max(0, Math.min(dist, polyLen(pts)));
  for (let i = 1; i < pts.length; i++) {
    const seg = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (left <= seg || i === pts.length - 1) {
      const f = seg > 0 ? left / seg : 0;
      return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f];
    }
    left -= seg;
  }
  return pts[pts.length - 1];
};
// Partial polyline up to arclength `dist`, last segment interpolated.
const pathUpTo = (c, pts, dist) => {
  let left = Math.max(0, Math.min(dist, polyLen(pts)));
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const seg = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (left >= seg) {
      c.lineTo(pts[i][0], pts[i][1]);
      left -= seg;
    } else {
      const f = seg > 0 ? left / seg : 0;
      c.lineTo(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f);
      break;
    }
  }
  c.stroke();
};

// Trace schedule: strokes run at constant speed, with a pen lift between them.
const info = smallStrokes.map((st, i) => ({ small: st, big: bigStrokes[i], len: polyLen(st) }));
const inkTotal = info.reduce((a, s) => a + s.len, 0);
const inkSpan = DRAW_END - DRAW_START - DESCEND - LIFT * (info.length - 1);
const rate = inkTotal / inkSpan;
{
  let cursor = DRAW_START + DESCEND;
  info.forEach((s, i) => {
    s.t0 = cursor;
    s.t1 = cursor + s.len / rate;
    cursor = s.t1 + (i < info.length - 1 ? LIFT : 0);
  });
}

// Tracer position, pen lift and inked length at time t.
function tracerAt(t) {
  if (t <= DRAW_START) return { pt: info[0].small[0], lift: 0, inked: 0 };
  if (t >= DRAW_END) {
    const last = info[info.length - 1];
    return { pt: pointAt(last.small, last.len), lift: 10 * easeOut(clamp01((t - DRAW_END) / 0.18)), inked: inkTotal };
  }
  if (t < DRAW_START + DESCEND) {
    return { pt: info[0].small[0], lift: 10 * (1 - easeOut((t - DRAW_START) / DESCEND)), inked: 0 };
  }
  let done = 0;
  for (let i = 0; i < info.length; i++) {
    const s = info[i];
    if (t < s.t0) return { pt: pointAt(s.small, 0), lift: 8, inked: done };
    if (t <= s.t1) {
      const d = ((t - s.t0) / (s.t1 - s.t0)) * s.len;
      return { pt: pointAt(s.small, d), lift: 0, inked: done + d };
    }
    done += s.len;
    if (i < info.length - 1 && t < s.t1 + LIFT) {
      return { pt: pointAt(s.small, s.len), lift: 8 * Math.min(1, ((t - s.t1) / LIFT) * 1.6), inked: done };
    }
  }
  const last = info[info.length - 1];
  return { pt: pointAt(last.small, last.len), lift: 8, inked: inkTotal };
}

// Closed-form two-link solution: the elbow D is ARM_SHORT from the pivot and ARM_TRACER
// from the tracer; the long bar is SCALE*ARM_TRACER and the pen rides SCALE*ARM_SHORT
// beyond C on the B-C bar. Pivot, tracer and pen stay exactly collinear.
function solve(T) {
  const dx = T[0] - F.x;
  const dy = T[1] - F.y;
  const d = Math.hypot(dx, dy) || 1;
  const dc = Math.min(ARM_SHORT + ARM_TRACER - 6, Math.max(Math.abs(ARM_SHORT - ARM_TRACER) + 6, d));
  const cosA = Math.min(1, Math.max(-1, (ARM_SHORT * ARM_SHORT + dc * dc - ARM_TRACER * ARM_TRACER) / (2 * ARM_SHORT * dc)));
  const a = Math.acos(cosA);
  const base = Math.atan2(dy, dx);
  const vx = Math.cos(base - a) * ARM_SHORT;
  const vy = Math.sin(base - a) * ARM_SHORT;
  const D = { x: F.x + vx, y: F.y + vy };
  const wx = SCALE * (T[0] - D.x);
  const wy = SCALE * (T[1] - D.y);
  const B = { x: F.x + wx, y: F.y + wy };
  const C = { x: D.x + wx, y: D.y + wy };
  const Q = { x: C.x + (SCALE - 1) * vx, y: C.y + (SCALE - 1) * vy };
  return { D, B, C, Q, T };
}

function layout() {
  W = Math.max(2, canvas.clientWidth || window.innerWidth);
  H = Math.max(2, canvas.clientHeight || window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  u = Math.min(W / 1280, H / 720);
  ox = (W - 1280 * u) / 2;
  oy = (H - 720 * u) / 2;
  bake();
}

function bake() {
  paper = document.createElement('canvas');
  paper.width = canvas.width;
  paper.height = canvas.height;
  const c = paper.getContext('2d');
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  c.fillStyle = '#ece4d0';
  c.fillRect(0, 0, W, H);
  c.translate(ox, oy);
  c.scale(u, u);
  for (let i = 0; i < 14; i++) {
    const gx = 100 + Math.random() * 1080;
    const gy = 60 + Math.random() * 600;
    const gr = 90 + Math.random() * 200;
    const g = c.createRadialGradient(gx, gy, 0, gx, gy, gr);
    g.addColorStop(0, Math.random() > 0.5 ? 'rgba(160,142,104,0.05)' : 'rgba(250,244,228,0.06)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
  }
  // The model block: rules and label above the small printed word.
  c.strokeStyle = 'rgba(146,128,94,0.75)';
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(946, 542);
  c.lineTo(1108, 542);
  c.moveTo(946, 584.5);
  c.lineTo(1108, 584.5);
  c.stroke();
  c.fillStyle = '#8a7d5f';
  c.font = '600 10px "Mona Sans Var"';
  c.fillText('MODEL', 948, 528);
}

function line(a, bx, by) {
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(bx, by);
  ctx.stroke();
}

function bar(a, b, shadow) {
  if (shadow) {
    ctx.strokeStyle = 'rgba(44,33,17,0.13)';
    ctx.lineWidth = 10;
    line({ x: a.x + 6, y: a.y + 8 }, b.x + 6, b.y + 8);
    return;
  }
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#403121';
  ctx.lineWidth = 9;
  line(a, b.x, b.y);
  ctx.strokeStyle = '#6d5638';
  ctx.lineWidth = 3.5;
  line(a, b.x, b.y);
}

function joint(p, r) {
  const rad = r || 6.5;
  ctx.fillStyle = '#e7dcc4';
  ctx.beginPath();
  ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3a2d1c';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#241b10';
  ctx.beginPath();
  ctx.arc(p.x, p.y, rad * 0.34, 0, Math.PI * 2);
  ctx.fill();
}

function pivot(p) {
  ctx.fillStyle = 'rgba(58,44,26,0.18)';
  ctx.beginPath();
  ctx.arc(p.x + 5, p.y + 6, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2c2116';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5a462c';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1c130b';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
  ctx.fill();
}

function needle(p, lift) {
  const y = p[1] - lift;
  ctx.strokeStyle = '#3f362a';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p[0] + 15, y - 25);
  ctx.lineTo(p[0] + 1.5, y - 1);
  ctx.stroke();
  joint({ x: p[0] + 16, y: y - 27 }, 4.5);
}

function nib(q, lift) {
  const x = q.x;
  const y = q.y - lift;
  ctx.strokeStyle = '#33291f';
  ctx.lineWidth = 5.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 20, y - 32);
  ctx.lineTo(x + 4.5, y - 5);
  ctx.stroke();
  ctx.fillStyle = '#8a6d3f';
  ctx.beginPath();
  ctx.arc(x + 6.5, y - 9, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#241c12';
  ctx.beginPath();
  ctx.moveTo(x + 7.5, y - 7);
  ctx.lineTo(x + 0.5, y);
  ctx.lineTo(x + 2.5, y - 9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2d3852';
  ctx.beginPath();
  ctx.arc(x, y, 2.4, 0, Math.PI * 2);
  ctx.fill();
}

let t0 = -1;
function render(t) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.drawImage(paper, 0, 0, W, H);
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(u, u);
  const fade = clamp01((LOOP - t) / FADE);
  const tr = tracerAt(t);
  const M = solve(tr.pt);

  // Faint construction line from the tracer to the pivot.
  ctx.setLineDash([3, 5]);
  ctx.strokeStyle = 'rgba(120,104,74,0.42)';
  ctx.lineWidth = 1;
  line({ x: tr.pt[0], y: tr.pt[1] - tr.lift }, F.x, F.y);
  ctx.setLineDash([]);

  // The printed model on the sheet.
  ctx.globalAlpha = 0.95;
  ctx.strokeStyle = '#8a7d5f';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const s of info) {
    ctx.beginPath();
    s.small.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.stroke();
  }

  // The wet ink, exactly the traced curve enlarged.
  ctx.globalAlpha = fade;
  let left = tr.inked * SCALE;
  for (const s of info) {
    if (left <= 0) break;
    const upTo = Math.min(left, s.len * SCALE);
    ctx.strokeStyle = '#2d3852';
    ctx.lineWidth = 6.5;
    pathUpTo(ctx, s.big, upTo);
    ctx.strokeStyle = '#202a44';
    ctx.lineWidth = 2.6;
    pathUpTo(ctx, s.big, upTo);
    left -= s.len * SCALE;
  }

  ctx.globalAlpha = 1;
  bar(F, M.B, true);
  bar(M.D, M.C, true);
  bar(F, M.D, true);
  bar(M.B, M.Q, true);
  bar(F, M.B, false);
  bar(M.D, M.C, false);
  bar(F, M.D, false);
  bar(M.B, M.Q, false);
  joint(M.B);
  joint(M.C);
  joint(M.D);
  joint({ x: tr.pt[0], y: tr.pt[1] - tr.lift }, 5);
  pivot(F);
  needle(tr.pt, tr.lift);
  nib(M.Q, tr.lift);
  ctx.restore();

  const pct = Math.min(100, Math.round((100 * tr.inked) / inkTotal));
  const state = t < DRAW_START ? 'POISED' : t < DRAW_END ? 'TRACING' : 'FINISHED';
  phaseEl.textContent = 'PANTOGRAPH ×5 · ' + state + ' ' + String(pct).padStart(3, '0') + '%';
}

function frame(now) {
  const t = t0 < 0 ? 0 : ((now - t0) / 1000) % LOOP;
  render(t);
  requestAnimationFrame(frame);
}

function start() {
  layout();
  render(0);
  t0 = performance.now();
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(canvas);
document.fonts.load('600 10px "Mona Sans Var"').then(() => document.fonts.ready).then(start);
