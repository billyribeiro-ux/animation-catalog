/**
 * Squarified treemap that re-tiles itself. Weights are eased between snapshots of a studio's
 * logged hours; the classic squarify algorithm (Bruls, Huizing & van Wijk) computes the
 * target partition every frame, and each block chases its target with an exponential ease so
 * order changes and re-partitions read as one fluid reflow. Pure canvas, no layout library.
 */

// --- Tunables ---------------------------------------------------------------------------------
const INTERVAL = 2.6; // seconds one weight snapshot takes to become the next
const CHASE = 8; // per-second smoothing rate of each block toward its target footprint
const GAP = 3; // px between blocks
const WARMUP = 4.4; // seconds into the cycle when the page opens
const BASE_WEEK = 12; // week number shown for the first snapshot
const INK = '#221d15';
const ITEMS = [
  ['Client work', '#d98e5f'],
  ['Craft & R&D', '#c9b458'],
  ['Reviews', '#8fae6a'],
  ['Ops & hiring', '#5f9ea0'],
  ['Learning', '#7f8fc4'],
  ['Sales & pitches', '#b0779e'],
  ['Admin', '#a5a08b'],
  ['Support', '#c47a63'],
  ['Internal tools', '#6aa5b8'],
];
// Hours per category, one row per snapshot of the quarter.
const SNAPSHOTS = [
  [26, 6, 4, 5, 3, 2, 3, 2, 1],
  [16, 5, 3, 4, 3, 12, 3, 1, 1],
  [32, 4, 3, 3, 1, 2, 2, 1, 0.6],
  [12, 10, 4, 4, 12, 2, 2, 2, 1],
  [20, 9, 8, 5, 2, 2, 2, 2, 2],
  [10, 8, 5, 6, 6, 3, 4, 3, 3],
];
// ---------------------------------------------------------------------------------------------

