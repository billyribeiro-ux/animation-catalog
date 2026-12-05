/**
 * Smear and heal. The visible canvas is a live buffer of the print under the glass.
 * Every frame the buffer is pulled back toward the crisp original by a small alpha
 * (the heal). While the pointer is down, the stroke is divided into stamps along its
 * path: each stamp clips a brush circle and re-blits the canvas shifted by the local
 * motion, so the image drags itself along like a thumb across glass. Stop touching and
 * the heal converges the smudge back to crisp.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BRUSH = 70; // px radius of the thumb's contact circle
const HEAL_TAU = 1.15; // seconds for a smudge to lose ~63% of its strength
const STAMP_ALPHA = 0.85; // opacity of one feedback stamp
const STAMP_STEP = 26; // px between stamps along the stroke
const THUMB_SIZE = 150; // px, the soft highlight that tracks the pointer
// ---------------------------------------------------------------------------------------------

const frameEl = document.querySelector('[data-frame]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const thumb = document.querySelector('[data-thumb]');
const photoCanvas = document.createElement('canvas');
const photoCtx = photoCanvas.getContext('2d');

let width = 0;
let height = 0;
let dpr = 1;
let loaded = false;
let dragging = false;
let prevX = 0;
let prevY = 0;
let hasPrev = false;

function paintPhoto() {
  photoCanvas.width = canvas.width;
  photoCanvas.height = canvas.height;
  const iw = image.naturalWidth;
  const ih = image.naturalHeight;
  const s = Math.max(photoCanvas.width / iw, photoCanvas.height / ih);
  const dw = iw * s;
  const dh = ih * s;
  photoCtx.drawImage(image, (photoCanvas.width - dw) / 2, (photoCanvas.height - dh) / 2, dw, dh);
  ctx.drawImage(photoCanvas, 0, 0);
}

function layout() {
  const rect = frameEl.getBoundingClientRect();
  width = Math.max(240, Math.round(rect.width));
  height = Math.max(160, Math.round(rect.height));
  dpr = Math.min(window.devicePixelRatio || 1, 1.25);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  if (loaded) {
    paintPhoto();
  } else {
    ctx.fillStyle = '#0c0d10';
    ctx.fillRect(0, 0, width, height);
  }
}

function stampSegment(x0, y0, x1, y1) {
  const dx = (x1 - x0) * dpr;
  const dy = (y1 - y0) * dpr;
  const len = Math.hypot(dx, dy);
  const steps = Math.max(1, Math.ceil(len / STAMP_STEP));
  const radius = BRUSH * dpr;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const sx = (x0 + (x1 - x0) * t) * dpr;
    const sy = (y0 + (y1 - y0) * t) * dpr;
    ctx.save();
    ctx.beginPath();
    ctx.arc(sx, sy, radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.globalAlpha = STAMP_ALPHA;
    // Feedback: pull the buffer itself along the stroke's local motion.
    ctx.drawImage(canvas, dx / steps, dy / steps);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

const image = new Image();
image.onload = () => {
  loaded = true;
  paintPhoto();
};
image.src = '/assets/abstract-08.jpg';

frameEl.addEventListener('pointerdown', (event) => {
  dragging = true;
  hasPrev = false;
  if (frameEl.setPointerCapture) frameEl.setPointerCapture(event.pointerId);
});

window.addEventListener(
  'pointermove',
  (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    thumb.style.transform = `translate(${event.clientX}px, ${event.clientY}px)`;
    if (!dragging) return;
    if (hasPrev) stampSegment(prevX, prevY, x, y);
    prevX = x;
    prevY = y;
    hasPrev = true;
  },
  { passive: true }
);

window.addEventListener('pointerdown', (event) => {
  thumb.style.transform = `translate(${event.clientX}px, ${event.clientY}px)`;
  thumb.classList.add('on');
});
const release = () => {
  dragging = false;
  hasPrev = false;
  thumb.classList.remove('on');
};
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);

new ResizeObserver(layout).observe(frameEl);
layout();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  if (loaded) {
    // Heal: blend the buffer back toward the untouched print.
    ctx.globalAlpha = 1 - Math.exp(-dt / HEAL_TAU);
    ctx.drawImage(photoCanvas, 0, 0);
    ctx.globalAlpha = 1;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
