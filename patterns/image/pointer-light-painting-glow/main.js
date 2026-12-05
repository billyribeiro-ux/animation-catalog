/**
 * Light painting over a photograph. Strokes land on a transparent canvas that sits on top of
 * the picture in screen blend, so bright paint glows and darkness disappears into the photo.
 * Every frame erodes a little of the canvas alpha, which makes trails decay the slow,
 * exponential way a long exposure does instead of snapping off.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BRUSH_WIDTH = 30; // diameter of the outer glow pass, CSS px
const FADE_RATE = 0.2; // per-second exponential decay of the trail
const HUE_SPEED = 90; // hue degrees the brush drifts per 1000 px painted
const WOBBLE = 6; // px of hand jitter woven into the pointer path
const STEP = 12; // px between glow segments along a fast drag
// -----------------------------------------------------------------------------------------------

const artwork = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-paint]');
const hint = document.querySelector('[data-hint]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;

function layout() {
  width = Math.max(1, artwork.clientWidth);
  height = Math.max(1, artwork.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
}
new ResizeObserver(layout).observe(artwork);
layout();

const queue = [];
let painting = false;
let last = null;
let distance = 0;

function localPoint(event) {
  const box = artwork.getBoundingClientRect();
  return { x: event.clientX - box.left, y: event.clientY - box.top };
}

artwork.addEventListener('pointerdown', (event) => {
  painting = true;
  last = localPoint(event);
  artwork.setPointerCapture(event.pointerId);
  hint.classList.add('gone');
});
artwork.addEventListener('pointermove', (event) => {
  if (painting) queue.push(localPoint(event));
});
const stop = () => {
  painting = false;
};
artwork.addEventListener('pointerup', stop);
artwork.addEventListener('pointercancel', stop);

// One glow segment: a wide soft halo, a mid body and a near-white core, all additive.
function drawSegment(from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy);
  const midX = (from.x + to.x) / 2 - (dy / (len || 1)) * Math.sin(distance * 0.05 + to.y * 0.02) * WOBBLE;
  const midY = (from.y + to.y) / 2 + (dx / (len || 1)) * Math.sin(distance * 0.05 + to.y * 0.02) * WOBBLE;

  const hue = (196 + (distance * HUE_SPEED) / 1000) % 360;
  const passes = [
    { w: BRUSH_WIDTH, a: 0.1, l: 55 },
    { w: BRUSH_WIDTH * 0.45, a: 0.32, l: 62 },
    { w: Math.max(2.5, BRUSH_WIDTH * 0.15), a: 0.9, l: 84 },
  ];
  for (const p of passes) {
    ctx.strokeStyle = `hsla(${hue}, 92%, ${p.l}%, ${p.a})`;
    ctx.lineWidth = p.w;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.quadraticCurveTo(midX, midY, to.x, to.y);
    ctx.stroke();
  }
}

let previous = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - previous) / 1000);
  previous = now;

  // Erode the trail on the wall clock so the decay reads the same at any frame rate.
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = `rgba(0, 0, 0, ${1 - Math.exp(-dt * FADE_RATE)})`;
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'lighter';

  if (painting && last) {
    while (queue.length) {
      const next = queue.shift();
      const gap = Math.hypot(next.x - last.x, next.y - last.y);
      const steps = Math.max(1, Math.ceil(gap / STEP));
      let prev = last;
      for (let i = 1; i <= steps; i++) {
        const pt = { x: last.x + ((next.x - last.x) * i) / steps, y: last.y + ((next.y - last.y) * i) / steps };
        drawSegment(prev, pt);
        prev = pt;
      }
      last = next;
    }
  }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