const page = document.querySelector('.page');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const weekEl = document.querySelector('[data-week]');
const hoursEl = document.querySelector('[data-hours]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const n = ITEMS.length;
const weights = new Float64Array(n);
const targets = new Array(n);
const blocks = new Array(n);
const sorted = new Array(n);
const labelW = new Array(n);
for (let i = 0; i < n; i++) {
  targets[i] = [0, 0, 0, 0];
  blocks[i] = [0, 0, 0, 0];
  sorted[i] = i;
  labelW[i] = 0;
}

const plot = { x: 0, y: 0, w: 0, h: 0 };
let width = 1;
let height = 1;
let unit = 1;
let lastWeek = '';

function layout() {
  width = Math.max(1, page.clientWidth);
  height = Math.max(1, page.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.7, Math.min(1.25, Math.min(width / 1280, height / 720)));
  plot.x = Math.round(width * 0.06);
  plot.y = Math.round(Math.min(height * 0.34, 258 * unit));
  plot.w = Math.round(width * 0.88);
  plot.h = height - plot.y - Math.round(height * 0.08);
  ctx.font = `600 ${Math.round(11 * unit)}px "Inter Var"`;
  for (let i = 0; i < n; i++) labelW[i] = ctx.measureText(ITEMS[i][0].toUpperCase()).width;
}

// Worst aspect ratio of a candidate row placed along the shorter side.
function rowWorst(from, to, rowSum, side) {
  const d = rowSum / side;
  let worst = 0;
  for (let k = from; k < to; k++) {
    const a = Math.max(1e-6, weights[sorted[k]]);
    worst = Math.max(worst, (d * d) / a, a / (d * d));
  }
  return worst;
}

// Squarify: greedy rows along the shorter side of the remaining rectangle.
function squarify(x, y, w, h) {
  sorted.sort((a, b) => weights[b] - weights[a]);
  let rx = x;
  let ry = y;
  let rw = w;
  let rh = h;
  let i = 0;
  while (i < n) {
    const side = Math.min(rw, rh);
    let rowSum = weights[sorted[i]];
    let worst = rowWorst(i, i + 1, rowSum, side);
    let j = i + 1;
    while (j < n) {
      const cand = rowSum + weights[sorted[j]];
      const candWorst = rowWorst(i, j + 1, cand, side);
      if (candWorst <= worst) {
        worst = candWorst;
        rowSum = cand;
        j++;
      } else break;
    }
    const thick = rowSum / side;
    let off = 0;
    for (let k = i; k < j; k++) {
      const len = weights[sorted[k]] / thick;
      const t = targets[sorted[k]];
      if (rw >= rh) {
        t[0] = rx;
        t[1] = ry + off;
        t[2] = thick;
        t[3] = len;
      } else {
        t[0] = rx + off;
        t[1] = ry;
        t[2] = len;
        t[3] = thick;
      }
      off += len;
    }
    if (rw >= rh) {
      rx += thick;
      rw -= thick;
    } else {
      ry += thick;
      rh -= thick;
    }
    i = j;
  }
}

function draw(nowMs) {
  const loop = SNAPSHOTS.length * INTERVAL;
  const u = ((nowMs / 1000 + WARMUP) % loop + loop) % loop;
  const seg = Math.floor(u / INTERVAL);
  const fRaw = (u - seg * INTERVAL) / INTERVAL;
  const f = fRaw * fRaw * (3 - 2 * fRaw);
  const cur = SNAPSHOTS[seg];
  const next = SNAPSHOTS[(seg + 1) % SNAPSHOTS.length];

  let total = 0;
  let mover = 0;
  let moverDelta = 0;
  for (let i = 0; i < n; i++) {
    weights[i] = cur[i] + (next[i] - cur[i]) * f;
    total += weights[i];
    const delta = next[i] - cur[i];
    if (Math.abs(delta) > Math.abs(moverDelta)) {
      moverDelta = delta;
      mover = i;
    }
  }
  const scale = (plot.w * plot.h) / total;
  for (let i = 0; i < n; i++) weights[i] *= scale;

  squarify(plot.x, plot.y, plot.w, plot.h);

  const weekLabel = `week ${BASE_WEEK + seg} \u2192 ${BASE_WEEK + ((seg + 1) % SNAPSHOTS.length)}`;
  if (weekLabel !== lastWeek) {
    weekEl.textContent = weekLabel;
    lastWeek = weekLabel;
  }
  hoursEl.textContent = total.toFixed(1);

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#f3efe7';
  ctx.fillRect(0, 0, width, height);

  const dt = frameDt;
  for (let i = 0; i < n; i++) {
    const k = 1 - Math.exp(-CHASE * dt);
    const b = blocks[i];
    const t = targets[i];
    b[0] += (t[0] - b[0]) * k;
    b[1] += (t[1] - b[1]) * k;
    b[2] += (t[2] - b[2]) * k;
    b[3] += (t[3] - b[3]) * k;
  }

  ctx.textBaseline = 'alphabetic';
  for (let i = 0; i < n; i++) {
    const b = blocks[i];
    const x = b[0] + GAP / 2;
    const y = b[1] + GAP / 2;
    const w = Math.max(0, b[2] - GAP);
    const h = Math.max(0, b[3] - GAP);
    if (w < 1 || h < 1) continue;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 6 * unit);
    ctx.fillStyle = ITEMS[i][1];
    ctx.fill();
    ctx.strokeStyle = 'rgba(34, 29, 21, 0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const cx = x + w / 2;
    const cy = y + h / 2;
    const area = w * h;
    const pctSize = Math.max(13, Math.min(32, Math.sqrt(area) / 11));
    const share = (weights[i] / (plot.w * plot.h)) * 100;
    ctx.textAlign = 'center';
    if (w > 56 * unit && h > 34 * unit) {
      ctx.fillStyle = INK;
      ctx.font = `600 ${Math.round(pctSize * unit)}px "Mona Sans Var"`;
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(`${share.toFixed(1)}%`, cx, cy + pctSize * 0.36 * unit);
    }
    if (w > 96 * unit && h > 62 * unit) {
      ctx.fillStyle = 'rgba(34, 29, 21, 0.72)';
      ctx.font = `600 ${Math.round(11 * unit)}px "Inter Var"`;
      ctx.fillText(ITEMS[i][0].toUpperCase(), cx, cy - pctSize * 0.62 * unit);
    }
    if (i === mover && Math.abs(moverDelta) > 0.4 && w > 120 * unit && h > 88 * unit) {
      ctx.fillStyle = moverDelta > 0 ? '#3f6f43' : '#a3402f';
      ctx.font = `500 ${Math.round(12 * unit)}px "Inter Var"`;
      ctx.fillText(
        `${moverDelta > 0 ? '+' : '\u2212'}${Math.abs(moverDelta).toFixed(1)} h next week`,
        cx,
        cy + pctSize * 0.62 * unit + 12 * unit
      );
    }
  }
  ctx.textAlign = 'left';
}

let frameDt = 1 / 60;
let lastNow = 0;
function frame(nowMs) {
  frameDt = Math.min(0.1, Math.max(0.001, (nowMs - lastNow) / 1000));
  lastNow = nowMs;
  draw(nowMs);
  requestAnimationFrame(frame);
}

layout();
// Seed the weights before the first squarify: with zero weights the partition degenerates
// to NaN rectangles, and the chase would propagate NaN forever.
{
  const first = SNAPSHOTS[0];
  let sum = 0;
  for (let i = 0; i < n; i++) sum += first[i];
  const s0 = (plot.w * plot.h) / sum;
  for (let i = 0; i < n; i++) weights[i] = first[i] * s0;
}
squarify(plot.x, plot.y, plot.w, plot.h);
for (let i = 0; i < n; i++) {
  const t = targets[i];
  const b = blocks[i];
  b[0] = t[0];
  b[1] = t[1];
  b[2] = t[2];
  b[3] = t[3];
}
const ready = ['400 16px "Inter Var"', '600 11px "Inter Var"', '600 24px "Mona Sans Var"'].map((f) =>
  document.fonts.load(f)
);
Promise.all(ready).then(() => {
  layout();
  draw(0);
});
requestAnimationFrame(frame);

new ResizeObserver(layout).observe(page);
