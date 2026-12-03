/**
 * Iterated Function System progressively plotting a luminous emerald Barnsley fern with gentle
 * wind sway.
 *
 * Precomputes MAX_POINTS fractal coordinates via Michael Barnsley's four affine transforms and
 * orders them organically from base stem to upper frond tip. Each frame plots a growing prefix
 * of points as batched emerald-to-chartreuse pixels bent by a smooth cantilevered breeze, with
 * sparkling additive growth heads along the emerging leaflet frontier.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_POINTS = 5600; // total fractal points in the complete frond
const GROW_SECONDS = 5.4; // seconds to progressively plot the fern from stem to tip
const WARMUP_FRAC = 0.28; // fraction of the frond already plotted on frame 0
const WIND_SPEED = 1.65; // angular frequency of the botanical breeze in rad/s
const WIND_AMP = 1.15; // peak horizontal bend of the upper frond tip in fern units
const SPARK_COUNT = 26; // luminous emerging growth tips highlighted each frame
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const ptsEl = document.querySelector('[data-pts]');
const swayEl = document.querySelector('[data-sway]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;
let bgGlow = null;

// Pre-rendered luminous chartreuse spark sprite for newly plotted points.
const sparkSprite = document.createElement('canvas');
sparkSprite.width = 40;
sparkSprite.height = 40;
const sc = sparkSprite.getContext('2d');
const sGrad = sc.createRadialGradient(20, 20, 1, 20, 20, 20);
sGrad.addColorStop(0, 'rgba(245, 255, 220, 1)');
sGrad.addColorStop(0.32, 'rgba(116, 255, 168, 0.72)');
sGrad.addColorStop(1, 'rgba(30, 180, 100, 0)');
sc.fillStyle = sGrad;
sc.fillRect(0, 0, 40, 40);

// Deterministic PRNG for reproducible Barnsley IFS sampling.
let seed = 19881;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Generate raw Barnsley fern points and sort loosely by vertical height + jitter so the fern
// unfurls organically upward from its stem while keeping fractal scatter natural.
const raw = new Array(MAX_POINTS);
let fx = 0;
let fy = 0;
for (let i = 0; i < MAX_POINTS + 40; i++) {
  const r = rand();
  let nx;
  let ny;
  let kind;
  if (r < 0.01) {
    nx = 0;
    ny = 0.16 * fy;
    kind = 0;
  } else if (r < 0.86) {
    nx = 0.85 * fx + 0.04 * fy;
    ny = -0.04 * fx + 0.85 * fy + 1.6;
    kind = 1;
  } else if (r < 0.93) {
    nx = 0.20 * fx - 0.26 * fy;
    ny = 0.23 * fx + 0.22 * fy + 1.6;
    kind = 2;
  } else {
    nx = -0.15 * fx + 0.28 * fy;
    ny = 0.26 * fx + 0.24 * fy + 0.44;
    kind = 3;
  }
  fx = nx;
  fy = ny;
  if (i >= 40) {
    raw[i - 40] = { x: fx, y: fy, kind, order: fy + (rand() - 0.5) * 2.4 };
  }
}
raw.sort((a, b) => a.order - b.order);

const ptX = new Float32Array(MAX_POINTS);
const ptY = new Float32Array(MAX_POINTS);
const ptBucket = new Uint8Array(MAX_POINTS);
const BUCKETS = [
  'rgba(24, 128, 76, 0.82)',
  'rgba(40, 178, 102, 0.88)',
  'rgba(74, 224, 136, 0.92)',
  'rgba(138, 250, 168, 0.96)',
  'rgba(202, 255, 176, 1.0)',
];

for (let i = 0; i < MAX_POINTS; i++) {
  const p = raw[i];
  ptX[i] = p.x;
  ptY[i] = p.y;
  const hFrac = Math.min(1, Math.max(0, p.y / 10));
  const edge = Math.min(1, Math.abs(p.x) / 2.6);
  const b = Math.min(4, Math.floor((hFrac * 0.62 + edge * 0.38) * 4.99));
  ptBucket[i] = b;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const cx = width * 0.65;
  const cy = height * 0.52;
  bgGlow = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.min(width, height) * 0.58);
  bgGlow.addColorStop(0, 'rgba(32, 138, 82, 0.24)');
  bgGlow.addColorStop(0.55, 'rgba(12, 58, 36, 0.12)');
  bgGlow.addColorStop(1, 'rgba(4, 9, 7, 0)');
}

function render(elapsed) {
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#040907';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = bgGlow;
  ctx.fillRect(0, 0, width, height);

  const originX = width >= 900 ? width * 0.66 : width * 0.5;
  const originY = height * 0.91;
  const scaleY = (height * 0.80) / 10.0;
  const scaleX = scaleY * 1.12;

  // Cycle smoothly: grow from WARMUP_FRAC to 100%, hold gently swaying, then cross-regrow.
  const loopDur = GROW_SECONDS + 3.2;
  const tLoop = elapsed % loopDur;
  const growProgress = Math.min(1, WARMUP_FRAC + (tLoop / GROW_SECONDS) * (1 - WARMUP_FRAC));
  const visibleCount = Math.floor(growProgress * MAX_POINTS);

  // Subtle vertical botanical scale ticks beside the frond.
  ctx.strokeStyle = 'rgba(94, 242, 157, 0.12)';
  ctx.lineWidth = 1;
  const axisX = originX + scaleX * 3.1;
  ctx.beginPath();
  ctx.moveTo(axisX, originY);
  ctx.lineTo(axisX, originY - scaleY * 10);
  for (let m = 0; m <= 10; m += 2) {
    const ty = originY - scaleY * m;
    ctx.moveTo(axisX - 6, ty);
    ctx.lineTo(axisX + 6, ty);
  }
  ctx.stroke();

  // Compute wind gust waveform (fundamental sway + secondary leaflet flutter).
  const gust = Math.sin(elapsed * WIND_SPEED) * WIND_AMP + Math.sin(elapsed * WIND_SPEED * 2.15 + 0.8) * WIND_AMP * 0.28;

  // Draw central rachis spine curve bending with the wind.
  ctx.strokeStyle = 'rgba(94, 242, 157, 0.36)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  const maxY = visibleCount > 0 ? ptY[visibleCount - 1] : 0;
  for (let s = 0; s <= 24; s++) {
    const yVal = (s / 24) * maxY;
    const hNorm = yVal / 10;
    const bend = gust * hNorm * hNorm;
    const sx = originX + (0.04 * yVal + bend) * scaleX;
    const sy = originY - yVal * scaleY + Math.abs(bend) * 7;
    if (s === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.stroke();

  // Plot fractal frond points batched by emerald luminance bucket.
  const dot = Math.max(1.8, scaleY * 0.038);
  for (let b = 0; b < BUCKETS.length; b++) {
    ctx.fillStyle = BUCKETS[b];
    for (let i = 0; i < visibleCount; i++) {
      if (ptBucket[i] !== b) continue;
      const yVal = ptY[i];
      const hNorm = yVal / 10;
      const bend = gust * hNorm * hNorm + Math.sin(elapsed * 3.1 + yVal * 0.9) * 0.05 * hNorm;
      const sx = originX + (ptX[i] + bend) * scaleX;
      const sy = originY - yVal * scaleY + Math.abs(bend) * 6;
      ctx.fillRect(sx, sy, dot, dot);
    }
  }

  // Luminous growing frontier sparks along the newest plotted points.
  ctx.globalCompositeOperation = 'lighter';
  const startSpark = Math.max(0, visibleCount - SPARK_COUNT * 4);
  for (let i = startSpark; i < visibleCount; i += 4) {
    const yVal = ptY[i];
    const hNorm = yVal / 10;
    const bend = gust * hNorm * hNorm;
    const sx = originX + (ptX[i] + bend) * scaleX;
    const sy = originY - yVal * scaleY + Math.abs(bend) * 6;
    ctx.drawImage(sparkSprite, sx - 13, sy - 13, 26, 26);
  }
  ctx.globalCompositeOperation = 'source-over';

  ptsEl.textContent = `${String(visibleCount).padStart(4, '0')} / ${MAX_POINTS}`;
  const deg = gust * 9.5;
  swayEl.textContent = `${deg >= 0 ? '+' : ''}${deg.toFixed(1)}°`;
}

new ResizeObserver(() => {
  layout();
  render(0);
}).observe(hero);
layout();
render(0);

const startNow = performance.now();
function frame(now) {
  render((now - startNow) / 1000);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
