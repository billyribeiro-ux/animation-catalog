/**
 * Parallel coordinates with a pointer brush.
 *
 * 120 tracks each draw a translucent polyline across six axes; every value drifts
 * on its own slow sine, so lines cross and re-sort without ever stopping. The
 * pointer brushes the nearest axis: each line is weighted by how close it passes
 * to the pointer on that axis, brightening toward amber with a marching dash,
 * while the rest stay faint slate. The brush follows the pointer through
 * exponential smoothing so it keeps travelling after the pointer stops, and the
 * closest track's card is labelled at the brush point.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACKS = 120; // number of polylines
const AXES = ['Tempo', 'Energy', 'Loudness', 'Acoustic', 'Valence', 'Live'];
const DRIFT = 0.1; // amplitude of the slow value drift
const SPEED_MIN = 0.25; // slowest drift speed, rad/s
const SPEED_MAX = 0.75; // fastest drift speed, rad/s
const BRUSH_BAND = 0.12; // fraction of the axis height the brush highlights
const FOLLOW = 4.5; // how tightly the brush chases the pointer
const DASH_FLOW = 26; // px/s of the marching dash on brushed lines
// ----------------------------------------------------------------------------------------------

const TWO_PI = Math.PI * 2;
let seed = 5;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const K = AXES.length;
const base = [];
const phase = [];
let driftSpeed = 0;
for (let i = 0; i < TRACKS; i++) {
  const row = [];
  const prow = [];
  for (let k = 0; k < K; k++) {
    row.push(0.12 + rnd() * 0.76);
    prow.push(rnd() * TWO_PI);
  }
  base.push(row);
  phase.push(prow);
}
driftSpeed = Array.from({ length: TRACKS }, () => SPEED_MIN + rnd() * (SPEED_MAX - SPEED_MIN));

const FMT = [
  (v) => `${Math.round(70 + 110 * v)} BPM`,
  (v) => v.toFixed(2),
  (v) => `-${(3 + v * 12).toFixed(1)} dB`,
  (v) => v.toFixed(2),
  (v) => v.toFixed(2),
  (v) => `${Math.round(v * 100)}%`,
];
const SLATE = [122, 150, 190];
const AMBER = [255, 180, 84];

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let unit = 1;
let axX0 = 0;
let axGap = 0;
let axTop = 0;
let axBot = 0;
let bandPx = 0;

let px = 0;
let py = 0;
let bx = 0;
let by = 0;
let hasPointer = false;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.62, Math.min(1.3, Math.min(width / 1280, height / 720)));
  // Start the first axis past the intro copy so the tracks never run under the text.
  const copyRight = document.querySelector('.copy').getBoundingClientRect().right;
  axX0 = Math.min(Math.max(width * 0.3, copyRight + 40 * unit), width * 0.55);
  axGap = (width * 0.93 - axX0) / (K - 1);
  axTop = height * 0.26;
  axBot = height * 0.84;
  bandPx = BRUSH_BAND * (axBot - axTop);
  px = width * 0.5;
  py = height * 0.5;
}

function axisX(k) {
  return axX0 + k * axGap;
}

function lineY(i, k, t) {
  const v = Math.max(0, Math.min(1, base[i][k] + DRIFT * Math.sin(t * driftSpeed[i] + phase[i][k])));
  return axBot - v * (axBot - axTop);
}

hero.addEventListener('pointermove', (e) => {
  const rect = canvas.getBoundingClientRect();
  px = e.clientX - rect.left;
  py = e.clientY - rect.top;
  hasPointer = true;
});

function render(now, dt) {
  const t = now / 1000;
  const kR = 1 - Math.exp(-dt * FOLLOW);
  bx += (px - bx) * kR;
  by += (py - by) * kR;

  let nearestK = 0;
  let bestDx = 1e9;
  for (let k = 0; k < K; k++) {
    const d = Math.abs(axisX(k) - bx);
    if (d < bestDx) {
      bestDx = d;
      nearestK = k;
    }
  }

  ctx.globalAlpha = 1;
  ctx.fillStyle = '#0d1016';
  ctx.fillRect(0, 0, width, height);

  // Axes
  ctx.font = `600 ${Math.round(12 * unit)}px 'Inter Var'`;
  for (let k = 0; k < K; k++) {
    const ax = axisX(k);
    const active = k === nearestK;
    ctx.strokeStyle = active ? 'rgba(214, 226, 238, 0.75)' : 'rgba(214, 226, 238, 0.3)';
    ctx.lineWidth = active ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(ax, axTop);
    ctx.lineTo(ax, axBot);
    ctx.stroke();
    ctx.fillStyle = active ? '#e6ecf2' : 'rgba(230, 236, 242, 0.55)';
    ctx.textAlign = 'center';
    ctx.fillText(AXES[k], ax, axTop - 18 * unit);
    ctx.font = `500 ${Math.round(9.5 * unit)}px 'Inter Var'`;
    ctx.fillStyle = 'rgba(230, 236, 242, 0.3)';
    ctx.fillText(`0${k + 1}`, ax, axTop - 36 * unit);
    ctx.font = `600 ${Math.round(12 * unit)}px 'Inter Var'`;
    if (active) {
      ctx.fillStyle = 'rgba(230, 236, 242, 0.4)';
      for (let tick = 0; tick <= 4; tick++) {
        const ty = axBot - (tick / 4) * (axBot - axTop);
        const val = tick / 4;
        ctx.fillRect(ax - 4 * unit, ty - 0.5, 8 * unit, 1);
        ctx.textAlign = 'left';
        ctx.fillText(FMT[k](val), ax + 10 * unit, ty + 3 * unit);
        ctx.textAlign = 'center';
      }
    }
  }

  // Brush band on the active axis
  const bxk = axisX(nearestK);
  ctx.fillStyle = 'rgba(255, 180, 84, 0.07)';
  ctx.fillRect(bxk - 16 * unit, by - bandPx, 32 * unit, bandPx * 2);
  ctx.strokeStyle = 'rgba(255, 180, 84, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(bxk - 16 * unit, by - bandPx);
  ctx.lineTo(bxk + 16 * unit, by - bandPx);
  ctx.moveTo(bxk - 16 * unit, by + bandPx);
  ctx.lineTo(bxk + 16 * unit, by + bandPx);
  ctx.stroke();

  // Polylines
  let nearestLine = -1;
  let nearestLineD = 1e9;
  for (let i = 0; i < TRACKS; i++) {
    const yAtBrush = lineY(i, nearestK, t);
    const dist = Math.abs(yAtBrush - by);
    if (dist < nearestLineD) {
      nearestLineD = dist;
      nearestLine = i;
    }
    const w = Math.exp(-Math.pow(dist / bandPx, 2));
    ctx.beginPath();
    for (let k = 0; k < K; k++) {
      const x = axisX(k);
      const y = lineY(i, k, t);
      if (k === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    if (w > 0.5) {
      ctx.setLineDash([7 * unit, 8 * unit]);
      ctx.lineDashOffset = -t * DASH_FLOW * unit;
      ctx.lineWidth = 1.7;
    } else {
      ctx.setLineDash([]);
      ctx.lineWidth = 1;
    }
    const mixT = Math.min(1, w * 1.5);
    const r = Math.round(SLATE[0] + (AMBER[0] - SLATE[0]) * mixT);
    const g = Math.round(SLATE[1] + (AMBER[1] - SLATE[1]) * mixT);
    const b = Math.round(SLATE[2] + (AMBER[2] - SLATE[2]) * mixT);
    ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${(0.045 + 0.85 * w).toFixed(3)})`;
    ctx.stroke();
    if (w > 0.5) {
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(0.25 + 0.6 * w).toFixed(3)})`;
      for (let k = 0; k < K; k++) {
        ctx.fillRect(axisX(k) - 1.5, lineY(i, k, t) - 1.5, 3, 3);
      }
    }
  }
  ctx.setLineDash([]);

  // Brush marker and the nearest track's card
  const brushVal = Math.max(0, Math.min(1, 1 - (by - axTop) / (axBot - axTop)));
  ctx.strokeStyle = '#ffb454';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(bxk, by, 9 * unit, 0, TWO_PI);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 180, 84, 0.9)';
  ctx.beginPath();
  ctx.arc(bxk, by, 2.5 * unit, 0, TWO_PI);
  ctx.fill();

  const cardW = 190 * unit;
  const cardH = 52 * unit;
  const cardX = Math.min(width - cardW - 12 * unit, bx + 20 * unit);
  const cardY = Math.max(axTop, Math.min(ayBotSafe(), by - cardH - 16 * unit));
  ctx.fillStyle = 'rgba(10, 13, 20, 0.88)';
  ctx.strokeStyle = 'rgba(255, 180, 84, 0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 6 * unit);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(230, 236, 242, 0.9)';
  ctx.font = `600 ${Math.round(11.5 * unit)}px 'Inter Var'`;
  ctx.fillText(`track ${String(nearestLine + 1).padStart(3, '0')}`, cardX + 12 * unit, cardY + 20 * unit);
  ctx.fillStyle = 'rgba(230, 236, 242, 0.55)';
  ctx.font = `500 ${Math.round(11 * unit)}px 'Inter Var'`;
  ctx.fillText(
    `${AXES[nearestK]} ${FMT[nearestK](brushVal)} · ${FMT[nearestK](
      Math.max(0, Math.min(1, 1 - (lineY(nearestLine, nearestK, t) - axTop) / (axBot - axTop))),
    )}`,
    cardX + 12 * unit,
    cardY + 38 * unit,
  );
}

function ayBotSafe() {
  return axBot - 60 * unit;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.25, Math.max(0.001, (now - last) / 1000));
  last = now;
  render(now, dt);
  requestAnimationFrame(frame);
}

try {
  await Promise.all([
    document.fonts.load('600 12px "Inter Var"'),
    document.fonts.load('500 11px "Inter Var"'),
    document.fonts.load("600 11.5px 'Inter Var'"),
  ]);
} catch {
  /* fonts are optional */
}

new ResizeObserver(layout).observe(hero);
layout();
bx = px;
by = py;
requestAnimationFrame(frame);
