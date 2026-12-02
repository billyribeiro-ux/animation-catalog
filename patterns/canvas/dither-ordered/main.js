/**
 * Ordered Bayer dithering over an image.
 *
 * Samples a photograph onto a compact offscreen buffer once, then quantizes every pixel
 * against an 8x8 Bayer threshold matrix in real time. A sweeping split line contrasts coarse
 * tri-tone editorial dithering on the left with fine multi-level color dithering on the right,
 * while a gentle threshold oscillation lets the stipple density breathe.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/depth-color.jpg'; // source photograph
const BUFFER_WIDTH = 360; // horizontal processing resolution (scaled crisply via CSS)
const COARSE_STEP = 2; // pixel block size for the bold tri-tone Bayer 8x8 pass
const COLOR_LEVELS = 4; // quantization steps per channel on the color pass
const SWEEP_PERIOD = 5.0; // seconds for one full left-right sweep of the split line
const EXPOSURE_AMP = 0.14; // amplitude of the breathing threshold offset
const PALETTE = [
  [13, 15, 19],    // deep press ink
  [255, 91, 43],   // vermilion midtone accent
  [242, 236, 224], // warm uncoated paper highlight
];
// ---------------------------------------------------------------------------------------------

// Standard recursive 8x8 Bayer matrix normalized to [0, 1).
const BAYER_8 = new Float32Array([
   0, 32,  8, 40,  2, 34, 10, 42,
  48, 16, 56, 24, 50, 18, 58, 26,
  12, 44,  4, 36, 14, 46,  6, 38,
  60, 28, 52, 20, 62, 30, 54, 22,
   3, 35, 11, 43,  1, 33,  9, 41,
  51, 19, 59, 27, 49, 17, 57, 25,
  15, 47,  7, 39, 13, 45,  5, 37,
  63, 31, 55, 23, 61, 29, 53, 21,
].map((v) => (v + 0.5) / 64));

const BAYER_4 = new Float32Array([
   0,  8,  2, 10,
  12,  4, 14,  6,
   3, 11,  1,  9,
  15,  7, 13,  5,
].map((v) => (v + 0.5) / 16));

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d', { alpha: false });
const splitOut = document.querySelector('[data-split]');
const biasOut = document.querySelector('[data-bias]');

const srcCanvas = document.createElement('canvas');
const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
const outCanvas = document.createElement('canvas');
const outCtx = outCanvas.getContext('2d');

let viewW = 1;
let viewH = 1;
let bufW = BUFFER_WIDTH;
let bufH = Math.round(BUFFER_WIDTH * 9 / 16);
let srcPixels = null;
let outImage = null;
let outData = null;
let ready = false;
let startMs = performance.now();
let pointerX = -1;

const img = new Image();
img.decoding = 'async';
img.src = IMAGE_SRC;

function sampleSource() {
  if (!img.naturalWidth || !img.naturalHeight) return;
  srcCanvas.width = bufW;
  srcCanvas.height = bufH;
  outCanvas.width = bufW;
  outCanvas.height = bufH;

  // Cover-fit image into processing buffer.
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const bufRatio = bufW / bufH;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (imgRatio > bufRatio) {
    sw = img.naturalHeight * bufRatio;
    sx = (img.naturalWidth - sw) * 0.5;
  } else {
    sh = img.naturalWidth / bufRatio;
    sy = (img.naturalHeight - sh) * 0.5;
  }

  srcCtx.drawImage(img, sx, sy, sw, sh, 0, 0, bufW, bufH);
  srcPixels = srcCtx.getImageData(0, 0, bufW, bufH).data;
  outImage = outCtx.createImageData(bufW, bufH);
  outData = outImage.data;
  ready = true;
}

function layout() {
  viewW = Math.max(1, hero.clientWidth);
  viewH = Math.max(1, hero.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = false;

  bufW = BUFFER_WIDTH;
  bufH = Math.max(120, Math.round(BUFFER_WIDTH * (viewH / viewW)));
  if (img.naturalWidth) {
    sampleSource();
    render((performance.now() - startMs) / 1000);
  }
}

function render(t) {
  if (!ready || !srcPixels || !outData) return;

  // Sweep smoothly from ~18% to ~86% across the frame; pointer overrides when active.
  const autoFrac = 0.16 + 0.7 * (0.5 - 0.5 * Math.cos(((t + 0.12) / SWEEP_PERIOD) * Math.PI * 2));
  const splitFrac = pointerX >= 0 ? pointerX : autoFrac;
  const splitX = Math.round(splitFrac * bufW);
  const bias = Math.sin(t * 1.65) * EXPOSURE_AMP;

  const p0 = PALETTE[0];
  const p1 = PALETTE[1];
  const p2 = PALETTE[2];
  const levels = COLOR_LEVELS - 1;
  const step = COARSE_STEP;

  for (let y = 0; y < bufH; y++) {
    const cy = Math.floor(y / step) * step;
    const by8 = (Math.floor(y / step) & 7) << 3;
    const by4 = (y & 3) << 2;
    const rowOff = y * bufW;
    const coarseRowOff = cy * bufW;

    for (let x = 0; x < bufW; x++) {
      const dst = (rowOff + x) << 2;

      if (x < splitX) {
        // Coarse 8x8 Bayer tri-tone editorial dither (sampled on COARSE_STEP blocks).
        const cx = Math.floor(x / step) * step;
        const src = (coarseRowOff + cx) << 2;
        const r = srcPixels[src];
        const g = srcPixels[src + 1];
        const b = srcPixels[src + 2];
        const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        // Boost contrast slightly so landscape ridges pop cleanly in dither stipples.
        const tone = Math.max(0, Math.min(1, (luma - 0.5) * 1.28 + 0.52 + bias));
        const threshold = BAYER_8[by8 + (Math.floor(x / step) & 7)];
        const scaled = tone * 2;
        const idx = Math.floor(scaled) + (scaled - Math.floor(scaled) > threshold ? 1 : 0);
        const c = idx <= 0 ? p0 : idx === 1 ? p1 : p2;
        outData[dst] = c[0];
        outData[dst + 1] = c[1];
        outData[dst + 2] = c[2];
        outData[dst + 3] = 255;
      } else {
        // Fine 4x4 Bayer multi-level color ordered dithering.
        const src = dst;
        const threshold = (BAYER_4[by4 + (x & 3)] - 0.5) * 0.9 + bias * 0.55;
        const r = Math.max(0, Math.min(1, srcPixels[src] / 255 + threshold / levels));
        const g = Math.max(0, Math.min(1, srcPixels[src + 1] / 255 + threshold / levels));
        const b = Math.max(0, Math.min(1, srcPixels[src + 2] / 255 + threshold / levels));
        outData[dst] = Math.round(r * levels) * (255 / levels);
        outData[dst + 1] = Math.round(g * levels) * (255 / levels);
        outData[dst + 2] = Math.round(b * levels) * (255 / levels);
        outData[dst + 3] = 255;
      }
    }
  }

  outCtx.putImageData(outImage, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(outCanvas, 0, 0, viewW, viewH);

  // Crisp divider line with matrix tick marks.
  const lineX = Math.round(splitFrac * viewW) + 0.5;
  ctx.fillStyle = '#ff6230';
  ctx.fillRect(lineX - 1, 0, 2, viewH);

  // Small calibration reticle at mid-height on the split line.
  const midY = Math.round(viewH * 0.44);
  ctx.fillStyle = '#0c0d10';
  ctx.fillRect(lineX - 28, midY - 12, 56, 24);
  ctx.strokeStyle = '#ff6230';
  ctx.lineWidth = 1;
  ctx.strokeRect(lineX - 28 + 0.5, midY - 12 + 0.5, 55, 23);
  ctx.fillStyle = '#f5f1e7';
  ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('8×8', lineX, midY + 0.5);

  splitOut.textContent = `${String(Math.round(splitFrac * 100)).padStart(3, '0')}%`;
  biasOut.textContent = `${bias >= 0 ? '+' : ''}${bias.toFixed(2)}`;
}

img.addEventListener('load', () => {
  startMs = performance.now();
  sampleSource();
  render(0);
});
if (img.complete && img.naturalWidth) {
  sampleSource();
}

hero.addEventListener('pointermove', (event) => {
  const rect = hero.getBoundingClientRect();
  pointerX = Math.max(0.08, Math.min(0.92, (event.clientX - rect.left) / rect.width));
});
hero.addEventListener('pointerleave', () => {
  pointerX = -1;
});

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  render((now - startMs) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
