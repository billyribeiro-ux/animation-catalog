/**
 * Bayer dithering dissolves into the photo.
 *
 * The plate is prepared twice at fixed internal resolution: the true photograph, and a
 * one-bit Bayer dither of it (ink dots on paper, using the classic 8×8 ordered matrix).
 * Development sweeps a progress value from 0 to 1; each pixel shows the photo where its
 * Bayer cell threshold has cleared, and the dither where it has not — the ordered
 * dissolve that makes the print develop out of its own dot pattern.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IW = 480; // internal buffer width
const IH = 300; // internal buffer height
const DEVELOP = 5; // seconds from full dither to full photograph
const INK = [24, 26, 30]; // dither dot colour
const PAPER = [244, 245, 247]; // dither ground
// The classic 8x8 Bayer matrix, 0..63.
const BAYER = [
  0, 32, 8, 40, 2, 34, 10, 42,
  48, 16, 56, 24, 50, 18, 58, 26,
  12, 44, 4, 36, 14, 46, 6, 38,
  60, 28, 52, 20, 62, 30, 54, 22,
  3, 35, 11, 43, 1, 33, 9, 41,
  51, 19, 59, 27, 49, 17, 57, 25,
  15, 47, 7, 39, 13, 45, 5, 37,
  63, 31, 55, 23, 61, 29, 53, 21,
];
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const statusEl = document.querySelector('[data-status]');
const pctEl = document.querySelector('[data-pct]');
const barEl = document.querySelector('[data-bar]');
const timerEl = document.querySelector('[data-timer]');

const photo = new Uint8ClampedArray(IW * IH * 4);
const dither = new Uint8ClampedArray(IW * IH * 4);
const outImg = ctx.createImageData(IW, IH);

const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2);
let t0 = 0;

function frame(now) {
  if (!t0) t0 = now;
  const elapsed = (now - t0) / 1000;
  const p = easeInOut(Math.min(1, elapsed / DEVELOP));

  const data = outImg.data;
  let i4 = 0;
  for (let y = 0; y < IH; y++) {
    const brow = (y % 8) * 8;
    for (let x = 0; x < IW; x++, i4 += 4) {
      const thr = (BAYER[brow + (x % 8)] + 0.5) / 64;
      const from = thr < p ? photo : dither;
      data[i4] = from[i4];
      data[i4 + 1] = from[i4 + 1];
      data[i4 + 2] = from[i4 + 2];
      data[i4 + 3] = 255;
    }
  }
  ctx.putImageData(outImg, 0, 0);

  const pct = Math.round(p * 100);
  pctEl.textContent = `${String(pct).padStart(3, '0')}%`;
  statusEl.textContent = p < 1 ? 'DEVELOPING' : 'FIXED · ARCHIVAL';
  barEl.style.transform = `scaleX(${p.toFixed(3)})`;
  const secs = Math.min(elapsed, DEVELOP);
  timerEl.textContent = `T+${String(Math.floor(secs / 60)).padStart(2, '0')}:${(secs % 60).toFixed(1).padStart(4, '0')}`;
  requestAnimationFrame(frame);
}

function drawCover(context, image, w, h) {
  const s = Math.max(w / image.naturalWidth, h / image.naturalHeight);
  const dw = image.naturalWidth * s;
  const dh = image.naturalHeight * s;
  context.drawImage(image, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

const plate = new Image();
plate.src = '/assets/abstract-01.jpg';
plate.onload = () => {
  const stage = document.createElement('canvas');
  stage.width = IW;
  stage.height = IH;
  const sctx = stage.getContext('2d');
  drawCover(sctx, plate, IW, IH);
  const prepared = sctx.getImageData(0, 0, IW, IH).data;
  photo.set(prepared);
  for (let y = 0; y < IH; y++) {
    const brow = (y % 8) * 8;
    for (let x = 0; x < IW; x++) {
      const i = (y * IW + x) * 4;
      const l = (0.2126 * prepared[i] + 0.7152 * prepared[i + 1] + 0.0722 * prepared[i + 2]) / 255;
      const thr = (BAYER[brow + (x % 8)] + 0.5) / 64;
      const tone = l < thr ? INK : PAPER;
      dither[i] = tone[0];
      dither[i + 1] = tone[1];
      dither[i + 2] = tone[2];
    }
  }
  requestAnimationFrame(frame);
};
