/**
 * Celtic knot weave. Strands run diagonally across a lattice, bounce between the
 * top and bottom margins and wrap around left/right, closing into a plait with no
 * ends (the strand count is gcd(cols, 2*rows) — often a single continuous thread).
 * Each strand sews itself in; once both traverses of a cell exist, an over-under
 * weave patch appears at the crossing. Beads then walk the closed paths forever.
 * Pure canvas, a pure function of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL = 80;           // px lattice cell, at 1280x720 (two strands there)
const STRAP = 13;          // strap width
const DRAW_TIME = 4.4;     // seconds for one strand to sew itself in
const STAGGER = 0.4;       // seconds between strand starts
const PATCH_LAG = 0.35;    // seconds a crossing waits after both traverses pass
const BEADS = 3;           // beads travelling the closed strands
const BEAD_SPEED = 130;    // px/s along a strand
const SWAY = 0.018;        // rad of slow sway of the whole knot
const SWAY_SPEED = 0.12;   // rad/s of the sway
const PARCH = '#f4ecd8';
const OUTLINE = '#4a3421';
const FILL = '#b8863f';
const CORE = '#ecd6a0';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let strands = [];
let crossings = [];
let cell = CELL;
let buildDone = 8;

const glowSprite = (() => {
  const sprite = document.createElement('canvas');
  sprite.width = 40;
  sprite.height = 40;
  const g = sprite.getContext('2d');
  const grad = g.createRadialGradient(20, 20, 0, 20, 20, 20);
  grad.addColorStop(0, 'rgba(255, 214, 130, 0.9)');
  grad.addColorStop(0.4, 'rgba(255, 214, 130, 0.28)');
  grad.addColorStop(1, 'rgba(255, 214, 130, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 40, 40);
  return sprite;
})();

function gcd(a, b) {
  return b ? gcd(b, a % b) : a;
}
function lcm(a, b) {
  return (a / gcd(a, b)) * b;
}

// One strand: diagonal steps bouncing off the top/bottom margins, wrapping left/right.
function simulate(k, C, cols, rows, W, H, steps) {
  let x = 0;
  let y = k * C;
  let dy = k % 2 === 0 ? 1 : -1;
  const pts = [x, y];
  const cum = [0];
  const dirs = [dy];
  const breaks = []; // point indices where a wrapped subpath restarts
  let dist = 0;
  for (let s = 0; s < steps; s++) {
    let remaining = C;
    while (remaining > 0.001) {
      if (y <= 0.001 && dy < 0) dy = 1;
      else if (y >= H - 0.001 && dy > 0) dy = -1;
      const toY = dy > 0 ? H - y : y;
      const toX = W - x;
      const move = Math.min(remaining, toY, toX);
      x += move;
      y += dy * move;
      dist += move * Math.SQRT2;
      pts.push(x, y);
      cum.push(dist);
      dirs.push(dy);
      if (x >= W - 0.001) {
        x = 0;
        breaks.push(pts.length / 2);
      }
      remaining -= move;
    }
  }
  const segs = [];
  const n = pts.length / 2;
  for (let i = 0; i < n - 1; i++) {
    const ax = pts[i * 2];
    const ay = pts[i * 2 + 1];
    const bx = pts[i * 2 + 2];
    const by = pts[i * 2 + 3];
    const len = Math.hypot(bx - ax, by - ay);
    if (len < 0.001) continue;
    const ci = Math.floor(((ax + bx) / 2) / C);
    const cj = Math.floor(((ay + by) / 2) / C);
    segs.push({ ax, ay, bx, by, len, dist: cum[i], ci, cj, dir: dirs[i] });
  }
  return { pts, cum, breakSet: new Set(breaks), segs, total: dist, n };
}

function buildKnot() {
  const unit = Math.max(0.66, Math.min(1.12, Math.min(width / 1280, height / 720)));
  cell = CELL * unit;
  const cols = Math.max(4, Math.round(width / cell));
  const rows = Math.max(3, Math.round(height / cell));
  const W = cols * cell;
  const H = rows * cell;
  const period = lcm(cols, 2 * rows);
  const count = gcd(cols, 2 * rows);
  strands = [];
  for (let k = 0; k < count; k++) strands.push(simulate(k, cell, cols, rows, W, H, period));

  const map = new Map();
  strands.forEach((st, si) => {
    for (const s of st.segs) {
      const key = s.ci + ',' + s.cj;
      const entry = { si, dir: s.dir, distC: s.dist + s.len / 2, dx: (s.bx - s.ax) / s.len, dy: (s.by - s.ay) / s.len };
      const arr = map.get(key);
      if (arr) arr.push(entry);
      else map.set(key, [entry]);
    }
  });
  crossings = [];
  for (const [key, arr] of map) {
    if (arr.length !== 2 || arr[0].dir === arr[1].dir) continue;
    const ci = Number(key.slice(0, key.indexOf(',')));
    const cj = Number(key.slice(key.indexOf(',') + 1));
    crossings.push({
      cx: (ci + 0.5) * cell,
      cy: (cj + 0.5) * cell,
      a: arr[0],
      b: arr[1],
      over: (ci + cj) % 2 === 0 ? 1 : -1,
      hl: cell * 0.42,
    });
  }

  buildDone = (strands.length - 1) * STAGGER + DRAW_TIME + PATCH_LAG;

  const elStrands = document.querySelector('[data-strands]');
  const elCross = document.querySelector('[data-crossings]');
  const elLen = document.querySelector('[data-length]');
  let total = 0;
  for (const st of strands) total += st.total;
  if (elStrands) elStrands.textContent = String(strands.length);
  if (elCross) elCross.textContent = String(crossings.length);
  if (elLen) elLen.textContent = (total / 1000).toFixed(1) + ' m';
}

// Draw one strand up to `target` arc length. Three strokes: outline, fill, core.
function drawStrand(st, target) {
  if (target <= 0) return;
  const { pts, cum } = st;
  const n = st.n;
  const breakSet = st.breakSet;
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  let i = 1;
  while (i < n && cum[i] <= target) {
    if (breakSet.has(i)) ctx.moveTo(pts[i * 2], pts[i * 2 + 1]);
    else ctx.lineTo(pts[i * 2], pts[i * 2 + 1]);
    i++;
  }
  if (i < n) {
    const t0 = cum[i - 1];
    const t1 = cum[i];
    const f = (target - t0) / (t1 - t0 || 1);
    ctx.lineTo(pts[i * 2 - 2] + (pts[i * 2] - pts[i * 2 - 2]) * f, pts[i * 2 - 1] + (pts[i * 2 + 1] - pts[i * 2 - 1]) * f);
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = STRAP + 2;
  ctx.stroke();
  ctx.strokeStyle = FILL;
  ctx.lineWidth = STRAP;
  ctx.stroke();
  ctx.strokeStyle = CORE;
  ctx.lineWidth = STRAP * 0.34;
  ctx.stroke();
}

// Redraw both local patches at a crossing, under first, so the over-strand breaks it.
function drawPatch(cr, reveal, alpha) {
  if (alpha <= 0) return;
  const ready = Math.min(reveal[cr.a.si] - cr.a.distC, reveal[cr.b.si] - cr.b.distC);
  if (ready <= 0) return;
  const a = Math.min(alpha, Math.min(1, ready / 40));
  const under = cr.a.dir === cr.over ? cr.b : cr.a;
  const over = under === cr.a ? cr.b : cr.a;
  ctx.globalAlpha = a;
  for (const e of [under, over]) {
    const mx = e.dx * cr.hl;
    const my = e.dy * cr.hl;
    ctx.lineCap = 'butt';
    ctx.strokeStyle = PARCH;
    ctx.lineWidth = STRAP + 6;
    ctx.beginPath();
    ctx.moveTo(cr.cx - mx, cr.cy - my);
    ctx.lineTo(cr.cx + mx, cr.cy + my);
    ctx.stroke();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = STRAP + 2;
    ctx.beginPath();
    ctx.moveTo(cr.cx - mx, cr.cy - my);
    ctx.lineTo(cr.cx + mx, cr.cy + my);
    ctx.stroke();
    ctx.strokeStyle = FILL;
    ctx.lineWidth = STRAP;
    ctx.beginPath();
    ctx.moveTo(cr.cx - mx, cr.cy - my);
    ctx.lineTo(cr.cx + mx, cr.cy + my);
    ctx.stroke();
    ctx.strokeStyle = CORE;
    ctx.lineWidth = STRAP * 0.34;
    ctx.beginPath();
    ctx.moveTo(cr.cx - mx, cr.cy - my);
    ctx.lineTo(cr.cx + mx, cr.cy + my);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.lineCap = 'round';
}

function pointAt(st, s) {
  let lo = 1;
  let hi = st.n - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (st.cum[mid] < s) lo = mid + 1;
    else hi = mid;
  }
  const i = lo;
  const t0 = st.cum[i - 1];
  const t1 = st.cum[i];
  const f = (s - t0) / (t1 - t0 || 1);
  return {
    x: st.pts[i * 2 - 2] + (st.pts[i * 2] - st.pts[i * 2 - 2]) * f,
    y: st.pts[i * 2 - 1] + (st.pts[i * 2 + 1] - st.pts[i * 2 - 1]) * f,
    ang: Math.atan2(st.pts[i * 2 + 1] - st.pts[i * 2 - 1], st.pts[i * 2] - st.pts[i * 2 - 2]),
  };
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildKnot();
}

function render(t) {
  ctx.fillStyle = PARCH;
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.rotate(SWAY * Math.sin(t * SWAY_SPEED));
  ctx.translate(-width / 2, -height / 2);

  const reveal = [];
  strands.forEach((st, k) => {
    const r = Math.max(0, Math.min(1, (t - k * STAGGER) / DRAW_TIME));
    reveal.push(r * st.total);
    drawStrand(st, r * st.total);
  });
  for (const cr of crossings) drawPatch(cr, reveal, 1);

  if (t > buildDone - 0.3) {
    const fade = Math.min(1, (t - (buildDone - 0.3)) / 1.2);
    ctx.globalAlpha = fade;
    for (let b = 0; b < BEADS; b++) {
      const st = strands[b % strands.length];
      const s = ((t - buildDone) * BEAD_SPEED + b * 997) % st.total;
      const p = pointAt(st, (s + st.total) % st.total);
      ctx.drawImage(glowSprite, p.x - 20, p.y - 20, 40, 40);
      ctx.fillStyle = CORE;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4.2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
