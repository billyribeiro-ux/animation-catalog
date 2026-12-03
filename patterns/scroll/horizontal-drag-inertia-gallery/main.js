/**
 * Drag-and-inertia gallery. While pressed, the strip follows the pointer through a light
 * lerp, so the row reads as if it has mass. On release, the last smoothed pointer velocity
 * is projected forward as momentum and the landing spot is rounded to the nearest slide,
 * then eased out with a single tween — the momentum-and-snap pair that makes a gallery feel
 * thrown rather than released. Nothing scrolls the page; the strip is the whole surface.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DRAG_LAG = 0.28; // share of the remaining pointer distance the strip covers per frame
const MOMENTUM_MS = 220; // px of fling per (px/ms) of release velocity
const SNAP_DURATION = 0.9; // seconds of the snap tween
const SNAP_EASE = 'power3.out';
const OVERSCROLL = 60; // px of elastic give past either end
// ---------------------------------------------------------------------------------------------

const view = document.querySelector('[data-view]');
const strip = document.querySelector('[data-strip]');
const counter = document.querySelector('[data-counter]');
const slides = [...view.querySelectorAll('.slide')];

const pos = { x: 0 };
let dragging = false;
let pointerStart = 0;
let posStart = 0;
let target = 0;
let lastX = 0;
let lastT = 0;
let velocity = 0; // px per ms, smoothed
let tween = null;

function step() {
  if (slides.length < 2) return 1;
  return slides[1].offsetLeft - slides[0].offsetLeft;
}

function bounds() {
  return Math.max(0, strip.scrollWidth - view.clientWidth);
}

function apply() {
  gsap.set(strip, { x: pos.x });
  const index = gsap.utils.clamp(0, slides.length - 1, Math.round(-pos.x / step()));
  counter.textContent = `${String(index + 1).padStart(2, '0')} / ${String(slides.length).padStart(2, '0')}`;
}

view.addEventListener('pointerdown', (event) => {
  dragging = true;
  if (tween) {
    tween.kill();
    tween = null;
  }
  pointerStart = event.clientX;
  posStart = pos.x;
  target = pos.x;
  lastX = event.clientX;
  lastT = performance.now();
  velocity = 0;
  view.setPointerCapture(event.pointerId);
  view.classList.add('is-grabbing');
});

view.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  const now = performance.now();
  const dt = Math.max(1, now - lastT);
  velocity = velocity * 0.7 + ((event.clientX - lastX) / dt) * 0.3;
  lastX = event.clientX;
  lastT = now;
  target = gsap.utils.clamp(-bounds() - OVERSCROLL, OVERSCROLL, posStart + (event.clientX - pointerStart));
});

function release() {
  if (!dragging) return;
  dragging = false;
  view.classList.remove('is-grabbing');
  const projected = pos.x + velocity * MOMENTUM_MS;
  const index = gsap.utils.clamp(0, slides.length - 1, Math.round(-projected / step()));
  tween = gsap.to(pos, { x: -index * step(), duration: SNAP_DURATION, ease: SNAP_EASE, onComplete: () => (tween = null) });
}

view.addEventListener('pointerup', release);
view.addEventListener('pointercancel', release);

gsap.ticker.add(() => {
  if (dragging) pos.x += (target - pos.x) * DRAG_LAG;
  apply();
});
