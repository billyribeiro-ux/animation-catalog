/**
 * Solarize: sweeps a darkroom Sabattier solarization front across an image on a 2D canvas,
 * inverting RGB channels above a threshold with a soft diagonal wavefront.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-01.jpg';
const CANVAS_W = 480;
const CANVAS_H = 270;
const SWEEP_PERIOD = 3.0; // seconds per full sweep
const THRESHOLD = 128; // channel value above which tones invert
const SOFT_EDGE = 0.16; // normalized transition width of the sweeping front
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d', { willReadFrequently: true });
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

const outImage = ctx.createImageData(CANVAS_W, CANVAS_H);
const outData = outImage.data;
let srcData = null;

// Precompute solarize curve LUT for fast per-pixel lookup.
const solarLUT = new Uint8Array(256);
for (let i = 0; i < 256; i++) {
  const v = i > THRESHOLD ? 255 - i : i;
  // Stretch contrast so solarized highlights gleam cleanly.
  solarLUT[i] = Math.min(255, Math.round((v / THRESHOLD) * 255));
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
  const cycle = ((now / SWEEP_PERIOD) % 1 + 1) % 1;
  // Sweep smoothly from -0.25 to 1.35 across the diagonal coordinate.
  const front = cycle * 1.6 - 0.25;
  const invSoft = 1 / SOFT_EDGE;
  const w = CANVAS_W;
  const h = CANVAS_H;

  for (let y = 0; y < h; y++) {
    const ny = (y / h) * 0.28;
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const diag = x / w + ny;
      let mix = (front - diag) * invSoft;
      if (mix < 0) mix = 0;
      else if (mix > 1) mix = 1;
      // Smoothstep
      mix = mix * mix * (3 - 2 * mix);

      const oi = (row + x) << 2;
      const r = srcData[oi];
      const g = srcData[oi + 1];
      const b = srcData[oi + 2];

      if (mix <= 0.001) {
        outData[oi] = r;
        outData[oi + 1] = g;
        outData[oi + 2] = b;
      } else if (mix >= 0.999) {
        outData[oi] = solarLUT[r];
        outData[oi + 1] = solarLUT[g];
        outData[oi + 2] = solarLUT[b];
      } else {
        outData[oi] = r + (solarLUT[r] - r) * mix;
        outData[oi + 1] = g + (solarLUT[g] - g) * mix;
        outData[oi + 2] = b + (solarLUT[b] - b) * mix;
      }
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
