/**
 * Velocity-fling carousel with inertia projection and nearest-slide snap.
 *
 * Dragging tracks pointer velocity across a short rolling window, leans the cards into the
 * motion, and previews which slide the throw will land on. Releasing projects the fling
 * forward by INERTIA_TIME, clamps to the carousel bounds, and glides smoothly onto the
 * nearest slide.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const INERTIA_TIME = 0.28; // seconds of velocity projected forward on release
const EDGE_RESISTANCE = 0.28; // rubber-band damping when pulling past the first or last slide
const LEAN_FACTOR = 0.0028; // degrees of card skew per px/s of drag velocity
const MAX_LEAN = 4.5; // maximum card skew angle in degrees while dragging
const SNAP_EASE = 'expo.out'; // deceleration curve for the post-fling snap glide
const MIN_SNAP_DURATION = 0.52; // shortest snap duration in seconds
const MAX_SNAP_DURATION = 1.15; // longest snap duration for a hard fling
// ---------------------------------------------------------------------------------------------

const viewport = document.querySelector('[data-viewport]');
const track = document.querySelector('[data-track]');
const slides = [...document.querySelectorAll('[data-slide]')];
const dotsWrap = document.querySelector('[data-dots]');
const railFill = document.querySelector('[data-rail]');
const velEl = document.querySelector('[data-vel]');
const snapEl = document.querySelector('[data-snap]');

const dots = slides.map((_, index) => {
  const btn = document.createElement('button');
  btn.className = `dot-btn${index === 0 ? ' is-active' : ''}`;
  btn.type = 'button';
  btn.setAttribute('aria-label', `Go to slide ${index + 1}`);
  btn.addEventListener('click', () => snapTo(index, 0.72));
  dotsWrap.appendChild(btn);
  return btn;
});

let step = 628;
let minX = 0;
let activeIndex = 0;
let dragging = false;
let startPointerX = 0;
let startTrackX = 0;
let velocity = 0;
let samples = [];
const state = { x: 0, skew: 0 };

function measure() {
  const gap = parseFloat(getComputedStyle(track).gap) || 28;
  step = slides[0].getBoundingClientRect().width + gap;
  minX = -step * (slides.length - 1);
  if (!dragging) {
    state.x = -activeIndex * step;
    render();
  }
}

function updateTargets(index) {
  slides.forEach((slide, i) => slide.classList.toggle('is-target', i === index));
  dots.forEach((dot, i) => dot.classList.toggle('is-active', i === index));
  const num = String(index + 1).padStart(2, '0');
  const total = String(slides.length).padStart(2, '0');
  snapEl.textContent = dragging ? `Fling → ${num} / ${total}` : `Slide ${num} / ${total}`;
}

function render() {
  gsap.set(track, { x: state.x });
  gsap.set(slides, { skewX: state.skew });
  const progress = minX < 0 ? Math.max(0, Math.min(1, state.x / minX)) : 0;
  gsap.set(railFill, { scaleX: progress });
}

function projectedIndex(x, vx) {
  const projected = x + vx * INERTIA_TIME;
  return Math.max(0, Math.min(slides.length - 1, Math.round(-projected / step)));
}

function snapTo(index, duration) {
  activeIndex = Math.max(0, Math.min(slides.length - 1, index));
  const targetX = -activeIndex * step;
  updateTargets(activeIndex);
  gsap.killTweensOf(state);
  gsap.to(state, {
    x: targetX,
    skew: 0,
    duration,
    ease: SNAP_EASE,
    onUpdate: render,
    onComplete: () => {
      velEl.textContent = 'Vel 0 px/s';
    },
  });
}

viewport.addEventListener('pointerdown', (event) => {
  if (event.button > 0) return;
  dragging = true;
  viewport.classList.add('is-dragging');
  snapEl.classList.add('is-dragging');
  gsap.killTweensOf(state);
  startPointerX = event.clientX;
  startTrackX = state.x;
  velocity = 0;
  samples = [{ x: event.clientX, t: performance.now() }];
  viewport.setPointerCapture(event.pointerId);
});

viewport.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  const now = performance.now();
  const dx = event.clientX - startPointerX;
  let nextX = startTrackX + dx;
  if (nextX > 0) nextX *= EDGE_RESISTANCE;
  else if (nextX < minX) nextX = minX + (nextX - minX) * EDGE_RESISTANCE;

  samples.push({ x: event.clientX, t: now });
  while (samples.length > 2 && now - samples[0].t > 120) samples.shift();
  const span = Math.max(16, now - samples[0].t);
  velocity = ((event.clientX - samples[0].x) / span) * 1000;

  state.x = nextX;
  state.skew = Math.max(-MAX_LEAN, Math.min(MAX_LEAN, -velocity * LEAN_FACTOR));
  render();

  velEl.textContent = `Vel ${Math.round(velocity)} px/s`;
  updateTargets(projectedIndex(state.x, velocity));
});

function release() {
  if (!dragging) return;
  dragging = false;
  viewport.classList.remove('is-dragging');
  snapEl.classList.remove('is-dragging');
  const next = projectedIndex(state.x, velocity);
  const dist = Math.abs(-next * step - state.x);
  const speed = Math.abs(velocity);
  const dur = Math.max(MIN_SNAP_DURATION, Math.min(MAX_SNAP_DURATION, 0.45 + dist / 1400 + speed / 4200));
  snapTo(next, dur);
}

viewport.addEventListener('pointerup', release);
viewport.addEventListener('pointercancel', release);
window.addEventListener('resize', measure);

measure();
updateTargets(0);
