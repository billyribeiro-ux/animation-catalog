/**
 * Neon tube trace cursor: pointer movement deposits timestamped spline nodes rendered as a
 * multi-layer glowing neon plasma tube whose tail continuously retracts by fractional arc age.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRAIL_LIFE = 0.92; // seconds before a trail point finishes retracting at the tail
const TUBE_WIDTH = 18; // px width of the mid plasma sheath near the leading tip
const BLOOM_WIDTH = 56; // px outer atmospheric neon halo width
const MIN_SPACING = 6; // minimum px distance between stored pointer samples
const MAX_POINTS = 140; // cap on stored spline points
const HEAD_COLOR = '#00f2ff'; // electric cyan plasma at the active cursor tip
const TAIL_COLOR = '#ff2a9d'; // hot magenta discharge toward the retracting tail
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const statusEl = document.querySelector('[data-status]');
const lengthEl = document.querySelector('[data-length]');
const voltageEl = document.querySelector('[data-voltage]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1280;
let height = 720;

// Pre-render soft radial glow sprites once so the frame loop allocates zero gradients.
function makeGlowSprite(inner, outer, size = 128) {
  const sprite = document.createElement('canvas');
  sprite.width = size;
  sprite.height = size;
  const sctx = sprite.getContext('2d');
  const g = sctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.35, outer);
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  sctx.fillStyle = g;
  sctx.fillRect(0, 0, size, size);
  return sprite;
}

const headGlow = makeGlowSprite('rgba(220, 255, 255, 0.95)', 'rgba(0, 240, 255, 0.35)');
const tailGlow = makeGlowSprite('rgba(255, 160, 220, 0.8)', 'rgba(255, 42, 157, 0.25)');

const points = [];
let hasPointerMoved = false;

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

// Seed an initial neon signature curve in the upper-right before the pointer enters.
function seedStandbyArc(nowSec) {
  points.length = 0;
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const x = width * (0.48 + u * 0.36);
    const y = height * (0.28 + Math.sin(u * Math.PI * 1.35) * 0.14 - u * 0.05);
    points.push({ x, y, t: nowSec - (1 - u) * 0.42 });
  }
}

function pushPointer(x, y, nowSec) {
  if (!hasPointerMoved) {
    hasPointerMoved = true;
    points.length = 0;
    statusEl.textContent = 'Plasma Live';
  }
  const prev = points[points.length - 1];
  if (!prev) {
    points.push({ x, y, t: nowSec });
    return;
  }
  const dist = Math.hypot(x - prev.x, y - prev.y);
  if (dist < MIN_SPACING) {
    prev.x = x;
    prev.y = y;
    prev.t = nowSec;
    return;
  }
  // Subdivide long jumps smoothly so fast pointer sweeps stay rounded.
  const segments = Math.max(1, Math.min(10, Math.floor(dist / 22)));
  for (let s = 1; s <= segments; s++) {
    const f = s / segments;
    points.push({
      x: prev.x + (x - prev.x) * f,
      y: prev.y + (y - prev.y) * f,
      t: prev.t + (nowSec - prev.t) * f,
    });
  }
  if (points.length > MAX_POINTS) points.splice(0, points.length - MAX_POINTS);
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  pushPointer(event.clientX - rect.left, event.clientY - rect.top, performance.now() / 1000);
});

// Trim expired tail points with fractional interpolation so retraction never pops.
function getActiveCurve(nowSec) {
  const cutoff = nowSec - TRAIL_LIFE;
  while (points.length > 2 && points[1].t < cutoff) {
    points.shift();
  }
  if (points.length < 2) return [];
  if (points[points.length - 1].t < cutoff) {
    points.length = 0;
    return [];
  }

  const active = [];
  if (points[0].t < cutoff && points[1].t >= cutoff) {
    const span = Math.max(0.0001, points[1].t - points[0].t);
    const f = Math.max(0, Math.min(1, (cutoff - points[0].t) / span));
    active.push({
      x: points[0].x + (points[1].x - points[0].x) * f,
      y: points[0].y + (points[1].y - points[0].y) * f,
      age: 0,
    });
  } else {
    active.push({
      x: points[0].x,
      y: points[0].y,
      age: Math.max(0, Math.min(1, 1 - (nowSec - points[0].t) / TRAIL_LIFE)),
    });
  }
  for (let i = 1; i < points.length; i++) {
    active.push({
      x: points[i].x,
      y: points[i].y,
      age: Math.max(0, Math.min(1, 1 - (nowSec - points[i].t) / TRAIL_LIFE)),
    });
  }
  return active;
}

function drawTaperedPass(curve, baseWidth, colorFn, alphaMul) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 1; i < curve.length; i++) {
    const p0 = curve[i - 1];
    const p1 = curve[i];
    const u = i / (curve.length - 1);
    const taper = Math.pow(u, 0.55) * (0.25 + 0.75 * p1.age);
    const w = Math.max(0.8, baseWidth * taper);
    ctx.strokeStyle = colorFn(u, taper * alphaMul);
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }
}

function mixHex(u, alpha) {
  const r = Math.round(255 * (1 - u));
  const g = Math.round(42 + (242 - 42) * u);
  const b = Math.round(157 + (255 - 157) * u);
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
}

function render(nowSec) {
  ctx.clearRect(0, 0, width, height);

  if (!hasPointerMoved) {
    // Keep standby curve alive gently before the visitor moves across the darkroom.
    const shift = nowSec - (points[points.length - 1]?.t ?? nowSec);
    if (points.length === 0 || shift > 0.35) seedStandbyArc(nowSec);
  }

  const curve = getActiveCurve(nowSec);
  if (curve.length < 2) {
    lengthEl.textContent = '000 px';
    voltageEl.textContent = '04.2 kV';
    return;
  }

  let totalLen = 0;
  for (let i = 1; i < curve.length; i++) {
    totalLen += Math.hypot(curve[i].x - curve[i - 1].x, curve[i].y - curve[i - 1].y);
  }
  lengthEl.textContent = `${String(Math.round(totalLen)).padStart(3, '0')} px`;
  voltageEl.textContent = `${(8.6 + Math.min(9.8, totalLen / 75)).toFixed(1)} kV`;

  const flicker = 0.92 + 0.08 * Math.sin(nowSec * 34);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 1. Wide atmospheric plasma bloom.
  drawTaperedPass(curve, BLOOM_WIDTH, (u, a) => mixHex(u, a * 0.24 * flicker), 1);
  // 2. Mid neon gas sheath.
  drawTaperedPass(curve, TUBE_WIDTH, (u, a) => mixHex(u, a * 0.65 * flicker), 1);
  // 3. Bright ionized inner glass tube.
  drawTaperedPass(
    curve,
    TUBE_WIDTH * 0.44,
    (u, a) => `rgba(${Math.round(255 - u * 80)}, ${Math.round(170 + u * 85)}, 255, ${(a * 0.92).toFixed(3)})`,
    1,
  );
  // 4. White-hot filament core.
  drawTaperedPass(curve, 2.8, (_, a) => `rgba(255, 255, 255, ${(a * 0.98).toFixed(3)})`, 1);

  const head = curve[curve.length - 1];
  const tail = curve[0];
  const headR = 54 * flicker;
  const tailR = 32 * flicker;
  ctx.drawImage(headGlow, head.x - headR, head.y - headR, headR * 2, headR * 2);
  ctx.drawImage(tailGlow, tail.x - tailR, tail.y - tailR, tailR * 2, tailR * 2);
  ctx.restore();
}

resize();
seedStandbyArc(performance.now() / 1000);
render(performance.now() / 1000);
new ResizeObserver(resize).observe(stage);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
