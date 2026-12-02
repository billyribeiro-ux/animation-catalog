/**
 * Thermogram: remaps image luminance through a precomputed 256-entry Ironbow thermal LUT
 * on a 2D canvas, with a drifting thermal exposure and a sweeping isothermal contour.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/depth-color.jpg';
const CANVAS_W = 480;
const CANVAS_H = 270;
const CYCLE_PERIOD = 3.2; // seconds per full thermal sweep
const HEAT_GAIN = 0.26; // amplitude of thermal exposure modulation
const ISOTHERM_WIDTH = 9; // luminance bandwidth of the highlighted contour
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d', { willReadFrequently: true });
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

// Precompute 256-entry Ironbow thermal lookup table (R, G, B).
const STOPS = [
  [0.0, 9, 5, 26],
  [0.22, 68, 12, 108],
  [0.48, 182, 54, 121],
  [0.74, 251, 136, 97],
  [0.92, 252, 224, 130],
  [1.0, 255, 253, 224],
];
const LUT = new Uint8Array(256 * 3);
for (let i = 0; i < 256; i++) {
  const t = i / 255;
  let s = 0;
  while (s < STOPS.length - 2 && t > STOPS[s + 1][0]) s++;
  const [t0, r0, g0, b0] = STOPS[s];
  const [t1, r1, g1, b1] = STOPS[s + 1];
  const f = (t - t0) / (t1 - t0);
  LUT[i * 3] = Math.round(r0 + (r1 - r0) * f);
  LUT[i * 3 + 1] = Math.round(g0 + (g1 - g0) * f);
  LUT[i * 3 + 2] = Math.round(b0 + (b1 - b0) * f);
}

const outImage = ctx.createImageData(CANVAS_W, CANVAS_H);
const outData = outImage.data;
let luma = null;

function prepareSource(img) {
  const off = document.createElement('canvas');
  off.width = CANVAS_W;
  off.height = CANVAS_H;
  const octx = off.getContext('2d');
  const scale = Math.max(CANVAS_W / img.naturalWidth, CANVAS_H / img.naturalHeight);
  const drawW = img.naturalWidth * scale;
  const drawH = img.naturalHeight * scale;
  octx.drawImage(img, (CANVAS_W - drawW) * 0.5, (CANVAS_H - drawH) * 0.5, drawW, drawH);
  const raw = octx.getImageData(0, 0, CANVAS_W, CANVAS_H).data;
  luma = new Uint8Array(CANVAS_W * CANVAS_H);
  for (let i = 0, p = 0; i < luma.length; i++, p += 4) {
    luma[i] = Math.round(raw[p] * 0.299 + raw[p + 1] * 0.587 + raw[p + 2] * 0.114);
  }
  render(0);
}

function render(now) {
  if (!luma) return;
  const phase = (now / CYCLE_PERIOD) * Math.PI * 2;
  const shift = Math.sin(phase) * HEAT_GAIN * 255;
  const isoCenter = 60 + ((Math.sin(phase * 0.85) + 1) * 0.5) * 145;
  const total = CANVAS_W * CANVAS_H;

  for (let i = 0; i < total; i++) {
    const rawL = luma[i];
    const mapped = rawL * 1.08 + shift;
    const idx = mapped < 0 ? 0 : mapped > 255 ? 255 : mapped | 0;
    const li = idx * 3;
    const oi = i << 2;

    const isoDist = Math.abs(rawL - isoCenter);
    if (isoDist < ISOTHERM_WIDTH) {
      const k = 1 - isoDist / ISOTHERM_WIDTH;
      outData[oi] = Math.min(255, LUT[li] + k * 70);
      outData[oi + 1] = Math.min(255, LUT[li + 1] + k * 90);
      outData[oi + 2] = Math.min(255, LUT[li + 2] + k * 110);
    } else {
      outData[oi] = LUT[li];
      outData[oi + 1] = LUT[li + 1];
      outData[oi + 2] = LUT[li + 2];
    }
    outData[oi + 3] = 255;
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
