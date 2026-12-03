/**
 * Snowflake Koch Fractal.
 * A glowing Koch snowflake smoothly iterates edge subdivisions from depth 0 through depth 4
 * via fractional peak interpolation while rotating gently around the viewport center.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_DEPTH = 4; // maximum recursive subdivision depth (768 edges)
const CYCLE_SECONDS = 7.4; // seconds for a full 0 -> MAX_DEPTH -> 0 morph
const ROTATION_SPEED = 0.26; // radians per second gentle center rotation
const RADIUS_RATIO = 0.36; // circumradius relative to min(width, height)
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const depthEl = document.querySelector('[data-depth]');
const edgesEl = document.querySelector('[data-edges]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const SQRT3_OVER_6 = Math.sqrt(3) / 6;

let width = 1;
let height = 1;
let bgGrad = null;

function makeStarGlow() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(235, 252, 255, 0.95)');
  grad.addColorStop(0.32, 'rgba(116, 218, 255, 0.42)');
  grad.addColorStop(1, 'rgba(70, 160, 255, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return c;
}

const starGlow = makeStarGlow();

// Subdivide a closed polygon by one Koch step with peak height scaled by `morph` in [0, 1].
function subdivideKoch(points, morph) {
  const out = [];
  const count = points.length;
  const hScale = SQRT3_OVER_6 * morph;

  for (let i = 0; i < count; i++) {
    const a = points[i];
    const b = points[(i + 1) % count];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];

    const p1x = a[0] + dx / 3;
    const p1y = a[1] + dy / 3;
    const p2x = a[0] + (dx * 2) / 3;
    const p2y = a[1] + (dy * 2) / 3;

    // Outward normal for clockwise screen-space triangle (y increases downward).
    const midX = (a[0] + b[0]) * 0.5;
    const midY = (a[1] + b[1]) * 0.5;
    const peakX = midX + dy * hScale;
    const peakY = midY - dx * hScale;

    out.push(a);
    if (morph > 0.002) {
      out.push([p1x, p1y], [peakX, peakY], [p2x, p2y]);
    }
  }
  return out;
}

function buildTriangle(cx, cy, r, angle) {
  const pts = [];
  for (let i = 0; i < 3; i++) {
    const a = angle - Math.PI / 2 + (i * Math.PI * 2) / 3;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}

function traceClosed(pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.closePath();
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const cx = width * 0.5;
  const cy = height * 0.47;
  bgGrad = ctx.createRadialGradient(cx, cy, 18, cx, cy, Math.max(width, height) * 0.68);
  bgGrad.addColorStop(0, '#0f233c');
  bgGrad.addColorStop(0.45, '#091526');
  bgGrad.addColorStop(1, '#060e19');
}

function render(now) {
  // Start slightly into the cycle so frame 0 already reveals level-1 sprouting into level-2.
  const t = now + 1.05;
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  const cx = width * 0.5;
  const cy = height * 0.47;
  const radius = Math.min(width, height) * RADIUS_RATIO;
  const angle = t * ROTATION_SPEED;

  // Smooth ping-pong depth across [0.35, MAX_DEPTH].
  const phase = (t % CYCLE_SECONDS) / CYCLE_SECONDS;
  const triWave = phase < 0.58 ? phase / 0.58 : (1 - phase) / 0.42;
  const level = 0.45 + triWave * (MAX_DEPTH - 0.45);
  const fullSteps = Math.floor(level);
  const rawFrac = level - fullSteps;
  const frac = rawFrac * rawFrac * (3 - 2 * rawFrac);

  // Subtle calibrated polar construction rings behind the crystal.
  ctx.strokeStyle = 'rgba(130, 198, 255, 0.08)';
  ctx.lineWidth = 1;
  for (let r = 0.48; r <= 1.24; r += 0.38) {
    ctx.beginPath();
    ctx.arc(cx, cy, radius * r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Faint radial symmetry axes rotating with the snowflake.
  ctx.strokeStyle = 'rgba(130, 198, 255, 0.07)';
  for (let k = 0; k < 6; k++) {
    const a = angle - Math.PI / 2 + (k * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * radius * 1.18, cy + Math.sin(a) * radius * 1.18);
    ctx.stroke();
  }

  const baseTri = buildTriangle(cx, cy, radius, angle);
  let poly = baseTri;
  for (let d = 0; d < fullSteps; d++) {
    poly = subdivideKoch(poly, 1);
  }
  const prevPoly = poly;
  if (fullSteps < MAX_DEPTH) {
    poly = subdivideKoch(poly, frac);
  }

  // Ghosted base triangle and previous iteration outline so subdivision growth is unmistakable.
  traceClosed(baseTri);
  ctx.strokeStyle = 'rgba(125, 205, 255, 0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();

  if (prevPoly !== poly) {
    traceClosed(prevPoly);
    ctx.strokeStyle = 'rgba(140, 220, 255, 0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Translucent crystalline interior fill.
  traceClosed(poly);
  ctx.fillStyle = 'rgba(92, 198, 255, 0.085)';
  ctx.fill();

  // Multi-pass luminous glow stroke (wide soft halo + cyan core + crisp frost edge).
  ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = 'lighter';

  ctx.strokeStyle = 'rgba(66, 196, 255, 0.24)';
  ctx.lineWidth = 10;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(128, 228, 255, 0.52)';
  ctx.lineWidth = 3.8;
  ctx.stroke();

  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = '#e8f9ff';
  ctx.lineWidth = 1.45;
  ctx.stroke();

  // Delicate inner nested scaled echo snowflake for crystalline depth.
  const innerTri = buildTriangle(cx, cy, radius * 0.42, -angle * 0.6 + Math.PI / 3);
  let innerPoly = innerTri;
  for (let d = 0; d < Math.min(2, fullSteps); d++) {
    innerPoly = subdivideKoch(innerPoly, 1);
  }
  traceClosed(innerPoly);
  ctx.strokeStyle = 'rgba(146, 228, 255, 0.28)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Pre-rendered frost star glints at the six primary star tips.
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.85;
  for (let k = 0; k < 6; k++) {
    const a = angle - Math.PI / 2 + (k * Math.PI) / 3;
    const tipR = k % 2 === 0 ? radius : radius * (0.577 + 0.423 * Math.min(1, level));
    const gx = cx + Math.cos(a) * tipR;
    const gy = cy + Math.sin(a) * tipR;
    const size = k % 2 === 0 ? 28 : 20;
    ctx.drawImage(starGlow, gx - size, gy - size, size * 2, size * 2);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  depthEl.textContent = level.toFixed(2);
  edgesEl.textContent = String(poly.length).padStart(3, '0');
}

new ResizeObserver(() => {
  layout();
  render(performance.now() / 1000);
}).observe(hero);

layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
