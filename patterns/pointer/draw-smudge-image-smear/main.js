/**
 * Smudge brush over a photograph. Each dab clips a circle at the pointer and redraws the
 * pixels from just behind the movement into that circle, so the image is pulled along the
 * stroke and blended as it goes — the wet-thumb smear. Dabs are stamped along the pointer's
 * path so a fast swipe leaves one continuous streak.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE = '/assets/abstract-03.jpg';
const BRUSH_RADIUS = 36; // px radius of the smudge dab
const PULL = 0.5; // how far pixels travel per dab, as a share of the brush radius
const DAB_ALPHA = 0.62; // blending strength of one dab
const DAB_STEP = 9; // px between dabs along the pointer path
// ---------------------------------------------------------------------------------------------

const print = document.querySelector('[data-print]');
const canvas = print.querySelector('canvas');
const ctx = canvas.getContext('2d');
const stateLabel = document.querySelector('[data-state]');
const resetButton = document.querySelector('[data-reset]');

let last = null;
let smudged = false;
const image = new Image();
image.src = IMAGE;

function build() {
  const width = Math.max(1, print.clientWidth);
  const height = Math.max(1, print.clientHeight);
  canvas.width = width;
  canvas.height = height;
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const w = image.naturalWidth * scale;
  const h = image.naturalHeight * scale;
  ctx.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
  last = null;
  smudged = false;
  stateLabel.textContent = 'fresh print';
}

function dab(x, y, ux, uy) {
  const r = BRUSH_RADIUS;
  const d = r * 2;
  const ox = ux * r * PULL;
  const oy = uy * r * PULL;
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalAlpha = DAB_ALPHA;
  ctx.drawImage(canvas, x - ox - r, y - oy - r, d, d, x - r, y - r, d, d);
  ctx.restore();
}

function pointFromEvent(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * (canvas.width / rect.width),
    y: (e.clientY - rect.top) * (canvas.height / rect.height),
  };
}

canvas.addEventListener('pointermove', (e) => {
  const p = pointFromEvent(e);
  if (!last) {
    last = p;
    return;
  }
  const dx = p.x - last.x;
  const dy = p.y - last.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return;
  const ux = dx / dist;
  const uy = dy / dist;
  for (let t = DAB_STEP; t < dist; t += DAB_STEP) dab(last.x + ux * t, last.y + uy * t, ux, uy);
  dab(p.x, p.y, ux, uy);
  last = p;
  if (!smudged) {
    smudged = true;
    stateLabel.textContent = 'smeared — keep working it';
  }
});
canvas.addEventListener('pointerleave', () => {
  last = null;
});
resetButton.addEventListener('click', () => {
  if (image.complete) build();
});

image.decode().then(build).catch(() => {
  image.onload = build;
});

new ResizeObserver(() => {
  if (image.complete && image.naturalWidth > 0) build();
}).observe(print);
