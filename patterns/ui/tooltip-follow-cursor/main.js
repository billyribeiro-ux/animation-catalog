/**
 * Cursor-following tooltip: glides beside the pointer with frame-rate-independent damping,
 * subtle velocity-coupled tilt, viewport edge clamping, and live contextual plate updates.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW_SPEED = 11; // exponential damping rate (higher = tighter follow)
const OFFSET_X = 22; // horizontal offset from the cursor in pixels
const OFFSET_Y = 22; // vertical offset from the cursor in pixels
const MAX_TILT = 8; // maximum velocity-driven tilt angle in degrees
const TILT_GAIN = 0.012; // how strongly horizontal velocity tilts the tooltip
// ---------------------------------------------------------------------------------------------

const zone = document.querySelector('[data-canvas-zone]');
const plates = [...document.querySelectorAll('[data-plate]')];
const follower = document.querySelector('[data-follower]');
const dot = document.querySelector('[data-dot]');
const swatchEl = follower.querySelector('[data-tip-swatch]');
const codeEl = follower.querySelector('[data-tip-code]');
const coordsEl = follower.querySelector('[data-tip-coords]');
const titleEl = follower.querySelector('[data-tip-title]');
const noteEl = follower.querySelector('[data-tip-note]');

let inside = false;
let targetX = window.innerWidth * 0.5;
let targetY = window.innerHeight * 0.5;
let curX = targetX;
let curY = targetY;
let rawX = targetX;
let rawY = targetY;
let tilt = 0;

function updatePlateContext(x, y) {
  const rect = zone.getBoundingClientRect();
  const relX = Math.max(0, Math.min(1, (x - rect.left) / Math.max(1, rect.width)));
  const relY = Math.max(0, Math.min(1, (y - rect.top) / Math.max(1, rect.height)));
  const col = relX < 0.5 ? 0 : 1;
  const row = relY < 0.5 ? 0 : 1;
  const plate = plates[row * 2 + col] || plates[0];

  plates.forEach((p) => p.classList.toggle('hovered', p === plate));
  codeEl.textContent = plate.dataset.code;
  titleEl.textContent = plate.dataset.title;
  noteEl.textContent = plate.dataset.note;
  swatchEl.style.background = plate.dataset.color;
  coordsEl.textContent = `X ${String(Math.round(x - rect.left)).padStart(3, '0')} · Y ${String(Math.round(y - rect.top)).padStart(3, '0')}`;
}

function clampTarget(clientX, clientY) {
  const tipW = follower.offsetWidth || 248;
  const tipH = follower.offsetHeight || 96;
  const flipX = clientX + OFFSET_X + tipW > window.innerWidth - 16;
  const flipY = clientY + OFFSET_Y + tipH > window.innerHeight - 16;
  targetX = flipX ? clientX - tipW - OFFSET_X : clientX + OFFSET_X;
  targetY = flipY ? clientY - tipH - OFFSET_Y : clientY + OFFSET_Y;
}

zone.addEventListener('pointerenter', (e) => {
  inside = true;
  rawX = e.clientX;
  rawY = e.clientY;
  clampTarget(e.clientX, e.clientY);
  // Seed slightly behind the pointer so initial arrival shows smooth glide.
  curX = targetX - 18;
  curY = targetY + 14;
  updatePlateContext(e.clientX, e.clientY);

  gsap.killTweensOf([follower, dot]);
  gsap.to(follower, { opacity: 1, scale: 1, duration: 0.28, ease: 'power3.out' });
  gsap.to(dot, { opacity: 1, scale: 1, duration: 0.2, ease: 'power2.out' });
});

zone.addEventListener('pointermove', (e) => {
  if (!inside) {
    inside = true;
    gsap.to([follower, dot], { opacity: 1, duration: 0.22, ease: 'power2.out' });
  }
  rawX = e.clientX;
  rawY = e.clientY;
  clampTarget(e.clientX, e.clientY);
  updatePlateContext(e.clientX, e.clientY);
});

zone.addEventListener('pointerleave', () => {
  inside = false;
  plates.forEach((p) => p.classList.remove('hovered'));
  gsap.killTweensOf([follower, dot]);
  gsap.to(follower, { opacity: 0, scale: 0.94, duration: 0.22, ease: 'power2.in' });
  gsap.to(dot, { opacity: 0, scale: 0.7, duration: 0.18, ease: 'power2.in' });
});

let lastSec = performance.now() / 1000;

function tick(ms) {
  const now = ms / 1000;
  const dt = Math.min(0.1, Math.max(0.001, now - lastSec));
  lastSec = now;

  if (inside) {
    const factor = 1 - Math.exp(-FOLLOW_SPEED * dt);
    const prevX = curX;
    curX += (targetX - curX) * factor;
    curY += (targetY - curY) * factor;

    const vx = (curX - prevX) / dt;
    const targetTilt = Math.max(-MAX_TILT, Math.min(MAX_TILT, vx * TILT_GAIN));
    tilt += (targetTilt - tilt) * (1 - Math.exp(-12 * dt));

    follower.style.transform = `translate3d(${curX.toFixed(2)}px, ${curY.toFixed(2)}px, 0) rotate(${tilt.toFixed(2)}deg)`;
    dot.style.transform = `translate3d(${rawX.toFixed(1)}px, ${rawY.toFixed(1)}px, 0)`;
  }

  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
