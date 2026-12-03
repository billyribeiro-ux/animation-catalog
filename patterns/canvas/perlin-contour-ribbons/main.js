/**
 * Stacked horizontal Perlin-noise ridgelines (Joy Division style) drifting steadily upward
 * with crisp hidden-line occlusion. Each ribbon fills the region beneath its contour with the
 * archival paper background before stroking its ridge line in carbon ink and terracotta highlights.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RIBBON_COUNT = 42; // number of stacked contour strata
const SAMPLES = 136; // horizontal vertices per ribbon
const DRIFT_SPEED = 2.4; // ribbons climbing per second
const PEAK_HEIGHT = 108; // px max ridge elevation in the central envelope
const NOISE_SCALE_X = 5.8; // horizontal spatial frequency across the ribbon width
const NOISE_SCALE_Y = 0.24; // stratification frequency between consecutive ribbons
const PAPER = '#f3efe6'; // background and hidden-line occlusion fill color
const INK = '#161412'; // primary contour stroke color
const ACCENT = '#c44a22'; // terracotta highlight for prominent strata
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const coordsEl = document.querySelector('[data-coords]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Compact 2D gradient Perlin noise with deterministic permutation table
const perm = new Uint8Array(512);
const basePerm = new Uint8Array(256);
for (let i = 0; i < 256; i++) basePerm[i] = i;
let seed = 9187;
for (let i = 255; i > 0; i--) {
  seed = (seed * 16807) % 2147483647;
  const j = seed % (i + 1);
  const tmp = basePerm[i];
  basePerm[i] = basePerm[j];
  basePerm[j] = tmp;
}
for (let i = 0; i < 512; i++) perm[i] = basePerm[i & 255];

const GRADS = [
  [1, 1], [-1, 1], [1, -1], [-1, -1],
  [1, 0], [-1, 0], [0, 1], [0, -1],
];
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const lerp = (a, b, t) => a + (b - a) * t;

function perlin2(x, y) {
  const xi = Math.floor(x) & 255;
  const yi = Math.floor(y) & 255;
  const xf = x - Math.floor(x);
  const yf = y - Math.floor(y);
  const u = fade(xf);
  const v = fade(yf);

  const g00 = GRADS[perm[perm[xi] + yi] & 7];
  const g10 = GRADS[perm[perm[xi + 1] + yi] & 7];
  const g01 = GRADS[perm[perm[xi] + yi + 1] & 7];
  const g11 = GRADS[perm[perm[xi + 1] + yi + 1] & 7];

  const n00 = g00[0] * xf + g00[1] * yf;
  const n10 = g10[0] * (xf - 1) + g10[1] * yf;
  const n01 = g01[0] * xf + g01[1] * (yf - 1);
  const n11 = g11[0] * (xf - 1) + g11[1] * (yf - 1);

  return lerp(lerp(n00, n10, u), lerp(n01, n11, u), v);
}

function fbm(x, y) {
  let sum = 0;
  let amp = 0.56;
  let freq = 1;
  for (let o = 0; o < 3; o++) {
    sum += perlin2(x * freq, y * freq) * amp;
    freq *= 2.05;
    amp *= 0.46;
  }
  return sum;
}

let width = 1280;
let height = 720;
function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

const xs = new Float32Array(SAMPLES + 1);
const ys = new Float32Array(SAMPLES + 1);

function render(t) {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, width, height);

  const marginX = Math.max(48, width * 0.09);
  const spanW = width - marginX * 2;
  const topY = height * 0.25;
  const bottomY = height * 0.94;
  const bandStep = (bottomY - topY) / (RIBBON_COUNT - 1);

  // Continuous upward drift: fractional index offset shifts every ribbon smoothly upward
  const scroll = t * DRIFT_SPEED;
  const baseIdx = Math.floor(scroll);
  const frac = scroll - baseIdx;

  // Draw from back (top) to front (bottom) so each foreground ribbon cleanly occludes earlier lines
  for (let r = 0; r < RIBBON_COUNT; r++) {
    const worldRow = baseIdx + r;
    const baseY = topY + (r - frac) * bandStep;
    const depthFrac = Math.max(0, Math.min(1, (baseY - topY) / (bottomY - topY)));

    // Fade strata cleanly as they exit the top or enter the bottom
    const edgeAlpha = Math.min(1, Math.min(depthFrac * 7, (1 - depthFrac) * 7 + 0.15));
    const isAccent = ((worldRow % 7) + 7) % 7 === 0;
    const rowPeak = PEAK_HEIGHT * (0.65 + 0.45 * Math.sin(depthFrac * Math.PI));

    for (let i = 0; i <= SAMPLES; i++) {
      const u = i / SAMPLES;
      const x = marginX + u * spanW;
      // Central ridge envelope with subtle twin-shoulder sculpting
      const centerEnv = Math.exp(-(((u - 0.5) / 0.23) ** 2));
      const shoulderEnv = 0.28 * Math.exp(-(((u - 0.27) / 0.12) ** 2)) + 0.24 * Math.exp(-(((u - 0.74) / 0.11) ** 2));
      const envelope = Math.min(1.05, centerEnv + shoulderEnv);

      const n = fbm(u * NOISE_SCALE_X + 1.4, worldRow * NOISE_SCALE_Y + t * 0.22);
      const ridge = Math.pow(Math.max(0, n + 0.52), 1.65);
      const micro = 0.05 * Math.sin(u * 38 + worldRow * 0.9);
      xs[i] = x;
      ys[i] = baseY - (ridge * envelope + micro * (0.3 + envelope)) * rowPeak;
    }

    // Occlusion fill beneath the contour down past the next band
    ctx.beginPath();
    ctx.moveTo(xs[0], ys[0]);
    for (let i = 1; i <= SAMPLES; i++) ctx.lineTo(xs[i], ys[i]);
    ctx.lineTo(xs[SAMPLES], baseY + bandStep * 3.5);
    ctx.lineTo(xs[0], baseY + bandStep * 3.5);
    ctx.closePath();
    ctx.fillStyle = PAPER;
    ctx.fill();

    // Crisp ridgeline stroke
    ctx.beginPath();
    ctx.moveTo(xs[0], ys[0]);
    for (let i = 1; i <= SAMPLES; i++) ctx.lineTo(xs[i], ys[i]);
    ctx.strokeStyle = isAccent ? ACCENT : INK;
    ctx.globalAlpha = edgeAlpha * (isAccent ? 0.92 : 0.72 + depthFrac * 0.25);
    ctx.lineWidth = isAccent ? 1.85 : 1.15 + depthFrac * 0.45;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Framing archival rule at bottom
  ctx.strokeStyle = 'rgba(22, 20, 18, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(marginX, bottomY + 12);
  ctx.lineTo(width - marginX, bottomY + 12);
  ctx.stroke();

  coordsEl.textContent = `ELEV ${(scroll * 14.5).toFixed(1).padStart(5, '0')} m · ${RIBBON_COUNT} STRATA`;
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
