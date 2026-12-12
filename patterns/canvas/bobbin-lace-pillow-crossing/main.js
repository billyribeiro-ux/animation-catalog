/**
 * Bobbin lace braids itself on a stuffed pillow. Ten bobbins hang from a roller in five
 * pairs; each braid row the pairs cross in a twist, a glass-headed pin holds the turn, and
 * the motif grows down a pricked pattern card until the strip closes with picots. Every
 * frame is a pure function of the build clock (seconds since the fonts are ready).
 */

// --- Tunables ---------------------------------------------------------------------------------
const ROWS = 32; // braid rows in the motif
const ROW_T = 0.045; // seconds per braid row
const GROW0 = 0.45; // seconds before the braid starts
const PICOT0 = 1.88; // seconds when the picots loop on
const PICOT_STEP = 0.03; // seconds between picots
const SWAY = 0.05; // radians of idle bobbin sway
const THREAD_A = '#f4ecd6';
const THREAD_B = '#e9d4b6';
const PIN_COL = '#b3372e';
// ---------------------------------------------------------------------------------------------

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (v) => {
  const c = clamp01(v);
  return c * c * (3 - 2 * c);
};
const easeIO = (v) => {
  const c = clamp01(v);
  return c < 0.5 ? 2 * c * c : 1 - 2 * (1 - c) * (1 - c);
};
const pad2 = (n) => String(n).padStart(2, '0');

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const els = {
  rows: document.querySelector('[data-v="rows"]'),
  pins: document.querySelector('[data-v="pins"]'),
  picots: document.querySelector('[data-v="picots"]'),
};
const setv = (el, s) => {
  if (el && el.textContent !== s) el.textContent = s;
};

let W = 1;
let H = 1;
let cxP = 0;
let pl = 0;
let pr = 0;
let pt = 0;
let pb = 0;
let sx0 = 0;
let pitch = 17;
let y0 = 190;
let dy = 26.5;
let pillowPath = null;
let fabGrad = null;

// Crossing plan: even rows cross the five pairs, odd rows cross the four inner pairs.
const SWAPS = [];
for (let r = 0; r < ROWS; r++) {
  const list = [];
  if (r % 2 === 0) for (let k = 0; k < 5; k++) list.push([2 * k, 2 * k + 1]);
  else for (let k = 0; k < 4; k++) list.push([2 * k + 1, 2 * k + 2]);
  SWAPS.push(list);
}
// slot[r][j] = position (0..9) of thread j at row boundary r.
const slot = [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9]];
for (let r = 0; r < ROWS; r++) {
  const prev = slot[r];
  const next = prev.slice();
  for (const [a, b] of SWAPS[r]) {
    next[a] = prev[b];
    next[b] = prev[a];
  }
  slot.push(next);
}
const PICOT_ROWS = [7, 15, 23, 31];
const threadCol = (j) => (Math.floor(j / 2) % 2 ? THREAD_B : THREAD_A);

function layout() {
  const box = canvas.getBoundingClientRect();
  W = Math.max(1, box.width);
  H = Math.max(1, box.height);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cxP = Math.max(W * 0.735, 620 + (W - 620) * 0.5);
  pl = Math.max(620, cxP - 305);
  pr = Math.min(W - 28, cxP + 305);
  pt = 54;
  pb = Math.min(H - 46, pt + 600);
  pillowPath = new Path2D();
  pillowPath.roundRect(pl, pt, pr - pl, pb - pt, 150);
  fabGrad = ctx.createRadialGradient(cxP, pt + 140, 60, cxP, (pt + pb) / 2, (pb - pt) * 0.75);
  fabGrad.addColorStop(0, '#8d9e7b');
  fabGrad.addColorStop(1, '#71835f');
  sx0 = cxP - 78;
  pitch = 156 / 9;
  y0 = Math.max(pt + 130, 190);
  dy = Math.min(28, (pb - 40 - y0) / ROWS);
}

const X = (j, r) => sx0 + slot[r][j] * pitch;
const Y = (r) => y0 + r * dy;

function orderAfter(n) {
  const arr = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  const m = Math.min(ROWS, n);
  for (let r = 0; r < m; r++) {
    for (const [a, b] of SWAPS[r]) {
      const tmp = arr[a];
      arr[a] = arr[b];
      arr[b] = tmp;
    }
  }
  return arr;
}

function bobX(j, A, c) {
  const o1 = orderAfter(A);
  const o2 = orderAfter(A + 1);
  const bxs = (k) => sx0 - 8 + k * 19;
  return bxs(o1.indexOf(j)) + (bxs(o2.indexOf(j)) - bxs(o1.indexOf(j))) * easeIO(c);
}

