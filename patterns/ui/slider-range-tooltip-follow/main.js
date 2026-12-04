/**
 * Range slider with a following value bubble. The bubble trails the thumb through a short
 * ease and tilts with the drag's velocity, so fast moves lean it into the motion and it
 * levels as the drag settles. The catalogue count and the product grid re-price on every move.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_VALUE = 960; // top of the range, in dollars
const START_VALUE = 691;
const TILT_FACTOR = 9; // degrees of bubble tilt per px/ms of drag velocity
const TILT_MAX = 13; // degrees the bubble may lean
const FOLLOW_DURATION = 0.24; // seconds the bubble trails the thumb
const TILT_DURATION = 0.18; // seconds the tilt ease takes
// ---------------------------------------------------------------------------------------------

const CATALOG = 128;
const THUMB = 26; // thumb diameter, matches the CSS

const track = document.querySelector('[data-track]');
const thumb = document.querySelector('[data-thumb]');
const fill = document.querySelector('[data-fill]');
const bubble = document.querySelector('[data-bubble]');
const bubbleValue = document.querySelector('[data-bubble-value]');
const budgetLabel = document.querySelector('[data-budget]');
const resultsLabel = document.querySelector('[data-results]');
const tiles = [...document.querySelectorAll('[data-price]')].map((el) => ({ el, price: Number(el.dataset.price) }));

// Deterministic catalogue of prices so the result count is stable between loads.
const prices = [];
let seed = 11;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let index = 0; index < CATALOG; index++) prices.push(40 + Math.floor(random() * 921));

gsap.set(bubble, { transformOrigin: '50% 100%' });
const bubbleXTo = gsap.quickTo(bubble, 'x', { duration: FOLLOW_DURATION, ease: 'power3.out' });
const bubbleRotTo = gsap.quickTo(bubble, 'rotation', { duration: TILT_DURATION, ease: 'power2.out' });

let trackWidth = 1;
let budget = START_VALUE;
let dragging = false;
let velocity = 0;
let lastX = 0;
let lastTime = 0;

function apply(value, instant = false) {
  budget = Math.round(gsap.utils.clamp(0, MAX_VALUE, value));
  const fraction = budget / MAX_VALUE;
  const x = fraction * (trackWidth - THUMB);
  gsap.set(thumb, { x });
  gsap.set(fill, { scaleX: fraction });
  bubbleValue.textContent = `$${budget}`;
  budgetLabel.textContent = `$${budget}`;
  resultsLabel.textContent = String(prices.filter((price) => price <= budget).length);
  const targetX = x + THUMB / 2 - bubble.offsetWidth / 2;
  if (instant) gsap.set(bubble, { x: targetX });
  else bubbleXTo(targetX);
  tiles.forEach((tile) => {
    const dim = tile.price > budget;
    tile.el.classList.toggle('dim', dim);
    gsap.to(tile.el, { opacity: dim ? 0.25 : 1, duration: 0.5, ease: 'power2.out', overwrite: 'auto' });
  });
}

function layout() {
  trackWidth = track.clientWidth;
  apply(budget, true);
}

function valueFromEvent(event) {
  const rect = track.getBoundingClientRect();
  const px = gsap.utils.clamp(0, trackWidth - THUMB, event.clientX - rect.left - THUMB / 2);
  apply((px / Math.max(1, trackWidth - THUMB)) * MAX_VALUE);
}

track.addEventListener('pointerdown', (event) => {
  dragging = true;
  track.setPointerCapture(event.pointerId);
  velocity = 0;
  lastX = event.clientX;
  lastTime = performance.now();
  gsap.to(thumb, { scale: 1.14, duration: 0.25, ease: 'power2.out', overwrite: 'auto' });
  gsap.to(bubble, { scale: 1.06, duration: 0.25, ease: 'power2.out', overwrite: 'auto' });
  valueFromEvent(event);
});

track.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  const now = performance.now();
  const dt = Math.max(1, now - lastTime);
  velocity = velocity * 0.6 + ((event.clientX - lastX) / dt) * 0.4;
  lastX = event.clientX;
  lastTime = now;
  valueFromEvent(event);
});

const release = () => {
  if (!dragging) return;
  dragging = false;
  gsap.to(thumb, { scale: 1, duration: 0.35, ease: 'power2.out', overwrite: 'auto' });
  gsap.to(bubble, { scale: 1, duration: 0.35, ease: 'power2.out', overwrite: 'auto' });
};
track.addEventListener('pointerup', release);
track.addEventListener('pointercancel', release);

function frame() {
  velocity *= 0.86;
  bubbleRotTo(gsap.utils.clamp(-TILT_MAX, TILT_MAX, velocity * TILT_FACTOR));
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(track);
layout();
frame();
