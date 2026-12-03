/**
 * Precision dual-thumb range slider with live active track fill, spring-scaled floating
 * numeric value pills, synchronized price histogram highlighting, and preset animations.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MIN_BOUND = 0; // lowest selectable dollar value
const MAX_BOUND = 1000; // highest selectable dollar value
const STEP = 10; // quantization step in dollars
const MIN_GAP = 80; // minimum separation enforced between left and right thumbs
const INITIAL_RANGE = [180, 780]; // starting [min, max] filter values
const BUCKET_COUNTS = [1, 2, 1, 3, 2, 4, 3, 5, 4, 3, 6, 4, 3, 5, 4, 3, 2, 4, 2, 3, 2, 1, 2, 1];
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const fill = document.querySelector('[data-fill]');
const thumbMin = document.querySelector('[data-thumb-min]');
const thumbMax = document.querySelector('[data-thumb-max]');
const pillMin = document.querySelector('[data-pill-min]');
const pillMax = document.querySelector('[data-pill-max]');
const outMin = document.querySelector('[data-out-min]');
const outMax = document.querySelector('[data-out-max]');
const matchesEl = document.querySelector('[data-matches]');
const histEl = document.querySelector('[data-histogram]');
const presetBtns = [...document.querySelectorAll('[data-preset]')];

const maxCount = Math.max(...BUCKET_COUNTS);
const totalItems = BUCKET_COUNTS.reduce((a, b) => a + b, 0);

const bars = BUCKET_COUNTS.map((count) => {
  const bar = document.createElement('div');
  bar.className = 'hist-bar';
  bar.style.height = `${Math.round((count / maxCount) * 100)}%`;
  histEl.appendChild(bar);
  return { el: bar, count };
});

const state = { min: INITIAL_RANGE[0], max: INITIAL_RANGE[1] };
let activeDrag = null;
let presetTween = null;

function formatPrice(val) {
  return `$${Math.round(val).toLocaleString('en-US')}`;
}

function quantize(val) {
  return Math.round(val / STEP) * STEP;
}

function render() {
  const span = MAX_BOUND - MIN_BOUND;
  const minPct = ((state.min - MIN_BOUND) / span) * 100;
  const maxPct = ((state.max - MIN_BOUND) / span) * 100;

  thumbMin.style.left = `${minPct}%`;
  thumbMax.style.left = `${maxPct}%`;
  fill.style.left = `${minPct}%`;
  fill.style.width = `${Math.max(0, maxPct - minPct)}%`;

  const minLabel = formatPrice(state.min);
  const maxLabel = formatPrice(state.max);
  pillMin.textContent = minLabel;
  pillMax.textContent = maxLabel;
  outMin.textContent = minLabel;
  outMax.textContent = maxLabel;

  thumbMin.setAttribute('aria-valuenow', String(Math.round(state.min)));
  thumbMax.setAttribute('aria-valuenow', String(Math.round(state.max)));

  let inRange = 0;
  bars.forEach((b, idx) => {
    const bucketCenter = MIN_BOUND + ((idx + 0.5) / bars.length) * span;
    const inside = bucketCenter >= state.min && bucketCenter <= state.max;
    b.el.classList.toggle('is-in', inside);
    if (inside) inRange += b.count;
  });
  matchesEl.textContent = `${inRange} of ${totalItems} items`;
}

function valueFromClientX(clientX) {
  const rect = track.getBoundingClientRect();
  const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  return quantize(MIN_BOUND + ratio * (MAX_BOUND - MIN_BOUND));
}

function startDrag(which, event) {
  event.preventDefault();
  if (presetTween) presetTween.kill();
  activeDrag = which;
  const thumb = which === 'min' ? thumbMin : thumbMax;
  const pill = which === 'min' ? pillMin : pillMax;
  thumb.classList.add('is-dragging');
  gsap.to(thumb, { scale: 1.15, duration: 0.2, ease: 'back.out(2)' });
  gsap.to(pill, { y: -6, scale: 1.12, duration: 0.22, ease: 'back.out(2)' });
}

function onPointerMove(event) {
  if (!activeDrag) return;
  const raw = valueFromClientX(event.clientX);
  if (activeDrag === 'min') {
    state.min = Math.max(MIN_BOUND, Math.min(state.max - MIN_GAP, raw));
  } else {
    state.max = Math.min(MAX_BOUND, Math.max(state.min + MIN_GAP, raw));
  }
  render();
}

function endDrag() {
  if (!activeDrag) return;
  const thumb = activeDrag === 'min' ? thumbMin : thumbMax;
  const pill = activeDrag === 'min' ? pillMin : pillMax;
  thumb.classList.remove('is-dragging');
  gsap.to(thumb, { scale: 1, duration: 0.25, ease: 'power2.out' });
  gsap.to(pill, { y: 0, scale: 1, duration: 0.25, ease: 'power2.out' });
  activeDrag = null;
}

thumbMin.addEventListener('pointerdown', (e) => startDrag('min', e));
thumbMax.addEventListener('pointerdown', (e) => startDrag('max', e));
window.addEventListener('pointermove', onPointerMove);
window.addEventListener('pointerup', endDrag);
window.addEventListener('pointercancel', endDrag);

[thumbMin, thumbMax].forEach((thumb, idx) => {
  thumb.addEventListener('keydown', (e) => {
    const delta = e.key === 'ArrowRight' ? STEP : e.key === 'ArrowLeft' ? -STEP : 0;
    if (!delta) return;
    e.preventDefault();
    if (idx === 0) state.min = Math.max(MIN_BOUND, Math.min(state.max - MIN_GAP, state.min + delta));
    else state.max = Math.min(MAX_BOUND, Math.max(state.min + MIN_GAP, state.max + delta));
    render();
  });
});

presetBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const [targetMin, targetMax] = btn.dataset.preset.split(',').map(Number);
    if (presetTween) presetTween.kill();
    presetTween = gsap.to(state, {
      min: targetMin,
      max: targetMax,
      duration: 0.65,
      ease: 'power3.out',
      onUpdate: render,
    });
  });
});

render();
