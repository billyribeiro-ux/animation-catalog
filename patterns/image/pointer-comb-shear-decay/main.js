/**
 * Comb shear with decay. The print is sliced into horizontal rows held on one canvas.
 * While the pointer is down, rows near it take a share of the stroke's horizontal delta,
 * weighted by a gaussian band around the pointer's height with a little per-row variation
 * so the comb catches unevenly. Every frame each row's shift decays exponentially, so the
 * mark combed into the photo slowly walks back to straight.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ROW_HEIGHT = 9; // CSS px per row slice
const COMB_BAND = 110; // px, gaussian reach of the stroke around the pointer's height
const MAX_SHIFT = 100; // px, furthest any row may slide
const DECAY_TAU = 2.4; // seconds for a row to lose ~63% of its shift
const FOLLOW = 0.62; // share of the stroke's delta a row takes at full weight
const WOBBLE = 0.25; // per-row variation in how the comb catches
// ---------------------------------------------------------------------------------------------

const plate = document.querySelector('.plate');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const photoCanvas = document.createElement('canvas');
const photoCtx = photoCanvas.getContext('2d');

let width = 0;
let height = 0;
let dpr = 1;
let rows = 0;
let shifts = new Float32Array(0);
let loaded = false;
let dragging = false;
let lastX = 0;
let pointerY = 0;

function paintPhoto() {
  photoCanvas.width = canvas.width;
  photoCanvas.height = canvas.height;
  const iw = image.naturalWidth;
  const ih = image.naturalHeight;
  const s = Math.max(photoCanvas.width / iw, photoCanvas.height / ih);
  const dw = iw * s;
  const dh = ih * s;
  photoCtx.drawImage(image, (photoCanvas.width - dw) / 2, (photoCanvas.height - dh) / 2, dw, dh);
}

function layout() {
  const rect = plate.getBoundingClientRect();
  width = Math.max(240, Math.round(rect.width));
  height = Math.max(160, Math.round(rect.height));
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (loaded) paintPhoto();
  const next = Math.ceil(height / ROW_HEIGHT);
  const grown = new Float32Array(next);
  grown.set(shifts.subarray(0, Math.min(shifts.length, next)));
  shifts = grown;
  rows = next;
}

function comb(deltaX, localY) {
  for (let i = 0; i < rows; i++) {
    const mid = (i + 0.5) * ROW_HEIGHT;
    const q = (mid - localY) / COMB_BAND;
    const uneven = 1 - WOBBLE + WOBBLE * (0.5 + 0.5 * Math.sin(i * 2.13));
    const weight = Math.exp(-(q * q)) * uneven;
    const shifted = shifts[i] + deltaX * weight * FOLLOW;
    shifts[i] = Math.max(-MAX_SHIFT, Math.min(MAX_SHIFT, shifted));
  }
}

function draw() {
  ctx.fillStyle = '#eae1cf';
  ctx.fillRect(0, 0, width, height);
  if (!loaded) return;
  const rowDev = ROW_HEIGHT * dpr;
  for (let i = 0; i < rows; i++) {
    const y = i * ROW_HEIGHT;
    const sy = Math.round(y * dpr);
    const sh = Math.min(rowDev + dpr * 0.6, photoCanvas.height - sy);
    if (sh <= 0) break;
    ctx.drawImage(photoCanvas, 0, sy, photoCanvas.width, sh, shifts[i], y, width, sh / dpr);
  }
}

const image = new Image();
image.onload = () => {
  loaded = true;
  paintPhoto();
};
image.src = '/assets/abstract-05.jpg';

plate.addEventListener('pointerdown', (event) => {
  dragging = true;
  lastX = event.clientX;
  pointerY = event.clientY;
  if (plate.setPointerCapture) plate.setPointerCapture(event.pointerId);
});

window.addEventListener(
  'pointermove',
  (event) => {
    pointerY = event.clientY;
    if (!dragging) return;
    const step = Math.max(-60, Math.min(60, event.clientX - lastX));
    lastX = event.clientX;
    const rect = canvas.getBoundingClientRect();
    comb(step, event.clientY - rect.top);
  },
  { passive: true }
);

const release = () => {
  dragging = false;
};
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);

new ResizeObserver(layout).observe(plate);
layout();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  const keep = Math.exp(-dt / DECAY_TAU);
  for (let i = 0; i < rows; i++) shifts[i] *= keep;
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
