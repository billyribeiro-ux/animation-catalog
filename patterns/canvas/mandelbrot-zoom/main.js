/**
 * Endless Mandelbrot zoom into Seahorse Valley on a 2D canvas ImageData buffer.
 *
 * Exponential magnification dives toward a deeply nested double-spiral point while adaptive
 * iteration ceilings and smooth normalized escape-time coloring reveal fresh filaments at every
 * scale. Before IEEE-754 double precision bottoms out, the zoom eases smoothly back into the
 * cycle so the descent runs endlessly.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BUF_W = 420; // internal pixel buffer width (<= 480 for software rendering)
const BUF_H = 236; // internal pixel buffer height (16:9)
const TARGET_RE = -0.7436438870371587; // real coordinate of Seahorse Valley spiral
const TARGET_IM = 0.13182590420531197; // imaginary coordinate of Seahorse Valley spiral
const START_SCALE = 1.65; // starting half-height in complex units
const ZOOM_RATE = 1.15; // exponential zoom rate per second
const CYCLE_SECONDS = 14.5; // full descent duration before looping smoothly
const WARMUP = 4.6; // seconds into the dive on load so deep spirals fill the viewport
const BASE_ITER = 86; // iteration count at outer zoom
const MAX_ITER = 190; // cap on iterations deep in the valley
const LUT_SIZE = 1024;
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const magEl = document.querySelector('[data-mag]');
const ctx = canvas.getContext('2d');

canvas.width = BUF_W;
canvas.height = BUF_H;

const imageData = ctx.createImageData(BUF_W, BUF_H);
const pixels = imageData.data;

// Copper, ivory, midnight-cobalt cyclic gradient table.
const lut = new Uint8Array(LUT_SIZE * 3);
const STOPS = [
  [0.0, 9, 14, 28],
  [0.18, 28, 56, 102],
  [0.38, 198, 106, 46],
  [0.56, 248, 224, 178],
  [0.74, 168, 72, 34],
  [0.89, 26, 42, 74],
  [1.0, 9, 14, 28],
];
for (let i = 0; i < LUT_SIZE; i++) {
  const u = i / (LUT_SIZE - 1);
  let s = 0;
  while (s < STOPS.length - 2 && u > STOPS[s + 1][0]) s++;
  const a = STOPS[s];
  const b = STOPS[s + 1];
  const f = (u - a[0]) / Math.max(1e-6, b[0] - a[0]);
  const smoothF = f * f * (3 - 2 * f);
  lut[i * 3] = Math.round(a[1] + (b[1] - a[1]) * smoothF);
  lut[i * 3 + 1] = Math.round(a[2] + (b[2] - a[2]) * smoothF);
  lut[i * 3 + 2] = Math.round(a[3] + (b[3] - a[3]) * smoothF);
}

const INV_LOG2 = 1 / Math.LN2;
const ASPECT = BUF_W / BUF_H;

function render(now) {
  const cycleT = (now + WARMUP) % CYCLE_SECONDS;
  // Smooth rewind during the final 1.4s so the endless zoom never hard-cuts.
  const diveT = cycleT < CYCLE_SECONDS - 1.4
    ? cycleT
    : (CYCLE_SECONDS - 1.4) * (1 - ((cycleT - (CYCLE_SECONDS - 1.4)) / 1.4) ** 2);

  const zoom = Math.exp(diveT * ZOOM_RATE);
  const halfH = START_SCALE / zoom;
  const halfW = halfH * ASPECT;
  const maxIter = Math.min(MAX_ITER, Math.floor(BASE_ITER + diveT * 7.5));

  magEl.textContent = `${zoom.toExponential(1)}×`;

  // Shift focal spiral slightly right of the left editorial copy block.
  const centerRe = TARGET_RE - halfW * 0.24;
  const centerIm = TARGET_IM;
  const minRe = centerRe - halfW;
  const minIm = centerIm - halfH;
  const stepRe = (halfW * 2) / BUF_W;
  const stepIm = (halfH * 2) / BUF_H;
  const palettePhase = now * 0.04;

  let offset = 0;
  for (let py = 0; py < BUF_H; py++) {
    const ci = minIm + py * stepIm;
    for (let px = 0; px < BUF_W; px++) {
      const cr = minRe + px * stepRe;

      // Quick cardioid & period-2 bulb interior skip for speed.
      const q = (cr - 0.25) * (cr - 0.25) + ci * ci;
      if (q * (q + (cr - 0.25)) < 0.25 * ci * ci || (cr + 1) * (cr + 1) + ci * ci < 0.0625) {
        pixels[offset] = 7;
        pixels[offset + 1] = 9;
        pixels[offset + 2] = 14;
        pixels[offset + 3] = 255;
        offset += 4;
        continue;
      }

      let zr = 0;
      let zi = 0;
      let zr2 = 0;
      let zi2 = 0;
      let iter = 0;

      while (zr2 + zi2 <= 16 && iter < maxIter) {
        zi = 2 * zr * zi + ci;
        zr = zr2 - zi2 + cr;
        zr2 = zr * zr;
        zi2 = zi * zi;
        iter++;
      }

      if (iter === maxIter) {
        pixels[offset] = 7;
        pixels[offset + 1] = 9;
        pixels[offset + 2] = 14;
        pixels[offset + 3] = 255;
      } else {
        const smooth = iter + 1 - Math.log(Math.log(zr2 + zi2) * 0.5) * INV_LOG2;
        const t = (smooth * 0.048 + palettePhase) % 1;
        const idx = (((t < 0 ? t + 1 : t) * (LUT_SIZE - 1)) | 0) * 3;
        pixels[offset] = lut[idx];
        pixels[offset + 1] = lut[idx + 1];
        pixels[offset + 2] = lut[idx + 2];
        pixels[offset + 3] = 255;
      }
      offset += 4;
    }
  }

  ctx.putImageData(imageData, 0, 0);
}

render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
