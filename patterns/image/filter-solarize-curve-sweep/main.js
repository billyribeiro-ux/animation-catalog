/**
 * Sabattier solarization.
 *
 * A reversal curve folds the photograph's midtones around a pivot — shadows and highlights
 * stay put, mids invert, and a bright Mackie seam burns where the fold crosses. The pointer
 * sets the pivot from its x and the strength from its y; the live curve is a 256-entry LUT
 * rebuilt every frame, and the printed values chase the pointer through an exponential
 * follow so the sweep is still travelling half a second after the pointer stops.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE = '/assets/abstract-07.jpg';
const PIVOT_RANGE = [0.16, 0.84]; // pivot positions mapped from the pointer's x
const AMOUNT_RANGE = [0.15, 1.0]; // reversal strengths mapped from the pointer's y
const FOLD = 0.26; // width of the tonal fold around the pivot
const SEAM = 0.055; // width of the bright Mackie line at the pivot
const SEAM_GAIN = 0.34; // strength of the Mackie line
const FOLLOW = 3.6; // how fast the curve chases the pointer, per second
const WOBBLE = 0.012; // idle drift of the pivot while the pointer rests
const START = { pivot: 0.5, amount: 0.62 };
const MAX_WIDTH = 900;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const pivotText = document.querySelector('[data-pivot]');
const amountText = document.querySelector('[data-amount]');

const photo = new Image();
photo.src = IMAGE;

let width = 2;
let height = 2;
let base = null;
let out = null;
const lut = new Uint8ClampedArray(256);
const target = { ...START };
const cur = { ...START };

function layout() {
  const rect = stage.getBoundingClientRect();
  if (rect.width < 40 || rect.height < 40) return;
  const scale = Math.min(Math.min(window.devicePixelRatio || 1, 1.5), MAX_WIDTH / rect.width);
  width = Math.max(2, Math.round(rect.width * scale));
  height = Math.max(2, Math.round(rect.height * scale));
  canvas.width = width;
  canvas.height = height;
  if (!photo.complete || !photo.naturalWidth) return;
  const cover = Math.max(width / photo.naturalWidth, height / photo.naturalHeight);
  const dw = photo.naturalWidth * cover;
  const dh = photo.naturalHeight * cover;
  const hold = document.createElement('canvas');
  hold.width = width;
  hold.height = height;
  const hctx = hold.getContext('2d');
  hctx.drawImage(photo, (width - dw) / 2, (height - dh) / 2, dw, dh);
  base = hctx.getImageData(0, 0, width, height);
  out = ctx.createImageData(width, height);
}

function buildLut() {
  for (let v = 0; v < 256; v++) {
    const x = v / 255;
    const m = cur.amount * Math.exp(-(((x - cur.pivot) / FOLD) ** 2));
    let y = x + (1 - 2 * x) * m;
    y += SEAM_GAIN * cur.amount * Math.exp(-(((x - cur.pivot) / SEAM) ** 2));
    lut[v] = Math.min(255, Math.max(0, Math.round(y * 255)));
  }
}

function render() {
  if (!base || !out) return;
  buildLut();
  const src = base.data;
  const dst = out.data;
  for (let i = 0; i < src.length; i += 4) {
    dst[i] = lut[src[i]];
    dst[i + 1] = lut[src[i + 1]];
    dst[i + 2] = lut[src[i + 2]];
    dst[i + 3] = 255;
  }
  ctx.putImageData(out, 0, 0);
}

window.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  const px = (event.clientX - rect.left) / rect.width;
  const py = (event.clientY - rect.top) / rect.height;
  target.pivot = PIVOT_RANGE[0] + (PIVOT_RANGE[1] - PIVOT_RANGE[0]) * Math.min(1, Math.max(0, px));
  target.amount = AMOUNT_RANGE[0] + (AMOUNT_RANGE[1] - AMOUNT_RANGE[0]) * Math.min(1, Math.max(0, py));
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  const k = 1 - Math.exp(-FOLLOW * dt);
  cur.pivot += (target.pivot + WOBBLE * Math.sin(t * 0.9) - cur.pivot) * k;
  cur.amount += (target.amount - cur.amount) * k;
  render();
  if (pivotText && amountText) {
    pivotText.textContent = cur.pivot.toFixed(2);
    amountText.textContent = `${Math.round(cur.amount * 100)}%`;
  }
  requestAnimationFrame(frame);
}

photo.addEventListener('load', layout);
new ResizeObserver(layout).observe(stage);
layout();
requestAnimationFrame(frame);
