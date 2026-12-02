/**
 * Reveal Random Blocks: a grid of opaque shutter tiles covers the photograph and clears in a
 * deterministic shuffled order as scroll advances, turning the reveal into a crisp geometric
 * mosaic dissolve.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.75; // seconds the block dissolve lags behind scroll
const COLS = 10; // horizontal block count
const ROWS = 6; // vertical block count
const SEED = 19; // deterministic shuffle seed for the clearing sequence
const INITIAL_CLEARED = 6; // blocks already cleared at scroll 0 to preview the image underneath
const TILE_WINDOW = 0.14; // normalized scroll window each tile takes to clear
const TRACK_VH = 320; // scroll runway height in viewport heights
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const grid = document.querySelector('[data-grid]');
const countEl = document.querySelector('[data-count]');
const pctEl = document.querySelector('[data-pct]');
const fillEl = document.querySelector('[data-fill]');
const matrixEl = document.querySelector('[data-matrix]');
const seedEl = document.querySelector('[data-seed]');

const total = COLS * ROWS;
track.style.height = `${TRACK_VH}vh`;
grid.style.gridTemplateColumns = `repeat(${COLS}, 1fr)`;
grid.style.gridTemplateRows = `repeat(${ROWS}, 1fr)`;
matrixEl.textContent = `${COLS} × ${ROWS}`;
seedEl.textContent = String(SEED).padStart(3, '0');

// Build the shutter tile grid.
const tiles = [];
for (let i = 0; i < total; i++) {
  const tile = document.createElement('div');
  tile.className = i % 9 === 2 ? 'tile tile-accent' : 'tile';
  if (i % 5 === 0) {
    tile.innerHTML = `<span class="tile-code">${String(i + 1).padStart(2, '0')}</span>`;
  }
  grid.appendChild(tile);
  tiles.push(tile);
}

// Deterministic Fisher-Yates shuffle so the random block order stays balanced and repeatable.
let state = SEED;
const nextRandom = () => {
  state = (state * 16807) % 2147483647;
  return (state - 1) / 2147483646;
};

const order = tiles.map((_, index) => index);
for (let i = order.length - 1; i > 0; i--) {
  const j = Math.floor(nextRandom() * (i + 1));
  [order[i], order[j]] = [order[j], order[i]];
}

const preCleared = order.slice(0, INITIAL_CLEARED).map((i) => tiles[i]);
const animatedTiles = order.slice(INITIAL_CLEARED).map((i) => tiles[i]);

// Apply scroll-0 states before creating the timeline so the initial frame renders cleanly.
gsap.set(tiles, { opacity: 1, scale: 1.02 });
gsap.set(preCleared, { opacity: 0, scale: 0.65 });

function updateReadout(progress) {
  const cleared = Math.min(total, INITIAL_CLEARED + Math.round(progress * (total - INITIAL_CLEARED)));
  const pct = Math.round((cleared / total) * 100);
  countEl.textContent = `${String(cleared).padStart(2, '0')} / ${total} Cleared`;
  pctEl.textContent = `${pct}%`;
  gsap.set(fillEl, { scaleX: cleared / total });
}
updateReadout(0);

const timeline = gsap.timeline({
  defaults: { duration: TILE_WINDOW, ease: 'power2.in' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      updateReadout(self.progress);
    },
  },
});

const span = Math.max(0.01, 1 - TILE_WINDOW);
const lastIndex = Math.max(1, animatedTiles.length - 1);

animatedTiles.forEach((tile, index) => {
  const startAt = (index / lastIndex) * span;
  timeline.to(tile, { opacity: 0, scale: 0.62 }, startAt);
});
