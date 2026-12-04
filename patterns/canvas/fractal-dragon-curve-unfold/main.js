/**
 * Heighway dragon curve folding and unfolding continuously along a glowing golden spine.
 * Every generation pivots smoothly from 180 deg (unfolded straight spine) to 90 deg (full
 * Heighway dragon) with a staggered cascade across fold orders.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ORDER = 11; // recursion order (2^11 = 2048 segments)
const CYCLE_SECONDS = 6.8; // seconds for one complete unfold-and-fold cycle
const GENERATION_STAGGER = 0.048; // phase cascade across fold generations
const WARMUP = 0.9; // clock offset so frame 0 opens mid-fold
const COLOR_BANDS = 16; // gradient color slices along the golden dragon spine
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const angleEl = document.querySelector('[data-angle]');
const ratioEl = document.querySelector('[data-ratio]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const POINT_COUNT = (1 << ORDER) + 1;

// Pre-allocated coordinate buffers (zero allocations per frame)
const px = new Float32Array(POINT_COUNT);
const py = new Float32Array(POINT_COUNT);
const refX = new Float32Array(POINT_COUNT);
const refY = new Float32Array(POINT_COUNT);

let width = 1280;
let height = 720;
let stageCx = 820;
let stageCy = 360;
let stageSpan = 520;
let auraGrad = null;

// Pre-baked golden spark sprite for primary fold hinges
function makeSparkSprite() {
  const s = 48;
  const off = document.createElement('canvas');
  off.width = s;
  off.height = s;
  const octx = off.getContext('2d');
  const g = octx.createRadialGradient(s / 2, s / 2, 1, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255, 250, 224, 1)');
  g.addColorStop(0.32, 'rgba(245, 185, 66, 0.55)');
  g.addColorStop(1, 'rgba(245, 185, 66, 0)');
  octx.fillStyle = g;
  octx.fillRect(0, 0, s, s);
  return off;
}
const sparkSprite = makeSparkSprite();

// Build dragon vertices by iteratively rotating the existing path around its tail pivot
function buildDragon(outX, outY, angles) {
  outX[0] = 0;
  outY[0] = 0;
  outX[1] = 1;
  outY[1] = 0;
  let len = 1;
  for (let g = 0; g < ORDER; g++) {
    const theta = angles[g];
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    const pivX = outX[len];
    const pivY = outY[len];
    for (let k = len - 1; k >= 0; k--) {
      const dx = outX[k] - pivX;
      const dy = outY[k] - pivY;
      const dest = len * 2 - k;
      outX[dest] = pivX + dx * cosT - dy * sinT;
      outY[dest] = pivY + dx * sinT + dy * cosT;
    }
    len *= 2;
  }
}

// Compute the canonical 90-degree dragon once as a faint architectural blueprint trace
const fullAngles = new Float64Array(ORDER).fill(Math.PI * 0.5);
buildDragon(refX, refY, fullAngles);

function normalizePoints(arrX, arrY, count, cx, cy, maxSpan) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < count; i++) {
    const x = arrX[i];
    const y = arrY[i];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const spanX = Math.max(1e-4, maxX - minX);
  const spanY = Math.max(1e-4, maxY - minY);
  const scale = maxSpan / Math.max(spanX, spanY * 1.15);
  const midX = (minX + maxX) * 0.5;
  const midY = (minY + maxY) * 0.5;
  for (let i = 0; i < count; i++) {
    arrX[i] = cx + (arrX[i] - midX) * scale;
    arrY[i] = cy + (arrY[i] - midY) * scale;
  }
}

const bandColors = [];
for (let b = 0; b < COLOR_BANDS; b++) {
  const u = b / (COLOR_BANDS - 1);
  // Molten amber -> bright gold -> warm champagne -> copper-gold along the spine
  const r = Math.round(235 + 20 * Math.sin(u * Math.PI));
  const g = Math.round(132 + 102 * Math.sin(u * Math.PI));
  const bl = Math.round(44 + 135 * Math.pow(Math.sin(u * Math.PI), 2));
  bandColors.push(`rgb(${r}, ${g}, ${bl})`);
}

const liveAngles = new Float64Array(ORDER);
const refScreenX = new Float32Array(POINT_COUNT);
const refScreenY = new Float32Array(POINT_COUNT);

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const side = width >= 900;
  stageCx = side ? width * 0.64 : width * 0.5;
  stageCy = side ? height * 0.52 : height * 0.62;
  stageSpan = Math.min(side ? width * 0.54 : width * 0.84, height * 0.74);

  auraGrad = ctx.createRadialGradient(stageCx, stageCy, 15, stageCx, stageCy, stageSpan * 0.82);
  auraGrad.addColorStop(0, 'rgba(245, 185, 66, 0.14)');
  auraGrad.addColorStop(0.55, 'rgba(210, 108, 34, 0.05)');
  auraGrad.addColorStop(1, 'rgba(9, 8, 7, 0)');

  refScreenX.set(refX);
  refScreenY.set(refY);
  normalizePoints(refScreenX, refScreenY, POINT_COUNT, stageCx, stageCy, stageSpan * 0.94);
}

function smoothstep(x) {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
}

function render(now) {
  const t = now + WARMUP;
  // Smooth ping-pong fold factor across [0.18 .. 1.0] so the curve visibly unfolds and refolds
  const phase = (t % CYCLE_SECONDS) / CYCLE_SECONDS;
  const tri = phase < 0.5 ? phase * 2 : (1 - phase) * 2;
  const foldFactor = 0.16 + 0.84 * smoothstep(tri);

  let avgAngle = 0;
  for (let g = 0; g < ORDER; g++) {
    // Finest creases fold slightly ahead of outer wings along the golden spine
    const local = smoothstep(foldFactor * 1.42 - g * GENERATION_STAGGER);
    // 180 deg (PI) = straight unfolded spine; 90 deg (PI/2) = exact Heighway dragon fold
    const theta = Math.PI - local * (Math.PI * 0.5);
    liveAngles[g] = theta;
    avgAngle += theta;
  }
  avgAngle /= ORDER;

  buildDragon(px, py, liveAngles);
  normalizePoints(px, py, POINT_COUNT, stageCx, stageCy, stageSpan);

  ctx.fillStyle = '#090807';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = auraGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle blueprint trace of the fully folded 90-degree dragon silhouette
  ctx.strokeStyle = 'rgba(245, 185, 66, 0.09)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(refScreenX[0], refScreenY[0]);
  for (let i = 1; i < POINT_COUNT; i += 2) {
    ctx.lineTo(refScreenX[i], refScreenY[i]);
  }
  ctx.stroke();

  // Warm outer golden glow pass along the full spine
  ctx.strokeStyle = 'rgba(245, 162, 46, 0.22)';
  ctx.lineWidth = 6.5;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(px[0], py[0]);
  for (let i = 1; i < POINT_COUNT; i++) {
    ctx.lineTo(px[i], py[i]);
  }
  ctx.stroke();

  // Luminous segmented golden core gradient along arc length
  const segPerBand = Math.floor((POINT_COUNT - 1) / COLOR_BANDS);
  ctx.lineWidth = 2.1;
  for (let b = 0; b < COLOR_BANDS; b++) {
    const start = b * segPerBand;
    const end = b === COLOR_BANDS - 1 ? POINT_COUNT - 1 : (b + 1) * segPerBand;
    ctx.strokeStyle = bandColors[b];
    ctx.beginPath();
    ctx.moveTo(px[start], py[start]);
    for (let i = start + 1; i <= end; i++) {
      ctx.lineTo(px[i], py[i]);
    }
    ctx.stroke();
  }

  // Highlight major power-of-two hinge pivots with golden sparks
  const hingeIndices = [0, 256, 512, 768, 1024, 1280, 1536, 1792, 2048];
  for (let h = 0; h < hingeIndices.length; h++) {
    const idx = hingeIndices[h];
    const major = idx === 1024 || idx === 0 || idx === 2048;
    const size = major ? 34 : 20;
    ctx.drawImage(sparkSprite, px[idx] - size / 2, py[idx] - size / 2, size, size);
  }

  const creaseDeg = 180 - (avgAngle * 180) / Math.PI;
  angleEl.textContent = `${creaseDeg.toFixed(1)}°`;
  ratioEl.textContent = foldFactor.toFixed(2);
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
