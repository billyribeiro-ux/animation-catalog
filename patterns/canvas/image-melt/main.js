/**
 * Image melt: columns of pixels slide downward at staggered harmonic speeds on a 2D canvas,
 * stretching the top of the image into dripping ribbons and smoothly reforming on a loop.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-08.jpg';
const CANVAS_W = 480;
const CANVAS_H = 270;
const CYCLE_PERIOD = 4.2; // seconds for one full melt-and-reform cycle
const MAX_DRIP = 0.72; // max vertical melt as a fraction of canvas height
const WARMUP = 0.45; // seconds offset so melt is already underway on frame 0
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d', { willReadFrequently: true });
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

const outImage = ctx.createImageData(CANVAS_W, CANVAS_H);
const outData = outImage.data;
let srcData = null;

// Precompute smooth per-column melt speeds and delays so adjacent columns form organic drips.
const colSpeed = new Float32Array(CANVAS_W);
const colDelay = new Float32Array(CANVAS_W);
for (let x = 0; x < CANVAS_W; x++) {
  const u = x / CANVAS_W;
  const wave =
    0.5 +
    0.26 * Math.sin(u * Math.PI * 6 + 0.4) +
    0.16 * Math.sin(u * Math.PI * 14 + 1.9) +
    0.08 * Math.cos(u * Math.PI * 29 + 0.7);
  colSpeed[x] = 0.45 + wave * 0.95;
  colDelay[x] = (1 - wave) * 0.18;
}

function prepareSource(img) {
  const off = document.createElement('canvas');
  off.width = CANVAS_W;
  off.height = CANVAS_H;
  const octx = off.getContext('2d');
  const scale = Math.max(CANVAS_W / img.naturalWidth, CANVAS_H / img.naturalHeight);
  const drawW = img.naturalWidth * scale;
  const drawH = img.naturalHeight * scale;
  octx.drawImage(img, (CANVAS_W - drawW) * 0.5, (CANVAS_H - drawH) * 0.5, drawW, drawH);
  srcData = octx.getImageData(0, 0, CANVAS_W, CANVAS_H).data;
  render(0);
}

function render(now) {
  if (!srcData) return;
  const phase = (((now + WARMUP) / CYCLE_PERIOD) % 1 + 1) % 1;
  // Triangle-like smooth wave: melts down from 0 -> 0.78, then reforms 0.78 -> 1.0.
  let melt;
  if (phase < 0.78) {
    const t = phase / 0.78;
    melt = t * t * (3 - 2 * t);
  } else {
    const t = (phase - 0.78) / 0.22;
    melt = 1 - t * t * (3 - 2 * t);
  }

  const w = CANVAS_W;
  const h = CANVAS_H;
  const maxPx = h * MAX_DRIP;

  for (let x = 0; x < w; x++) {
    const local = Math.max(0, melt - colDelay[x]) / (1 - colDelay[x]);
    const drip = Math.round(local * colSpeed[x] * maxPx);
    for (let y = 0; y < h; y++) {
      let sy = y - drip;
      if (sy < 0) sy = 0;
      const si = (sy * w + x) << 2;
      const oi = (y * w + x) << 2;
      outData[oi] = srcData[si];
      outData[oi + 1] = srcData[si + 1];
      outData[oi + 2] = srcData[si + 2];
      outData[oi + 3] = 255;
    }
  }

  ctx.putImageData(outImage, 0, 0);
}

const img = new Image();
img.src = IMAGE_SRC;
img.addEventListener('load', () => prepareSource(img));
if (img.complete && img.naturalWidth > 0) prepareSource(img);

function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
