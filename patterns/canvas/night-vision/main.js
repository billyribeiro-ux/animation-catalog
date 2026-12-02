/**
 * Night vision: converts an image to P43 phosphor green on a 2D canvas with live sensor
 * noise, subtle scanline flicker, circular optical vignette and drifting exposure gain.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-02.jpg';
const CANVAS_W = 480;
const CANVAS_H = 270;
const NOISE_STRENGTH = 42; // amplitude of live phosphor grain
const GAIN_PERIOD = 2.6; // seconds per auto-gain breathing cycle
const VIGNETTE_STRENGTH = 0.68; // edge darkening of the optical tube
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d', { willReadFrequently: true });
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

const outImage = ctx.createImageData(CANVAS_W, CANVAS_H);
const outData = outImage.data;

// Precompute circular optical vignette and a fast deterministic noise table.
const TOTAL = CANVAS_W * CANVAS_H;
const vignette = new Float32Array(TOTAL);
const cx = CANVAS_W * 0.5;
const cy = CANVAS_H * 0.5;
const maxR = Math.hypot(cx, cy);
for (let y = 0; y < CANVAS_H; y++) {
  for (let x = 0; x < CANVAS_W; x++) {
    const d = Math.hypot(x - cx, y - cy) / maxR;
    vignette[y * CANVAS_W + x] = Math.max(0.15, 1 - d * d * VIGNETTE_STRENGTH);
  }
}

const NOISE_LEN = 65536;
const noiseTable = new Int8Array(NOISE_LEN);
let seed = 1337;
for (let i = 0; i < NOISE_LEN; i++) {
  seed = (seed * 16807) % 2147483647;
  noiseTable[i] = Math.round(((seed / 2147483647) * 2 - 1) * NOISE_STRENGTH);
}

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
  luma = new Uint8Array(TOTAL);
  for (let i = 0, p = 0; i < TOTAL; i++, p += 4) {
    luma[i] = Math.round(raw[p] * 0.299 + raw[p + 1] * 0.587 + raw[p + 2] * 0.114);
  }
  render(0);
}

function render(now) {
  if (!luma) return;
  const gain = 1.05 + Math.sin((now / GAIN_PERIOD) * Math.PI * 2) * 0.18;
  const flicker = 0.96 + Math.sin(now * 37) * 0.04;
  const noiseShift = Math.floor(now * 9973) & (NOISE_LEN - 1);

  for (let y = 0; y < CANVAS_H; y++) {
    const scan = (y & 1) === 0 ? 1 : 0.86;
    const row = y * CANVAS_W;
    for (let x = 0; x < CANVAS_W; x++) {
      const i = row + x;
      const n = noiseTable[(i * 3 + noiseShift) & (NOISE_LEN - 1)];
      let g = (luma[i] * gain + 18 + n) * vignette[i] * scan * flicker;
      if (g < 0) g = 0;
      else if (g > 255) g = 255;

      const oi = i << 2;
      outData[oi] = g * 0.16;
      outData[oi + 1] = g;
      outData[oi + 2] = g * 0.28;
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
