/**
 * Self-similar Vicsek cross fractal breathing and rotating in crisp monochrome.
 * Each recursion depth carries a phase-shifted spread and counter-rotation so the 625 leaf
 * squares expand, twist, and lock back into a sharp geometric cross.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DEPTH = 4; // 5^4 = 625 leaf squares
const GLOBAL_ROT_SPEED = 0.24; // overall clockwise rotation in radians/sec
const BREATH_SPEED = 1.95; // breathing oscillation frequency in radians/sec
const BREATH_AMP = 0.22; // arm expansion ratio per level
const LEVEL_TWIST = 0.26; // counter-rotation amplitude per recursion level in radians
const WARMUP = 0.7; // seconds offset on load
// ---------------------------------------------------------------------------------------------

const OFFSETS = [
  [0, 0],
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const degEl = document.querySelector('[data-deg]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let cx = 0;
let cy = 0;
let baseSize = 1;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const side = width >= 900;
  baseSize = Math.min(side ? width * 0.44 : width * 0.76, side ? height * 0.72 : height * 0.46);
  cx = side ? width * 0.69 : width * 0.5;
  cy = side ? height * 0.5 : height * 0.69;
}

// Pre-computed per-depth parameters updated once per frame (zero allocations in recursion).
const levelSpread = new Float32Array(DEPTH + 1);
const levelTwist = new Float32Array(DEPTH + 1);
let leafScale = 1;

function drawVicsek(depth, size) {
  if (depth === 0) {
    const s = size * leafScale;
    ctx.fillRect(-s * 0.5, -s * 0.5, s, s);
    return;
  }

  const sub = size / 3;
  const dist = sub * levelSpread[depth];
  const twist = levelTwist[depth];

  for (let i = 0; i < 5; i++) {
    const ox = OFFSETS[i][0] * dist;
    const oy = OFFSETS[i][1] * dist;
    ctx.save();
    ctx.translate(ox, oy);
    if (twist !== 0) ctx.rotate(i === 0 ? -twist * 1.15 : twist);
    drawVicsek(depth - 1, sub);
    ctx.restore();
  }
}

function render(now) {
  const t = now + WARMUP;
  const globalRot = t * GLOBAL_ROT_SPEED;

  for (let d = 1; d <= DEPTH; d++) {
    const wave = Math.sin(t * BREATH_SPEED - d * 0.75);
    levelSpread[d] = 1.0 + BREATH_AMP * (0.45 + 0.55 * wave);
    const dir = d % 2 === 0 ? 1 : -1;
    levelTwist[d] = Math.sin(t * BREATH_SPEED * 0.65 + d * 1.1) * LEVEL_TWIST * dir;
  }
  leafScale = 0.86 + 0.16 * Math.cos(t * BREATH_SPEED);

  ctx.fillStyle = '#f6f6f3';
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural drafting crosshairs and calibration rings.
  const guideR = baseSize * 0.66;
  ctx.strokeStyle = 'rgba(13, 13, 12, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, guideR, 0, Math.PI * 2);
  ctx.moveTo(cx - guideR - 24, cy);
  ctx.lineTo(cx + guideR + 24, cy);
  ctx.moveTo(cx, cy - guideR - 24);
  ctx.lineTo(cx, cy + guideR + 24);
  ctx.stroke();

  // Four corner registration brackets framing the kinetic cross.
  const b = guideR + 10;
  const tick = 14;
  ctx.strokeStyle = 'rgba(13, 13, 12, 0.24)';
  ctx.beginPath();
  ctx.moveTo(cx - b, cy - b + tick); ctx.lineTo(cx - b, cy - b); ctx.lineTo(cx - b + tick, cy - b);
  ctx.moveTo(cx + b - tick, cy - b); ctx.lineTo(cx + b, cy - b); ctx.lineTo(cx + b, cy - b + tick);
  ctx.moveTo(cx - b, cy + b - tick); ctx.lineTo(cx - b, cy + b); ctx.lineTo(cx - b + tick, cy + b);
  ctx.moveTo(cx + b - tick, cy + b); ctx.lineTo(cx + b, cy + b); ctx.lineTo(cx + b, cy + b - tick);
  ctx.stroke();

  // Soft shadow echo rotated slightly behind for stark monochrome depth.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(globalRot - 0.09);
  ctx.fillStyle = 'rgba(13, 13, 12, 0.085)';
  drawVicsek(DEPTH, baseSize);
  ctx.restore();

  // Primary crisp ink Vicsek cross.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(globalRot);
  ctx.fillStyle = '#0d0d0c';
  drawVicsek(DEPTH, baseSize);
  ctx.restore();

  const deg = Math.round(((globalRot * 180) / Math.PI) % 360);
  degEl.textContent = `${String(deg).padStart(3, '0')}°`;
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