function drawBobbin(j, x, t) {
  const pivY = y0 - 71;
  const a = SWAY * Math.sin(t * 1.15 + j * 0.85);
  ctx.save();
  ctx.translate(x, pivY);
  ctx.rotate(a);
  ctx.strokeStyle = 'rgba(60, 50, 38, 0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, -4);
  ctx.lineTo(0, 2);
  ctx.stroke();
  ctx.fillStyle = '#b28a55';
  ctx.beginPath();
  ctx.arc(0, 9, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9c774a';
  ctx.fillRect(-2.5, 14, 5, 8);
  ctx.fillStyle = threadCol(j);
  ctx.beginPath();
  ctx.roundRect(-8, 22, 16, 24, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90, 70, 45, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-8, 30);
  ctx.lineTo(8, 30);
  ctx.moveTo(-8, 38);
  ctx.lineTo(8, 38);
  ctx.stroke();
  ctx.fillStyle = '#b28a55';
  ctx.beginPath();
  ctx.moveTo(-5.5, 46);
  ctx.lineTo(0, 58);
  ctx.lineTo(5.5, 46);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  return [x - Math.sin(a) * 58, pivY + Math.cos(a) * 58];
}

function traceThread(j, tips, A, c) {
  const tip = tips[j];
  ctx.moveTo(tip[0], tip[1]);
  ctx.quadraticCurveTo((tip[0] + X(j, 0)) / 2 + (j - 4.5) * 3, (tip[1] + y0) / 2, X(j, 0), y0);
  for (let r = 0; r < A; r++) {
    const mx = (X(j, r) + X(j, r + 1)) / 2 + ((j % 2) * 2 - 1) * 1.4;
    ctx.quadraticCurveTo(mx, Y(r) + dy * 0.5, X(j, r + 1), Y(r + 1));
  }
  if (A < ROWS && c > 0.01) {
    const u = easeIO(c);
    const ex = X(j, A) + (X(j, A + 1) - X(j, A)) * u;
    const mx = (X(j, A) + ex) / 2 + ((j % 2) * 2 - 1) * 1.4;
    ctx.quadraticCurveTo(mx, Y(A) + dy * 0.5 * u, ex, Y(A) + dy * u);
  }
}

function drawPin(x, y, pop) {
  if (pop <= 0) return;
  ctx.strokeStyle = 'rgba(216, 210, 196, 0.8)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - 7, y + 11);
  ctx.stroke();
  ctx.fillStyle = PIN_COL;
  ctx.beginPath();
  ctx.arc(x, y, 3.2 * pop, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.beginPath();
  ctx.arc(x - 1, y - 1, 1 * pop, 0, Math.PI * 2);
  ctx.fill();
}

function draw(t) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#eae3d2';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#6a5138';
  ctx.fillRect(0, pb + 14, W, H - pb - 14);
  ctx.fillStyle = 'rgba(40, 30, 20, 0.28)';
  ctx.beginPath();
  ctx.ellipse(cxP, pb + 16, Math.max(0, pr - pl) * 0.52, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = fabGrad;
  ctx.fill(pillowPath);
  ctx.strokeStyle = '#5c6b4b';
  ctx.lineWidth = 5;
  ctx.stroke(pillowPath);
  // pricked pattern card
  ctx.fillStyle = '#d8c7a1';
  ctx.beginPath();
  ctx.roundRect(sx0 - 14, y0 - 58, 184, ROWS * dy + 78, 10);
  ctx.fill();
  ctx.fillStyle = 'rgba(120, 95, 60, 0.42)';
  for (let r = 0; r <= ROWS; r++) {
    const off = r % 2 ? pitch / 2 : 0;
    for (let c = 0; c <= 9; c++) {
      ctx.beginPath();
      ctx.arc(sx0 + off + c * pitch, Y(r), 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.strokeStyle = 'rgba(178, 60, 48, 0.4)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(sx0 - 6, y0 - 40);
  ctx.lineTo(sx0 - 6, Y(ROWS) + 6);
  ctx.moveTo(sx0 + 162, y0 - 40);
  ctx.lineTo(sx0 + 162, Y(ROWS) + 6);
  ctx.stroke();

  const A = t < GROW0 ? 0 : Math.min(ROWS, Math.floor((t - GROW0) / ROW_T));
  const c = clamp01((t - GROW0 - A * ROW_T) / ROW_T);

  // threads: bobbins first (for their tip positions), then shadows, then threads
  const tips = [];
  for (let j = 0; j < 10; j++) {
    const x = bobX(j, A, c);
    tips.push([x, 0]);
  }
  for (let j = 0; j < 10; j++) {
    const pivY = y0 - 71;
    const a = SWAY * Math.sin(t * 1.15 + j * 0.85);
    tips[j] = [tips[j][0] - Math.sin(a) * 58, pivY + Math.cos(a) * 58];
  }
  ctx.save();
  ctx.translate(1.5, 2);
  for (let j = 0; j < 10; j++) {
    ctx.beginPath();
    traceThread(j, tips, A, c);
    ctx.strokeStyle = 'rgba(50, 40, 25, 0.12)';
    ctx.lineWidth = 3.4;
    ctx.stroke();
  }
  ctx.restore();
  for (let j = 0; j < 10; j++) {
    ctx.beginPath();
    traceThread(j, tips, A, c);
    ctx.strokeStyle = threadCol(j);
    ctx.lineWidth = j === 4 || j === 5 ? 3.4 : 2.6;
    ctx.stroke();
  }
  // crossings: an over-bridge on one thread and a pinhole at each completed turn
  for (let r = 0; r < A; r++) {
    for (const [a, b] of SWAPS[r]) {
      const mx = (X(a, r) + X(a, r + 1)) / 2;
      const my = Y(r) + dy / 2;
      const over = r % 2 === 0 ? a : b;
      const ang = Math.atan2(dy, X(over, r + 1) - X(over, r));
      ctx.strokeStyle = threadCol(over);
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(mx, my, 3.4, ang - 1.15, ang + 1.15);
      ctx.stroke();
      ctx.fillStyle = 'rgba(70, 55, 35, 0.5)';
      ctx.beginPath();
      ctx.arc(mx, my, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // cast-off thread closes the finished strip
  const castP = ease(clamp01((t - 1.95) / 0.08));
  if (castP > 0) {
    ctx.strokeStyle = 'rgba(233, 212, 182, ' + (0.95 * castP).toFixed(3) + ')';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sx0 - 6, Y(ROWS) + 9);
    for (let k = 1; k <= 8; k++) {
      ctx.quadraticCurveTo(sx0 - 6 + (k - 0.5) * 21, Y(ROWS) + 9 + (k % 2 ? 3 : -3), sx0 - 6 + k * 21, Y(ROWS) + 9);
    }
    ctx.stroke();
  }
  // edge pins at every second completed row, then the picots loop onto them
  drawPin(sx0 + 78, y0 - 2, 1);
  for (let k = 0; k < 8; k++) {
    const r = 4 * k + 3;
    if (r >= A) break;
    const pop = ease(clamp01((t - (GROW0 + (r + 1) * ROW_T)) / 0.12));
    drawPin(sx0 - 10, Y(r), pop);
    drawPin(sx0 + 166, Y(r), pop);
  }
  for (let i = 0; i < PICOT_ROWS.length; i++) {
    const pp = ease(clamp01((t - (PICOT0 + i * PICOT_STEP)) / 0.1));
    if (pp <= 0) continue;
    const r = PICOT_ROWS[i];
    ctx.strokeStyle = THREAD_A;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(sx0 - 17, Y(r), 6.5 * pp, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sx0 + 173, Y(r), 6.5 * pp, 0, Math.PI * 2);
    ctx.stroke();
  }
  // roller and bobbins in front
  ctx.fillStyle = 'rgba(40, 30, 20, 0.18)';
  ctx.fillRect(sx0 - 22, y0 - 74, 200, 4);
  ctx.fillStyle = '#a8794c';
  ctx.beginPath();
  ctx.roundRect(sx0 - 22, y0 - 86, 200, 13, 6);
  ctx.fill();
  ctx.strokeStyle = '#7e5a35';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(sx0 - 22, y0 - 86, 200, 13, 6);
  ctx.stroke();
  for (let j = 0; j < 10; j++) {
    drawBobbin(j, bobX(j, A, c), t);
  }

  let pinRows = 0;
  for (let k = 0; k < 8; k++) {
    if (4 * k + 3 < A) pinRows++;
  }
  const pins = 1 + 2 * pinRows;
  let picots = 0;
  for (let i = 0; i < PICOT_ROWS.length; i++) {
    if (t > PICOT0 + i * PICOT_STEP + 0.1) picots += 2;
  }
  setv(els.rows, pad2(A) + ' / ' + ROWS);
  setv(els.pins, pad2(pins));
  setv(els.picots, picots + ' / 8');
}

new ResizeObserver(layout).observe(canvas);
layout();
draw(0);

let t0 = -1;
function frame(now) {
  if (t0 < 0) t0 = now;
  draw((now - t0) / 1000);
  requestAnimationFrame(frame);
}
document.fonts.ready.then(() => {
  t0 = performance.now();
  requestAnimationFrame(frame);
});
