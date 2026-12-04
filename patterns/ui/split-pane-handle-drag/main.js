/**
 * Split-pane resizer: dragging the central handle re-divides a two-panel workspace. The
 * pointer sets a target width and the pane follows it through a short lerp, so the layout
 * keeps travelling briefly after the pointer stops. The handle glows while it is grabbed,
 * breathes faintly when idle, and a badge above it reports the live pane width.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MIN_W = 260; // narrowest the left pane may go, in px
const MAX_SHARE = 0.62; // widest it may go, as a share of the viewport
const FOLLOW = 0.18; // lerp factor per tick; lower = springier follow
const PULSE = 2.6; // seconds per idle glow breath
const STEP = 24; // px per arrow-key press
// ---------------------------------------------------------------------------------------------

const left = document.querySelector('.pane-left');
const handle = document.querySelector('[data-handle]');
const label = document.querySelector('[data-width-label]');

const clampW = (w) => Math.max(MIN_W, Math.min(window.innerWidth * MAX_SHARE, w));

let target = clampW(left.getBoundingClientRect().width);
let current = target;
label.textContent = `${Math.round(current)} px`;

let dragging = false;
handle.addEventListener('pointerdown', (event) => {
  dragging = true;
  handle.setPointerCapture(event.pointerId);
  handle.classList.add('active');
  document.body.classList.add('dragging');
});
handle.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  target = clampW(event.clientX - handle.offsetWidth / 2);
});
const release = () => {
  dragging = false;
  handle.classList.remove('active');
  document.body.classList.remove('dragging');
};
handle.addEventListener('pointerup', release);
handle.addEventListener('pointercancel', release);
handle.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowLeft') target = clampW(target - STEP);
  if (event.key === 'ArrowRight') target = clampW(target + STEP);
});
window.addEventListener('resize', () => {
  target = clampW(target);
});

// Idle glow breathes; the hot glow is handled by the .active class in CSS.
gsap.to('[data-glow]', {
  opacity: 0.42,
  duration: PULSE / 2,
  yoyo: true,
  repeat: -1,
  ease: 'sine.inOut',
});

gsap.ticker.add(() => {
  current += (target - current) * FOLLOW;
  if (Math.abs(target - current) < 0.4) current = target;
  left.style.width = `${current.toFixed(1)}px`;
  label.textContent = `${Math.round(current)} px`;
});
