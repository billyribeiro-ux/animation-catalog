/**
 * Koch snowflake interpolating smoothly across recursion levels 0 through 4.
 * Each new tier raises its equilateral peaks continuously from the edge midpoint to full apex,
 * keeping every transition seamless without discrete pops.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_LEVEL = 4; // highest Koch recursion tier (3 * 4^4 = 768 edges)
const CYCLE_SECONDS = 9.2; // seconds to climb from level 0 to MAX_LEVEL and return
const ROTATION_SPEED = 0.22; // slow crystalline rotation in radians per second
const WARMUP = 0.0; // initial cycle offset so frame 0 opens near early triangle-to-star morph
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const orderEl = document.querySelector('[data-order]');
const edgesEl = document.querySelector('[data-edges]');
const perimEl = document.querySelector('[data-perim]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const SQRT3_OVER_6 = Math.sqrt(3) / 6;

let width = 1280;
let height = 720;
let centerX = 820;
let centerY = 360;
let baseRadius = 240;
let bgGlow = null;
let crystalFill = null;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const side = width >= 900;
  centerX = side ? width * 0.65 : width * 0.5;
  centerY = side ? height * 0.5 : height * 0.6;
  baseRadius = Math.min(side ? width * 0.28 : width * 0.38, height * 0.38);

  bgGlow = ctx.createRadialGradient(centerX, centerY, 20, centerX, centerY, baseRadius * 1.85);
  bgGlow.addColorStop(0, 'rgba(66, 165, 245, 0.16)');
  bgGlow.addColorStop(0.55, 'rgba(118, 92, 232, 0.07)');
  bgGlow.addColorStop(1, 'rgba(7, 13, 24, 0)');

  crystalFill = ctx.createRadialGradient(centerX, centerY, 10, centerX, centerY, baseRadius * 1.15);
  crystalFill.addColorStop(0, 'rgba(155, 224, 255, 0.24)');
  crystalFill.addColorStop(0.65, 'rgba(79, 156, 249, 0.11)');
  crystalFill.addColorStop(1, 'rgba(147, 112, 255, 0.04)');
}

function smoothstep(x) {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
}

// Subdivide polygon edges once, lifting each midpoint outward by peakScale (0..1)
function subdivide(pts, peakScale) {
  const n = pts.length;
  const out = new Array(n * 4);
  const lift = SQRT3_OVER_6 * peakScale;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const p1x = a[0] + dx / 3;
    const p1y = a[1] + dy / 3;
    const p2x = a[0] + (dx * 2) / 3;
    const p2y = a[1] + (dy * 2) / 3;
    // Clockwise polygon on screen => outward normal is (dy, -dx)
    const pkx = a[0] + dx * 0.5 + dy * lift;
    const pky = a[1] + dy * 0.5 - dx * lift;
    const o = i * 4;
    out[o] = a;
    out[o + 1] = [p1x, p1y];
    out[o + 2] = [pkx, pky];
    out[o + 3] = [p2x, p2y];
  }
  return out;
}

function buildSnowflake(radius, angleOffset, levelFloat) {
  let pts = [];
  for (let i = 0; i < 3; i++) {
    const a = angleOffset - Math.PI / 2 + (i * Math.PI * 2) / 3;
    pts.push([centerX + Math.cos(a) * radius, centerY + Math.sin(a) * radius]);
  }
  const full = Math.min(MAX_LEVEL - 1, Math.floor(levelFloat));
  const frac = smoothstep(levelFloat - full);
  for (let s = 0; s < full; s++) {
    pts = subdivide(pts, 1);
  }
  if (frac > 0.001) {
    pts = subdivide(pts, frac);
  }
  return pts;
}

function tracePoly(pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.closePath();
}

function render(now) {
  const t = now + WARMUP;
  // Triangle wave across [0, MAX_LEVEL] with gentle ease near endpoints
  const phase = (t % CYCLE_SECONDS) / CYCLE_SECONDS;
  const tri = phase < 0.5 ? phase * 2 : (1 - phase) * 2;
  const levelFloat = tri * MAX_LEVEL;
  const rot = t * ROTATION_SPEED;

  ctx.fillStyle = '#070d18';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = bgGlow;
  ctx.fillRect(0, 0, width, height);

  // Polar construction rings and symmetry axes
  ctx.strokeStyle = 'rgba(130, 185, 240, 0.1)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(centerX, centerY, baseRadius * 1.16, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.arc(centerX, centerY, baseRadius * 0.72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = 'rgba(130, 185, 240, 0.08)';
  for (let i = 0; i < 6; i++) {
    const a = rot + (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(centerX, centerY);
    ctx.lineTo(centerX + Math.cos(a) * baseRadius * 1.24, centerY + Math.sin(a) * baseRadius * 1.24);
    ctx.stroke();
  }

  // Outer ghost silhouette at level + 0.6 for crystalline depth
  const outerGhost = buildSnowflake(baseRadius * 1.12, rot * 0.5, Math.min(MAX_LEVEL, levelFloat * 0.75 + 0.5));
  tracePoly(outerGhost);
  ctx.strokeStyle = 'rgba(155, 130, 255, 0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Primary morphing Koch snowflake
  const mainPts = buildSnowflake(baseRadius, rot, levelFloat);
  tracePoly(mainPts);
  ctx.fillStyle = crystalFill;
  ctx.fill();

  // Soft outer frost halo pass + crisp specular white-cyan edge
  ctx.strokeStyle = 'rgba(111, 212, 255, 0.34)';
  ctx.lineWidth = 6.5;
  ctx.lineJoin = 'round';
  ctx.stroke();

  ctx.strokeStyle = '#d7f4ff';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Inner counter-rotating nested Koch echo
  const innerPts = buildSnowflake(baseRadius * 0.52, -rot * 1.25, Math.max(0.2, levelFloat - 0.8));
  tracePoly(innerPts);
  ctx.strokeStyle = 'rgba(140, 216, 255, 0.42)';
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // Sparkle glints on emerging peaks of the active recursion tier
  const stride = mainPts.length > 192 ? 8 : 4;
  ctx.fillStyle = '#ffffff';
  for (let i = 2; i < mainPts.length; i += stride) {
    const pt = mainPts[i];
    ctx.beginPath();
    ctx.arc(pt[0], pt[1], 2.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Update mathematical readouts
  const activeTier = Math.ceil(Math.max(0.01, levelFloat));
  const edgeCount = 3 * Math.pow(4, activeTier);
  const perimRatio = Math.pow(4 / 3, levelFloat);
  orderEl.textContent = levelFloat.toFixed(2);
  edgesEl.textContent = String(edgeCount).padStart(3, '0');
  perimEl.textContent = `${perimRatio.toFixed(2)}×`;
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
