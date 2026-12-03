/**
 * Fractal Mandelbrot zoom. Smooth continuous escape-time iteration with cardioid/bulb
 * early bailout renders a gentle exponential zoom into Seahorse Valley on a compact pixel
 * buffer, paired with a luminous cycling boundary palette LUT.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BUFFER_WIDTH = 384; // compute buffer width (<= 480 for software rendering budget)
const BUFFER_HEIGHT = 216; // compute buffer height (16:9 scaled cleanly by CSS)
const TARGET_RE = -0.7436438870371587; // Seahorse Valley spiral center (real axis)
const TARGET_IM = 0.13182590420531197; // Seahorse Valley spiral center (imaginary axis)
const START_SCALE = 0.022; // initial half-height inside Seahorse Valley spiral channel
const ZOOM_RATE = 0.42; // exponential zoom speed per second
const LOOP_DURATION = 14.5; // seconds before smoothly returning to start scale
const MAX_ITER = 128; // maximum escape iterations for lush spiral filigree
const COLOR_DENSITY = 34; // palette cycles across smooth iteration gradient
const CYCLE_SPEED = 0.36; // luminous palette rotation speed (cycles per second)
const FOCAL_X = 0.62; // screen x-fraction where the spiral focus sits
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const zoomEl = document.querySelector('[data-zoom]');
const ctx = canvas.getContext('2d', { alpha: false });

canvas.width = BUFFER_WIDTH;
canvas.height = BUFFER_HEIGHT;
const imageData = ctx.createImageData(BUFFER_WIDTH, BUFFER_HEIGHT);
const pixels = imageData.data;

// Precompute 2048-entry glowing periodic palette LUT (deep sapphire -> aqua -> gold -> rose).
const LUT_SIZE = 2048;
const LUT_MASK = LUT_SIZE - 1;
const PALETTE_STOPS = [
  [0.0, 6, 8, 28],       // abyssal indigo
  [0.18, 22, 74, 206],   // luminous sapphire
  [0.36, 46, 232, 218],  // electric aqua
  [0.52, 255, 212, 92],  // warm gold glow
  [0.68, 255, 78, 128],  // incandescent coral-rose
  [0.84, 82, 26, 152],   // royal violet
  [1.0, 6, 8, 28],       // wrap cleanly
];

const lut = new Uint8Array(LUT_SIZE * 3);
for (let i = 0; i < LUT_SIZE; i++) {
  const u = i / LUT_SIZE;
  let seg = 0;
  while (seg < PALETTE_STOPS.length - 2 && u > PALETTE_STOPS[seg + 1][0]) seg++;
  const a = PALETTE_STOPS[seg];
  const b = PALETTE_STOPS[seg + 1];
  const t = (u - a[0]) / Math.max(1e-6, b[0] - a[0]);
  const s = t * t * (3 - 2 * t);
  const o = i * 3;
  lut[o] = Math.round(a[1] + (b[1] - a[1]) * s);
  lut[o + 1] = Math.round(a[2] + (b[2] - a[2]) * s);
  lut[o + 2] = Math.round(a[3] + (b[3] - a[3]) * s);
}

const aspect = BUFFER_WIDTH / BUFFER_HEIGHT;
const INV_LN2 = 1 / Math.LN2;
const startTime = performance.now();

function render(elapsed) {
  // Smooth continuous inward zoom that gently resets via cosine ease in the last 2s of loop.
  const loopT = elapsed % LOOP_DURATION;
  const zoomSpan = LOOP_DURATION - 2.0;
  let zoomTime = loopT;
  if (loopT > zoomSpan) {
    const back = (loopT - zoomSpan) / 2.0;
    const ease = 0.5 + 0.5 * Math.cos(back * Math.PI);
    zoomTime = zoomSpan * ease;
  }

  const halfH = START_SCALE * Math.exp(-ZOOM_RATE * zoomTime);
  const halfW = halfH * aspect;
  const minRe = TARGET_RE - halfW * 2 * FOCAL_X;
  const minIm = TARGET_IM - halfH;
  const stepRe = (halfW * 2) / BUFFER_WIDTH;
  const stepIm = (halfH * 2) / BUFFER_HEIGHT;
  const shift = elapsed * CYCLE_SPEED * LUT_SIZE;

  let ptr = 0;
  for (let py = 0; py < BUFFER_HEIGHT; py++) {
    const ci = minIm + py * stepIm;
    const ci2 = ci * ci;

    for (let px = 0; px < BUFFER_WIDTH; px++) {
      const cr = minRe + px * stepRe;

      // Fast interior bailout for the main cardioid and period-2 bulb.
      const q = (cr - 0.25) * (cr - 0.25) + ci2;
      if (q * (q + (cr - 0.25)) <= 0.25 * ci2 || (cr + 1) * (cr + 1) + ci2 <= 0.0625) {
        pixels[ptr++] = 4;
        pixels[ptr++] = 4;
        pixels[ptr++] = 10;
        pixels[ptr++] = 255;
        continue;
      }

      let zr = 0;
      let zi = 0;
      let zr2 = 0;
      let zi2 = 0;
      let iter = 0;
      while (zr2 + zi2 <= 16 && iter < MAX_ITER) {
        zi = 2 * zr * zi + ci;
        zr = zr2 - zi2 + cr;
        zr2 = zr * zr;
        zi2 = zi * zi;
        iter++;
      }

      if (iter === MAX_ITER) {
        pixels[ptr++] = 4;
        pixels[ptr++] = 4;
        pixels[ptr++] = 10;
        pixels[ptr++] = 255;
      } else {
        const logZn = Math.log(zr2 + zi2) * 0.5;
        const smooth = iter + 1 - Math.log(logZn * INV_LN2) * INV_LN2;
        const idx = (Math.floor(smooth * COLOR_DENSITY + shift) & LUT_MASK) * 3;
        pixels[ptr++] = lut[idx];
        pixels[ptr++] = lut[idx + 1];
        pixels[ptr++] = lut[idx + 2];
        pixels[ptr++] = 255;
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
  const mag = 2 / halfH;
  zoomEl.textContent = `${mag >= 100 ? Math.round(mag) : mag.toFixed(1)}×`;
}

render(0);

function frame(now) {
  render((now - startTime) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
