/**
 * Dual-thumb range slider with live histogram highlighting, minimum span clamping,
 * floating thumb tooltips, and smooth track-click interpolation.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MIN_PRICE = 80; // lower bound of the slider scale
const MAX_PRICE = 800; // upper bound of the slider scale
const MIN_GAP = 80; // minimum distance kept between low and high thumbs
const STEP = 10; // price increment in dollars
const INITIAL_MIN = 180; // starting low thumb value
const INITIAL_MAX = 680; // starting high thumb value
const TRACK_CLICK_DURATION = 0.35; // seconds to glide a thumb when clicking the track
const HISTOGRAM_COUNTS = [2, 3, 5, 6, 9, 11, 14, 12, 16, 15, 13, 10, 12, 9, 8, 7, 6, 5, 4, 5, 3, 3, 2, 2];
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const fill = document.querySelector('[data-fill]');
const histogramEl = document.querySelector('[data-histogram]');
const thumbMin = document.querySelector('[data-thumb="min"]');
const thumbMax = document.querySelector('[data-thumb="max"]');
const bubbleMin = document.querySelector('[data-bubble="min"]');
const bubbleMax = document.querySelector('[data-bubble="max"]');
const minValueEl = document.querySelector('[data-min-value]');
const maxValueEl = document.querySelector('[data-max-value]');
const matchCountEl = document.querySelector('[data-match-count]');
const avgPriceEl = document.querySelector('[data-avg-price]');

const state = { low: INITIAL_MIN, high: INITIAL_MAX };
const maxBar = Math.max(...HISTOGRAM_COUNTS);

const bars = HISTOGRAM_COUNTS.map((count, index) => {
  const bar = document.createElement('div');
  bar.className = 'bar';
  bar.style.height = `${Math.round((count / maxBar) * 100)}%`;
  const ratio = (index + 0.5) / HISTOGRAM_COUNTS.length;
  bar.dataset.price = String(MIN_PRICE + ratio * (MAX_PRICE - MIN_PRICE));
  bar.dataset.count = String(count);
  histogramEl.appendChild(bar);
  return bar;
});

const toRatio = (price) => (price - MIN_PRICE) / (MAX_PRICE - MIN_PRICE);
const snapPrice = (price) => Math.round(price / STEP) * STEP;

function render() {
  const lowPct = toRatio(state.low) * 100;
  const highPct = toRatio(state.high) * 100;

  thumbMin.style.left = `${lowPct}%`;
  thumbMax.style.left = `${highPct}%`;
  fill.style.left = `${lowPct}%`;
  fill.style.width = `${highPct - lowPct}%`;

  const lowText = `$${Math.round(state.low)}`;
  const highText = `$${Math.round(state.high)}`;
  bubbleMin.textContent = lowText;
  bubbleMax.textContent = highText;
  minValueEl.textContent = lowText;
  maxValueEl.textContent = highText;

  let totalMatches = 0;
  let weightedSum = 0;
  bars.forEach((bar) => {
    const price = Number(bar.dataset.price);
    const count = Number(bar.dataset.count);
    const inside = price >= state.low && price <= state.high;
    bar.classList.toggle('in-range', inside);
    if (inside) {
      totalMatches += count;
      weightedSum += price * count;
    }
  });

  matchCountEl.textContent = String(totalMatches);
  const avg = totalMatches > 0 ? Math.round(weightedSum / totalMatches) : Math.round((state.low + state.high) / 2);
  avgPriceEl.textContent = `$${avg} / night`;
}

let activeThumb = null;

function priceFromClientX(clientX) {
  const rect = track.getBoundingClientRect();
  const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
  return snapPrice(MIN_PRICE + ratio * (MAX_PRICE - MIN_PRICE));
}

function startDrag(which, event) {
  event.preventDefault();
  gsap.killTweensOf(state);
  activeThumb = which;
  const el = which === 'min' ? thumbMin : thumbMax;
  el.classList.add('is-dragging');
  gsap.to(el, { scale: 1.16, duration: 0.18, ease: 'power2.out' });
}

function onPointerMove(event) {
  if (!activeThumb) return;
  const next = priceFromClientX(event.clientX);
  if (activeThumb === 'min') {
    state.low = Math.min(next, state.high - MIN_GAP);
  } else {
    state.high = Math.max(next, state.low + MIN_GAP);
  }
  render();
}

function endDrag() {
  if (!activeThumb) return;
  const el = activeThumb === 'min' ? thumbMin : thumbMax;
  el.classList.remove('is-dragging');
  gsap.to(el, { scale: 1, duration: 0.28, ease: 'back.out(2)' });
  activeThumb = null;
}

thumbMin.addEventListener('pointerdown', (e) => startDrag('min', e));
thumbMax.addEventListener('pointerdown', (e) => startDrag('max', e));
window.addEventListener('pointermove', onPointerMove);
window.addEventListener('pointerup', endDrag);
window.addEventListener('pointercancel', endDrag);

track.addEventListener('pointerdown', (event) => {
  if (event.target.closest('[data-thumb]')) return;
  const clicked = priceFromClientX(event.clientX);
  const moveLow = Math.abs(clicked - state.low) <= Math.abs(clicked - state.high);
  const target = moveLow
    ? { low: Math.min(clicked, state.high - MIN_GAP) }
    : { high: Math.max(clicked, state.low + MIN_GAP) };
  gsap.to(state, { ...target, duration: TRACK_CLICK_DURATION, ease: 'power3.out', onUpdate: render });
});

render();
