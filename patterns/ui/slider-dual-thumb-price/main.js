/**
 * Dual-thumb price range filter.
 *
 * Two handles share one track; the span between them is an illuminated gradient that follows
 * the handles, the histogram bins it covers light up, and products priced outside the window
 * fade out of the catalogue while the dollar readout and the result count keep score. Pointer
 * events on either handle — or a click anywhere on the rail — drive the same render pass.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PRICE_FLOOR = 0; // dollars at the left end of the track
const PRICE_CEIL = 1000; // dollars at the right end of the track
const START_MIN = 120; // where the minimum handle starts
const START_MAX = 400; // where the maximum handle starts
const MIN_SPAN = 40; // smallest window the two handles allow
const BINS = [1, 2, 3, 5, 8, 12, 9, 6, 4, 2, 1, 2, 4, 6, 9, 13, 10, 7, 5, 3, 2, 1, 1, 2, 3, 2];
// ---------------------------------------------------------------------------------------------

const CATALOGUE = [
  { name: 'Paper moon', price: 129, img: 3 },
  { name: 'Halo pendant', price: 149, img: 1 },
  { name: 'Brass arc', price: 219, img: 2 },
  { name: 'Torus table', price: 349, img: 4 },
  { name: 'Column floor', price: 420, img: 5 },
  { name: 'Meridian sconce', price: 560, img: 6 },
  { name: 'Orbit chandelier', price: 680, img: 7 },
  { name: 'Fog globe', price: 730, img: 8 },
  { name: 'Monolith floor', price: 940, img: 2 },
];

const slider = document.querySelector('[data-slider]');
const histogram = document.querySelector('[data-histogram]');
const thumbMin = document.querySelector('[data-thumb="min"]');
const thumbMax = document.querySelector('[data-thumb="max"]');
const spanFill = document.querySelector('[data-span]');
const readout = document.querySelector('[data-range]');
const countEl = document.querySelector('[data-count]');
const grid = document.querySelector('[data-grid]');

grid.innerHTML = CATALOGUE.map(
  (item) => `
  <article class="product" data-price="${item.price}">
    <img src="/assets/abstract-0${item.img}.jpg" alt="${item.name}" />
    <div class="row"><span class="name">${item.name}</span><span class="price">$${item.price}</span></div>
  </article>`
).join('');

const cards = [...grid.children].map((el) => ({ el, price: Number(el.dataset.price), out: false }));
const state = { min: START_MIN, max: START_MAX };
let trackW = 1;
let shown = null;

const maxBin = Math.max(...BINS);
BINS.forEach((count) => {
  const bar = document.createElement('div');
  bar.className = 'bar';
  bar.style.height = `${Math.round((count / maxBin) * 100)}%`;
  histogram.appendChild(bar);
});
const bars = [...histogram.children];

const dollars = (value) => '$' + Math.round(value);

function render() {
  const fMin = (state.min - PRICE_FLOOR) / (PRICE_CEIL - PRICE_FLOOR);
  const fMax = (state.max - PRICE_FLOOR) / (PRICE_CEIL - PRICE_FLOOR);
  gsap.set(thumbMin, { x: fMin * trackW });
  gsap.set(thumbMax, { x: fMax * trackW });
  gsap.set(spanFill, { x: fMin * trackW, width: Math.max(2, (fMax - fMin) * trackW) });
  readout.textContent = `${dollars(state.min)} — ${dollars(state.max)}`;

  let visible = 0;
  cards.forEach((card) => {
    const out = card.price < state.min || card.price > state.max;
    if (card.out && !out) {
      gsap.fromTo(
        card.el,
        { scale: 0.96, y: 10 },
        { scale: 1, y: 0, duration: 0.55, ease: 'back.out(1.7)', clearProps: 'transform' }
      );
    }
    card.out = out;
    card.el.classList.toggle('is-out', out);
    if (!out) visible++;
  });
  if (shown !== null && visible !== shown) {
    countEl.textContent = String(visible);
    gsap.fromTo(
      countEl,
      { yPercent: -80, autoAlpha: 0 },
      { yPercent: 0, autoAlpha: 1, duration: 0.35, ease: 'power2.out', overwrite: 'auto' }
    );
  } else if (shown === null) {
    countEl.textContent = String(visible);
  }
  shown = visible;

  bars.forEach((bar, i) => {
    const center = PRICE_FLOOR + ((i + 0.5) / bars.length) * (PRICE_CEIL - PRICE_FLOOR);
    bar.classList.toggle('lit', center >= state.min && center <= state.max);
  });
}

let active = null;

const fracFromPointer = (event) => {
  const rect = slider.getBoundingClientRect();
  return gsap.utils.clamp(0, 1, (event.clientX - rect.left) / Math.max(1, rect.width));
};

function onMove(event) {
  if (!active) return;
  const value = PRICE_FLOOR + fracFromPointer(event) * (PRICE_CEIL - PRICE_FLOOR);
  if (active === 'max') state.max = Math.max(value, state.min + MIN_SPAN);
  else state.min = Math.min(value, state.max - MIN_SPAN);
  render();
}

function endDrag() {
  if (!active) return;
  (active === 'max' ? thumbMax : thumbMin).classList.remove('is-live');
  active = null;
  window.removeEventListener('pointermove', onMove);
  window.removeEventListener('pointerup', endDrag);
}

function beginDrag(which) {
  active = which;
  (which === 'max' ? thumbMax : thumbMin).classList.add('is-live');
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', endDrag);
}

thumbMin.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  beginDrag('min');
});
thumbMax.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  beginDrag('max');
});
slider.addEventListener('pointerdown', (event) => {
  if (event.target.closest('.thumb')) return;
  event.preventDefault();
  const value = PRICE_FLOOR + fracFromPointer(event) * (PRICE_CEIL - PRICE_FLOOR);
  beginDrag(Math.abs(value - state.min) <= Math.abs(value - state.max) ? 'min' : 'max');
  onMove(event);
});

function layout() {
  trackW = Math.max(1, slider.clientWidth);
  render();
}
window.addEventListener('resize', layout);
layout();
