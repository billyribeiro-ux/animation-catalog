/**
 * Mosaic random tile swap: a 6x4 tile grid swaps individual cells of the incoming scene over the
 * outgoing view in pseudo-random staggered bursts until the new scene is complete.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 6; // horizontal tile count
const ROWS = 4; // vertical tile count
const BURSTS = 4; // number of staggered burst waves
const BURST_GAP = 0.36; // seconds between burst starts
const TILE_JITTER = 0.24; // random spread within each burst in seconds
const TILE_DURATION = 0.52; // seconds for each tile to settle in
const SEED = 47; // deterministic seed for the pseudo-random tile order
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const mosaic = document.querySelector('[data-mosaic]');
const trigger = document.querySelector('[data-trigger]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let currentIndex = 0;
let busy = false;

function seededShuffle(length, seedValue) {
  const order = Array.from({ length }, (_, index) => index);
  let state = seedValue;
  const next = () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

function buildTiles(nextView) {
  mosaic.replaceChildren();
  const tiles = [];
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const tile = document.createElement('div');
      tile.className = 'tile';
      tile.style.setProperty('--col', String(col));
      tile.style.setProperty('--row', String(row));

      const viewport = document.createElement('div');
      viewport.className = 'tile-viewport';

      const clone = nextView.cloneNode(true);
      clone.removeAttribute('data-view');
      clone.removeAttribute('aria-hidden');
      viewport.appendChild(clone);
      tile.appendChild(viewport);
      mosaic.appendChild(tile);
      tiles.push(tile);
    }
  }
  return tiles;
}

function setActive(index) {
  views.forEach((view, i) => {
    const active = i === index;
    view.classList.toggle('is-active', active);
    view.setAttribute('aria-hidden', String(!active));
  });
}

function swap() {
  if (busy) return;
  const nextIndex = (currentIndex + 1) % views.length;

  if (reduced) {
    currentIndex = nextIndex;
    setActive(currentIndex);
    return;
  }

  busy = true;
  const tiles = buildTiles(views[nextIndex]);
  const order = seededShuffle(tiles.length, SEED + nextIndex * 19);
  const perBurst = Math.ceil(order.length / BURSTS);

  mosaic.style.visibility = 'visible';

  const tl = gsap.timeline({
    onComplete() {
      currentIndex = nextIndex;
      setActive(currentIndex);
      mosaic.style.visibility = 'hidden';
      mosaic.replaceChildren();
      busy = false;
    },
  });

  order.forEach((tileIndex, rank) => {
    const burst = Math.floor(rank / perBurst);
    const localSlot = (rank % perBurst) / Math.max(1, perBurst - 1);
    const startAt = burst * BURST_GAP + localSlot * TILE_JITTER;
    tl.fromTo(
      tiles[tileIndex],
      { opacity: 0, scale: 0.82 },
      { opacity: 1, scale: 1, duration: TILE_DURATION, ease: 'power3.out' },
      startAt,
    );
  });
}

trigger.addEventListener('click', swap);
