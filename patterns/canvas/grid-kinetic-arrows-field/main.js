/**
 * Kinetic arrows field on canvas.
 *
 * A matrix of crisp arrows covers the page. Two focal points ride slow Lissajous orbits; each
 * arrow aims at the weighted direction of the foci (inverse-square pull), and its current
 * angle eases toward that target, so the whole field visibly re-orients as the foci drift.
 * Arrows are batched into four weight buckets so the frame draws four stroked paths.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 42; // arrows across
const ROWS = 24; // arrows down
const RESPONSE = 5.2; // how quickly an arrow re-aims (per second)
const SIGMA = 240; // px — influence radius of a focal point
const FOCI = [
  { ax: 0.50, ay: 0.46, sx: 0.30, sy: 0.24, fx: 0.52, fy: 0.34, ph: 0.0 },
  { ax: 0.50, ay: 0.54, sx: 0.26, sy: 0.30, fx: 0.31, fy: 0.44, ph: 2.1 },
];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const copy = document.querySelector('.copy');
const readout = document.querySelector('.readout');
const readArrows = document.querySelector('[data-read-arrows]');
const readSpin = document.querySelector('[data-read-spin]');
const readPhase = document.querySelector('[data-read-phase]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const TOTAL = COLS * ROWS;
const angle = new Float32Array(TOTAL);
const weight = new Float32Array(TOTAL);
const pxArr = new Float32Array(TOTAL);
const pyArr = new Float32Array(TOTAL);
const focusX = new Float32Array(FOCI.length);
const focusY = new Float32Array(FOCI.length);

let width = 1, height = 1, cell = 14, ox = 0, oy = 0;
let spin = 0;
let lastSpin = '', lastArrows = '';
// quiet zones kept clear of arrows so the type stays legible
const zones = [];

function inZone(x, y) {
  for (let z = 0; z < zones.length; z++) {
    const q = zones[z];
    if (x >= q[0] && x <= q[0] + q[2] && y >= q[1] && y <= q[1] + q[3]) return true;
  }
  return false;
}

const BUCKETS = [0.1, 0.26, 0.5];
const STYLES = [
  'rgba(28, 25, 19, 0.16)',
  'rgba(28, 25, 19, 0.36)',
  'rgba(28, 25, 19, 0.64)',
  '#c8451f',
];

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const pad = Math.min(width, height) * 0.045;
  cell = Math.max(9, Math.min((width - pad * 2) / COLS, (height - pad * 2) / ROWS));
  ox = (width - cell * COLS) / 2;
  oy = (height - cell * ROWS) / 2;
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      pxArr[y * COLS + x] = ox + (x + 0.5) * cell;
      pyArr[y * COLS + x] = oy + (y + 0.5) * cell;
    }
  }
  zones.length = 0;
  zones.push(
    [copy.offsetLeft - 20, copy.offsetTop - 14, copy.offsetWidth + 40, copy.offsetHeight + 28],
    [readout.offsetLeft - 14, readout.offsetTop - 12, readout.offsetWidth + 28, readout.offsetHeight + 24],
  );
}

function aimsAt(index, x, y) {
  let dx = focusX[0] - x, dy = focusY[0] - y;
  angle[index] = Math.atan2(dy, dx);
}

function update(now, dt) {
  const sigma2 = SIGMA * SIGMA;
  for (let f = 0; f < FOCI.length; f++) {
    const p = FOCI[f];
    focusX[f] = width * (p.ax + p.sx * Math.sin(now * p.fx + p.ph));
    focusY[f] = height * (p.ay + p.sy * Math.sin(now * p.fy + p.ph * 1.7));
  }
  const relax = 1 - Math.exp(-dt * RESPONSE);
  let spinSum = 0;
  for (let i = 0; i < TOTAL; i++) {
    const x = pxArr[i], y = pyArr[i];
    let vx = 0, vy = 0, best = 0;
    for (let f = 0; f < FOCI.length; f++) {
      const dx = focusX[f] - x, dy = focusY[f] - y;
      const d2 = dx * dx + dy * dy;
      const wgt = 1 / (1 + d2 / sigma2);
      const inv = wgt / Math.sqrt(d2 + 1);
      vx += dx * inv;
      vy += dy * inv;
      if (wgt > best) best = wgt;
    }
    let target = angle[i];
    if (vx * vx + vy * vy > 1e-8) target = Math.atan2(vy, vx);
    let diff = target - angle[i];
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    const step = diff * relax;
    angle[i] += step;
    spinSum += Math.abs(step);
    weight[i] = best;
  }
  spin = dt > 0 ? (spinSum / TOTAL / dt) * 180 / Math.PI : 0;
}

function render(now) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#f4f0e7';
  ctx.fillRect(0, 0, width, height);

  // quiet registration dots behind the field
  ctx.fillStyle = 'rgba(28, 25, 19, 0.05)';
  for (let y = 0; y <= ROWS; y += 2) {
    for (let x = 0; x <= COLS; x += 2) {
      ctx.fillRect(ox + x * cell - 0.7, oy + y * cell - 0.7, 1.4, 1.4);
    }
  }

  const hl = cell * 0.31;
  const wing = cell * 0.26;
  for (let b = 0; b < 4; b++) {
    ctx.strokeStyle = STYLES[b];
    ctx.lineWidth = Math.max(1.1, cell * 0.075);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < TOTAL; i++) {
      const w = weight[i];
      const bucket = w < BUCKETS[0] ? 0 : w < BUCKETS[1] ? 1 : w < BUCKETS[2] ? 2 : 3;
      if (bucket !== b) continue;
      const x = pxArr[i], y = pyArr[i];
      if (inZone(x, y)) continue;
      const a = angle[i];
      const ca = Math.cos(a), sa = Math.sin(a);
      const tx = x + ca * hl, ty = y + sa * hl;
      ctx.moveTo(x - ca * hl * 0.7, y - sa * hl * 0.7);
      ctx.lineTo(tx, ty);
      const w1 = a + 2.6, w2 = a - 2.6;
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx + Math.cos(w1) * wing, ty + Math.sin(w1) * wing);
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx + Math.cos(w2) * wing, ty + Math.sin(w2) * wing);
    }
    ctx.stroke();
  }

  // focal points: a ring, a tick cross and a slow pulse
  for (let f = 0; f < FOCI.length; f++) {
    const fx = focusX[f], fy = focusY[f];
    if (inZone(fx, fy)) continue;
    const pulse = cell * (0.3 + 0.05 * Math.sin(now * 2.2 + f * 2.4));
    ctx.strokeStyle = 'rgba(28, 25, 19, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(fx, fy, pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(fx - cell * 0.5, fy);
    ctx.lineTo(fx - cell * 0.2, fy);
    ctx.moveTo(fx + cell * 0.2, fy);
    ctx.lineTo(fx + cell * 0.5, fy);
    ctx.moveTo(fx, fy - cell * 0.5);
    ctx.lineTo(fx, fy - cell * 0.2);
    ctx.moveTo(fx, fy + cell * 0.2);
    ctx.lineTo(fx, fy + cell * 0.5);
    ctx.stroke();
    ctx.fillStyle = '#c8451f';
    ctx.beginPath();
    ctx.arc(fx, fy, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  const deg = String(Math.round(spin)).padStart(3, '0');
  if (deg !== lastSpin) {
    readSpin.textContent = `${deg}°/s`;
    lastSpin = deg;
  }
}

new ResizeObserver(layout).observe(hero);
layout();
{
  for (let f = 0; f < FOCI.length; f++) {
    const p = FOCI[f];
    focusX[f] = width * (p.ax + p.sx * Math.sin(p.ph));
    focusY[f] = height * (p.ay + p.sy * Math.sin(p.ph * 1.7));
  }
  for (let i = 0; i < TOTAL; i++) aimsAt(i, pxArr[i], pyArr[i]);
}
render(performance.now() / 1000);

let lastMs = performance.now();
function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.34, Math.max(0, (nowMs - lastMs) / 1000));
  lastMs = nowMs;
  update(now, dt);
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
