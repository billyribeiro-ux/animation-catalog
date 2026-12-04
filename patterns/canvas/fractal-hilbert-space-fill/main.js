/**
 * Animated Hilbert space-filling curve sweeping a spectral rainbow pulse along its path.
 * Vertices are computed once via iterative bitwise d-to-(x,y) mapping; rendering batches
 * segments into chromatic buckets and blits a pre-baked glow sprite at each pulse crest.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ORDER = 5; // Hilbert curve order (2^5 = 32 cells per side, 1024 vertices)
const PULSE_SPEED = 0.19; // full curve traversals per second
const PULSE_WIDTH = 0.16; // Gaussian width of the bright rainbow wave packet
const HUE_CYCLES = 1.65; // rainbow rotations mapped along the full curve
const BASE_ALPHA = 0.24; // resting opacity of unlit lattice segments
const GLOW_RADIUS = 54; // radius of the pre-baked halo sprite at the wave crest
const BUCKETS = 36; // chromatic batch count per frame
const WARMUP = 0.85; // seconds offset so the pulse starts mid-curve
// ---------------------------------------------------------------------------------------------

const N = 1 << ORDER;
const TOTAL = N * N;
const NORM_X = new Float32Array(TOTAL);
const NORM_Y = new Float32Array(TOTAL);

// Bitwise Hilbert index d -> (x, y) on [0, N-1]^2.
for (let d = 0; d < TOTAL; d++) {
  let rx = 0;
  let ry = 0;
  let t = d;
  let x = 0;
  let y = 0;
  for (let s = 1; s < N; s <<= 1) {
    rx = 1 & (t >> 1);
    ry = 1 & (t ^ rx);
    if (ry === 0) {
      if (rx === 1) {
        x = s - 1 - x;
        y = s - 1 - y;
      }
      const tmp = x;
      x = y;
      y = tmp;
    }
    x += s * rx;
    y += s * ry;
    t >>= 2;
  }
  NORM_X[d] = (x + 0.5) / N;
  NORM_Y[d] = (y + 0.5) / N;
}

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const phaseEl = document.querySelector('[data-phase]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Pre-bake a soft white radial halo sprite once to avoid per-frame gradient allocations.
const spriteSize = GLOW_RADIUS * 2;
const glowSprite = document.createElement('canvas');
glowSprite.width = spriteSize;
glowSprite.height = spriteSize;
const gctx = glowSprite.getContext('2d');
const halo = gctx.createRadialGradient(GLOW_RADIUS, GLOW_RADIUS, 0, GLOW_RADIUS, GLOW_RADIUS, GLOW_RADIUS);
halo.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
halo.addColorStop(0.28, 'rgba(180, 240, 255, 0.45)');
halo.addColorStop(1, 'rgba(120, 180, 255, 0)');
gctx.fillStyle = halo;
gctx.fillRect(0, 0, spriteSize, spriteSize);

const PX = new Float32Array(TOTAL);
const PY = new Float32Array(TOTAL);
let width = 1;
let height = 1;
let boxX = 0;
let boxY = 0;
let boxSize = 1;
let stepPx = 10;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const side = width >= 900;
  const maxW = side ? width * 0.52 : width * 0.86;
  const maxH = side ? height * 0.84 : height * 0.54;
  boxSize = Math.min(maxW, maxH);
  boxX = side ? width * 0.69 - boxSize * 0.5 : (width - boxSize) * 0.5;
  boxY = side ? (height - boxSize) * 0.5 : height * 0.68 - boxSize * 0.5;
  stepPx = boxSize / N;

  for (let i = 0; i < TOTAL; i++) {
    PX[i] = boxX + NORM_X[i] * boxSize;
    PY[i] = boxY + NORM_Y[i] * boxSize;
  }
}

function wrapDist(a, b) {
  let d = Math.abs(a - b);
  if (d > 0.5) d = 1 - d;
  return d;
}

function render(now) {
  const t = now + WARMUP;
  const headA = (t * PULSE_SPEED) % 1;
  const headB = (headA + 0.5) % 1;
  const hueShift = (t * 48) % 360;

  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#08090e';
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural framing grid behind the curve.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
  ctx.lineWidth = 1;
  ctx.strokeRect(boxX - 10, boxY - 10, boxSize + 20, boxSize + 20);
  ctx.beginPath();
  for (let g = 1; g < 4; g++) {
    const gx = boxX + (boxSize * g) / 4;
    const gy = boxY + (boxSize * g) / 4;
    ctx.moveTo(gx, boxY - 10);
    ctx.lineTo(gx, boxY + boxSize + 10);
    ctx.moveTo(boxX - 10, gy);
    ctx.lineTo(boxX + boxSize + 10, gy);
  }
  ctx.stroke();

  // Draw the Hilbert curve in chromatic buckets with pulsing luminance and stroke width.
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const segsPerBucket = Math.ceil((TOTAL - 1) / BUCKETS);
  const baseLine = Math.max(1.3, stepPx * 0.14);

  for (let b = 0; b < BUCKETS; b++) {
    const start = b * segsPerBucket;
    const end = Math.min(TOTAL - 1, start + segsPerBucket);
    if (start >= end) break;
    const mid = (start + end) * 0.5 / (TOTAL - 1);

    const dA = wrapDist(mid, headA) / PULSE_WIDTH;
    const dB = wrapDist(mid, headB) / (PULSE_WIDTH * 0.8);
    const energy = Math.min(1, Math.exp(-(dA * dA)) + 0.72 * Math.exp(-(dB * dB)));

    const hue = (mid * 360 * HUE_CYCLES + hueShift) % 360;
    const sat = 78 + energy * 20;
    const light = 46 + energy * 30;
    const alpha = BASE_ALPHA + energy * (1 - BASE_ALPHA);

    ctx.beginPath();
    ctx.moveTo(PX[start], PY[start]);
    for (let i = start + 1; i <= end; i++) {
      ctx.lineTo(PX[i], PY[i]);
    }
    ctx.strokeStyle = `hsla(${hue.toFixed(1)}, ${sat.toFixed(0)}%, ${light.toFixed(0)}%, ${alpha.toFixed(3)})`;
    ctx.lineWidth = baseLine + energy * stepPx * 0.28;
    ctx.stroke();
  }

  // Highlighted bright core ribbon directly around the primary and secondary wave crests.
  ctx.globalCompositeOperation = 'lighter';
  const heads = [headA, headB];
  for (let h = 0; h < 2; h++) {
    const frac = heads[h];
    const centerIdx = Math.floor(frac * (TOTAL - 1));
    const span = Math.floor(TOTAL * 0.045);
    const lo = Math.max(0, centerIdx - span);
    const hi = Math.min(TOTAL - 1, centerIdx + span);
    const hue = (frac * 360 * HUE_CYCLES + hueShift) % 360;

    ctx.beginPath();
    ctx.moveTo(PX[lo], PY[lo]);
    for (let i = lo + 1; i <= hi; i++) {
      ctx.lineTo(PX[i], PY[i]);
    }
    ctx.strokeStyle = `hsla(${hue.toFixed(1)}, 100%, 76%, ${h === 0 ? 0.65 : 0.42})`;
    ctx.lineWidth = baseLine * 2.8;
    ctx.stroke();

    const exact = frac * (TOTAL - 1);
    const i0 = Math.floor(exact);
    const i1 = Math.min(TOTAL - 1, i0 + 1);
    const f = exact - i0;
    const hx = PX[i0] + (PX[i1] - PX[i0]) * f;
    const hy = PY[i0] + (PY[i1] - PY[i0]) * f;
    const r = h === 0 ? GLOW_RADIUS : GLOW_RADIUS * 0.72;
    ctx.drawImage(glowSprite, hx - r, hy - r, r * 2, r * 2);
  }
  ctx.globalCompositeOperation = 'source-over';

  phaseEl.textContent = `${(headA * 100).toFixed(1).padStart(4, '0')}%`;
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
