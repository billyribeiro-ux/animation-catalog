/**
 * Histogram magnet-snap range filter. A dual-thumb rail sits over a price histogram; the
 * thumbs do not travel smoothly — they quantise to the histogram's notch lines (the bucket
 * boundaries), flashing the bucket they land on. Every snap refilters the lots grid live:
 * tiles outside the window stagger away, tiles back inside stagger home.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BUCKETS = 28; // histogram buckets; each boundary is a snap notch
const VAL_MAX = 2400; // dollars at the right end of the rail
const MIN_GAP = 2; // notches the two thumbs must keep between them
const FADE_OUT = 0.3; // seconds a lot takes to leave the grid
const FADE_IN = 0.42; // seconds a lot takes to come back
const REFILL_STAGGER = 0.02; // seconds between lots in a refill wave
// ---------------------------------------------------------------------------------------------

const BARS_HEIGHTS = [8, 14, 22, 30, 38, 46, 52, 58, 62, 66, 64, 60, 56, 52, 48, 44, 40, 36, 32, 28, 24, 20, 16, 13, 10, 8, 6, 4];
const LOTS = [
  ['Brass ship lamp', 140, 40], ['Oak footstool', 260, 28], ['Pine writing box', 320, 36],
  ['Copper kettle', 385, 16], ['Elm bread board', 450, 30], ['Rattan basket set', 520, 48],
  ['Ash spindle chair', 590, 24], ['Iron door stop', 640, 8], ['Walnut mantel clock', 720, 33],
  ['Linen bedspread', 780, 55], ['Oak bar stool', 850, 26], ['Pewter tankard', 920, 10],
  ['Marble mortar', 990, 0], ['Cane magazine rack', 1080, 44], ['Zinc trough planter', 1150, 20],
  ['Beech dough bowl', 1240, 38], ['Slate cheese board', 1320, 210], ['Cherry serving tray', 1400, 18],
  ['Antique hall mirror', 1500, 220], ['Rosewood humidor', 1580, 350], ['Gilt picture frame', 1690, 45],
  ['Bronze figural lamp', 1850, 35], ['Silver claret jug', 2050, 200], ['Georgian tea caddy', 2400, 52],
];

const STEP_VALUE = VAL_MAX / BUCKETS;
const barsWrap = document.querySelector('[data-bars]');
const track = document.querySelector('[data-track]');
const grid = document.querySelector('[data-grid]');
const readout = document.querySelector('[data-readout]');
const note = document.querySelector('[data-note]');
const shown = document.querySelector('[data-shown]');
const tipMin = document.querySelector('[data-tip-min]');
const tipMax = document.querySelector('[data-tip-max]');

const fmt = (value) => `$${Math.round(value).toLocaleString('en-US')}`;

// Build the histogram, its notch ticks and the lots grid.
const bars = BARS_HEIGHTS.map((height) => {
  const bar = document.createElement('div');
  bar.className = 'bar';
  bar.style.height = `${height}%`;
  barsWrap.appendChild(bar);
  return bar;
});
const ticks = [];
for (let i = 0; i <= BUCKETS; i++) {
  const tick = document.createElement('div');
  tick.className = 'tick';
  tick.style.left = `${(i / BUCKETS) * 100}%`;
  track.appendChild(tick);
  ticks.push(tick);
}
LOTS.forEach(([name, price, hue]) => {
  const tile = document.createElement('div');
  tile.className = 'tile';
  tile.dataset.price = String(price);
  tile.innerHTML = `<div class="swatch" style="background: linear-gradient(140deg, hsl(${hue} 38% 26%), hsl(${hue + 42} 44% 52%))"></div><div class="tile-meta"><span>${name}</span><b>${fmt(price)}</b></div>`;
  grid.appendChild(tile);
});
const tiles = gsap.utils.toArray('.tile', grid);

let stepPx = track.clientWidth / BUCKETS;
let minIndex = 2;
let maxIndex = BUCKETS;
const handleMin = document.querySelector('[data-min]');
const handleMax = document.querySelector('[data-max]');

const inRangeBar = (i, minVal, maxVal) => i * STEP_VALUE >= minVal - 1 && (i + 1) * STEP_VALUE <= maxVal + 1;

function refilter(minVal, maxVal) {
  const leaving = [];
  const coming = [];
  let visible = 0;
  tiles.forEach((tile) => {
    const price = Number(tile.dataset.price);
    const shouldShow = price >= minVal - 1 && price <= maxVal + 1;
    if (shouldShow) visible += 1;
    const isShown = tile.style.display !== 'none' && Number(tile.dataset.shown) === 1;
    if (shouldShow && !isShown) coming.push(tile);
    if (!shouldShow && isShown) leaving.push(tile);
    tile.dataset.shown = shouldShow ? '1' : '0';
  });
  if (leaving.length) {
    gsap.to(leaving, {
      autoAlpha: 0,
      scale: 0.92,
      duration: FADE_OUT,
      stagger: REFILL_STAGGER,
      ease: 'power2.in',
      overwrite: 'auto',
      onComplete: () => leaving.forEach((tile) => {
        tile.style.display = 'none';
      }),
    });
  }
  if (coming.length) {
    coming.forEach((tile) => {
      tile.style.display = '';
    });
    gsap.fromTo(coming, { autoAlpha: 0, scale: 0.92, y: 12 }, {
      autoAlpha: 1,
      scale: 1,
      y: 0,
      duration: FADE_IN,
      stagger: REFILL_STAGGER,
      ease: 'power2.out',
      overwrite: 'auto',
    });
  }
  shown.textContent = `${visible} shown`;
}

function applyRange() {
  const minVal = minIndex * STEP_VALUE;
  const maxVal = maxIndex * STEP_VALUE;
  gsap.set(handleMin, { x: minIndex * stepPx });
  gsap.set(handleMax, { x: maxIndex * stepPx });
  tipMin.textContent = fmt(minVal);
  tipMax.textContent = fmt(maxVal);
  readout.textContent = `${fmt(minVal)} — ${fmt(maxVal)}`;
  note.textContent = `Snap: ${fmt(maxVal)}`;
  bars.forEach((bar, i) => {
    gsap.to(bar, {
      backgroundColor: inRangeBar(i, minVal, maxVal) ? 'rgba(255, 176, 32, 0.78)' : 'rgba(255, 255, 255, 0.1)',
      duration: 0.3,
      overwrite: 'auto',
    });
  });
  refilter(minVal, maxVal);
}

function snap(handle, index, tip) {
  gsap.set(handle, { x: index * stepPx });
  gsap.fromTo(tip, { scale: 1.18 }, { scale: 1, duration: 0.3, ease: 'power2.out' });
  const flashIndex = Math.max(0, Math.min(BUCKETS - 1, handle === handleMax ? index - 1 : index));
  gsap.fromTo(bars[flashIndex], { filter: 'brightness(2.1)' }, { filter: 'brightness(1)', duration: 0.45, ease: 'power2.out', overwrite: 'auto' });
  applyRange();
}

function makeDraggable(handle, tip, isMax) {
  let dragging = false;
  let rect = null;
  const press = (event) => {
    dragging = true;
    rect = track.getBoundingClientRect();
    if (event.cancelable) event.preventDefault();
  };
  const move = (event) => {
    if (!dragging || !rect) return;
    const x = gsap.utils.clamp(0, rect.width, event.clientX - rect.left);
    const index = Math.round((x / rect.width) * BUCKETS);
    const lo = isMax ? minIndex + MIN_GAP : 0;
    const hi = isMax ? BUCKETS : maxIndex - MIN_GAP;
    const next = gsap.utils.clamp(lo, hi, index);
    const currentIndex = isMax ? maxIndex : minIndex;
    if (next !== currentIndex) {
      if (isMax) maxIndex = next;
      else minIndex = next;
      snap(handle, next, tip);
    }
  };
  const stop = () => {
    dragging = false;
  };
  // Accept both pointer and mouse streams, and listen on the window: automation input is not
  // guaranteed to be retargeted to the handle once the pointer leaves it.
  handle.addEventListener('pointerdown', press);
  handle.addEventListener('mousedown', press);
  window.addEventListener('pointermove', move);
  window.addEventListener('mousemove', move);
  window.addEventListener('pointerup', stop);
  window.addEventListener('pointercancel', stop);
  window.addEventListener('mouseup', stop);
}

makeDraggable(handleMax, tipMax, true);
makeDraggable(handleMin, tipMin, false);

window.addEventListener('resize', () => {
  stepPx = track.clientWidth / BUCKETS;
  gsap.set(handleMin, { x: minIndex * stepPx });
  gsap.set(handleMax, { x: maxIndex * stepPx });
});

tiles.forEach((tile) => {
  tile.dataset.shown = '1';
});
applyRange();
