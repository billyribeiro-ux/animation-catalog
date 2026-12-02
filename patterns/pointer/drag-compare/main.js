/**
 * Drag compare: a before/after image comparison whose divider follows pointer dragging and
 * smoothly tracks the pointer while hovered, with a subtle sweep when resting.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const INITIAL_SPLIT = 0.28; // starting split fraction (0..1)
const SMOOTHING = 0.14; // lerp factor per frame toward target split
const HOVER_SWEEP = 0.24; // amplitude of gentle sweep while hovered without dragging
const SWEEP_SPEED = 2.1; // radians per second for the hover sweep
// ---------------------------------------------------------------------------------------------

const compare = document.querySelector('[data-compare]');
const after = document.querySelector('[data-after]');
const divider = document.querySelector('[data-divider]');
const pctEl = document.querySelector('[data-pct]');

let current = INITIAL_SPLIT;
let target = INITIAL_SPLIT;
let baseHover = 0.5;
let dragging = false;
let hovered = false;
let hoverStart = 0;

function applySplit(fraction) {
  const clamped = Math.max(0.04, Math.min(0.96, fraction));
  const pct = clamped * 100;
  after.style.clipPath = `inset(0 0 0 ${pct.toFixed(2)}%)`;
  divider.style.left = `${pct.toFixed(2)}%`;
  pctEl.textContent = `${Math.round(pct)}%`;
}

function fractionFromEvent(event) {
  const rect = compare.getBoundingClientRect();
  return Math.max(0.04, Math.min(0.96, (event.clientX - rect.left) / rect.width));
}

compare.addEventListener('pointerdown', (event) => {
  dragging = true;
  compare.setPointerCapture(event.pointerId);
  target = fractionFromEvent(event);
});

compare.addEventListener('pointermove', (event) => {
  const frac = fractionFromEvent(event);
  if (dragging) {
    target = frac;
  } else if (hovered) {
    baseHover = frac;
  }
});

compare.addEventListener('pointerup', () => {
  dragging = false;
});

compare.addEventListener('pointerenter', (event) => {
  hovered = true;
  hoverStart = performance.now() / 1000;
  baseHover = fractionFromEvent(event);
});

compare.addEventListener('pointerleave', () => {
  hovered = false;
  dragging = false;
});

applySplit(current);

gsap.ticker.add(() => {
  if (hovered && !dragging) {
    const elapsed = performance.now() / 1000 - hoverStart;
    target = baseHover + Math.sin(elapsed * SWEEP_SPEED + 0.6) * HOVER_SWEEP;
  }
  current += (target - current) * SMOOTHING;
  applySplit(current);
});
