/**
 * Recursive Pythagoras tree swaying gently in oscillating wind angles.
 * Driven purely by wall-clock time so every frame smoothly reflects wind tilt across the canopy.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_DEPTH = 10; // recursion depth (2^(depth+1) - 1 total squares)
const BASE_ANGLE = Math.PI / 4; // resting 45-degree symmetric split angle
const SWAY_AMPLITUDE = 0.34; // radians of wind-driven angle oscillation (~19.5 deg)
const WIND_SPEED = 1.35; // radians per second of primary wind wave
const PHASE_LAG = 0.26; // ripple delay across deeper canopy tiers
const LEAF_COUNT = 36; // drifting blossom petals carried across the sky
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const angleEl = document.querySelector('[data-angle]');
const windEl = document.querySelector('[data-wind]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1280;
let height = 720;
let skyGrad = null;

// Earthy woodblock palette from umber trunk through moss boughs to terracotta-gold leaves
const DEPTH_COLORS = [
  '#352821',
  '#413227',
  '#4d3f2f',
  '#4c5338',
  '#496643',
  '#567b4d',
  '#6c9255',
  '#93a659',
  '#c48744',
  '#d26a3b',
  '#e08952',
];

const petals = [];
let seed = 4201;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}
for (let i = 0; i < LEAF_COUNT; i++) {
  petals.push({
    x: rand(),
    y: rand(),
    speed: 0.04 + rand() * 0.07,
    drift: rand() * Math.PI * 2,
    size: 3 + rand() * 4.2,
    warm: rand() > 0.35,
  });
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0, '#f8f3e8');
  skyGrad.addColorStop(0.68, '#f1e9d8');
  skyGrad.addColorStop(1, '#e7dcc7');
}

// Precompute trig values per recursion depth each frame so the recursive draw does pure arithmetic
const cosTable = new Float64Array(MAX_DEPTH + 1);
const sinTable = new Float64Array(MAX_DEPTH + 1);

function drawBranch(ax, ay, bx, by, depth) {
  const vx = bx - ax;
  const vy = by - ay;
  // Outward upward vector perpendicular to base A->B in screen coordinates
  const ux = vy;
  const uy = -vx;

  const dx = ax + ux;
  const dy = ay + uy;
  const cx = bx + ux;
  const cy = by + uy;

  ctx.fillStyle = DEPTH_COLORS[depth];
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.lineTo(cx, cy);
  ctx.lineTo(dx, dy);
  ctx.closePath();
  ctx.fill();

  if (depth < 5) {
    ctx.strokeStyle = 'rgba(246, 241, 230, 0.22)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  if (depth >= MAX_DEPTH) return;

  const ca = cosTable[depth];
  const sa = sinTable[depth];
  const c2 = ca * ca;
  const cs = ca * sa;

  // Right-triangle apex E above edge D->C
  const ex = dx + vx * c2 + ux * cs;
  const ey = dy + vy * c2 + uy * cs;

  drawBranch(dx, dy, ex, ey, depth + 1);
  drawBranch(ex, ey, cx, cy, depth + 1);
}

function render(now) {
  // Phase offset so initial frame begins distinctly leaned to one side and sweeps across center
  const t = now + 1.15;
  const wind = Math.sin(t * WIND_SPEED) * 0.85 + Math.sin(t * WIND_SPEED * 2.1 + 0.7) * 0.15;
  const trunkAlpha = BASE_ANGLE + wind * SWAY_AMPLITUDE;

  for (let d = 0; d <= MAX_DEPTH; d++) {
    const gust = Math.sin(t * WIND_SPEED - d * PHASE_LAG) * 0.86
      + Math.sin(t * WIND_SPEED * 2.1 - d * 0.18 + 0.7) * 0.14;
    const alpha = BASE_ANGLE + gust * SWAY_AMPLITUDE;
    cosTable[d] = Math.cos(alpha);
    sinTable[d] = Math.sin(alpha);
  }

  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // Soft rising sun disc behind canopy
  const side = width >= 900;
  const treeX = side ? width * 0.68 : width * 0.5;
  const groundY = height * 0.91;
  ctx.fillStyle = 'rgba(218, 128, 72, 0.12)';
  ctx.beginPath();
  ctx.arc(treeX + width * 0.05, height * 0.36, Math.min(width, height) * 0.21, 0, Math.PI * 2);
  ctx.fill();

  // Flowing wind streamlines across the upper sky
  ctx.strokeStyle = 'rgba(75, 86, 75, 0.11)';
  ctx.lineWidth = 1.2;
  for (let s = 0; s < 5; s++) {
    const sy = height * (0.16 + s * 0.13);
    const shift = ((t * (70 + s * 14)) % (width + 260)) - 130;
    ctx.beginPath();
    for (let k = 0; k <= 24; k++) {
      const px = shift + k * 14;
      const py = sy + Math.sin(px * 0.012 + t * 2 + s) * (10 + wind * 8);
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // Horizon baseline
  ctx.strokeStyle = 'rgba(28, 36, 29, 0.2)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(width * 0.06, groundY);
  ctx.lineTo(width * 0.94, groundY);
  ctx.stroke();

  // Draw the recursive Pythagoras tree cleanly clear of the left editorial copy
  const trunkSize = Math.min(width * (side ? 0.084 : 0.125), height * 0.148);
  const leanOffset = Math.sin(t * WIND_SPEED) * trunkSize * 0.08;
  drawBranch(
    treeX - trunkSize * 0.5 + leanOffset,
    groundY,
    treeX + trunkSize * 0.5 + leanOffset,
    groundY,
    0,
  );

  // Drifting autumn leaves moving with the prevailing breeze
  for (let i = 0; i < petals.length; i++) {
    const p = petals[i];
    const px = ((p.x + t * p.speed * (0.9 + wind * 0.4)) % 1.12) * width - width * 0.06;
    const py = ((p.y + Math.sin(t * 1.4 + p.drift) * 0.06 + t * 0.025) % 0.92) * height;
    const rot = t * 2.1 + p.drift + wind;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.fillStyle = p.warm ? 'rgba(210, 106, 59, 0.72)' : 'rgba(110, 146, 85, 0.65)';
    ctx.beginPath();
    ctx.ellipse(0, 0, p.size, p.size * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  angleEl.textContent = `${(trunkAlpha * (180 / Math.PI)).toFixed(1)}°`;
  windEl.textContent = `${wind >= 0 ? '+' : ''}${wind.toFixed(2)}`;
}

layout();
render(0);

new ResizeObserver(() => {
  layout();
  render(performance.now() / 1000);
}).observe(hero);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
