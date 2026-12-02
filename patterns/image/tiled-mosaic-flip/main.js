/**
 * Tiled mosaic flip: slices two curated photographs across a 6x4 grid of double-sided 3D tiles
 * and flips them in a staggered diagonal wave (col + row) as the page scrolls.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 6; // horizontal tile count
const ROWS = 4; // vertical tile count
const FRONT_IMAGE = '/assets/abstract-05.jpg'; // Plate A shown before the wave
const BACK_IMAGE = '/assets/abstract-01.jpg'; // Plate B revealed after the wave
const TILE_SPAN = 0.42; // fraction of the 0–1 scroll timeline each tile takes to flip 180°
const SCRUB = 0.65; // seconds the flip wave lags behind scroll
// ---------------------------------------------------------------------------------------------

const board = document.querySelector('[data-board]');
const fillEl = document.querySelector('[data-fill]');
const pctEl = document.querySelector('[data-pct]');
const plateAEl = document.querySelector('[data-plate-a]');
const plateBEl = document.querySelector('[data-plate-b]');

const maxDiag = (COLS - 1) + (ROWS - 1);
const tiles = [];

for (let row = 0; row < ROWS; row++) {
  for (let col = 0; col < COLS; col++) {
    const tile = document.createElement('div');
    tile.className = 'tile';
    tile.style.setProperty('--col', String(col));
    tile.style.setProperty('--row', String(row));
    tile.style.setProperty('--cols', String(COLS));
    tile.style.setProperty('--rows', String(ROWS));

    const front = document.createElement('div');
    front.className = 'face face-front';
    const imgA = document.createElement('img');
    imgA.src = FRONT_IMAGE;
    imgA.alt = '';
    front.appendChild(imgA);

    const back = document.createElement('div');
    back.className = 'face face-back';
    const imgB = document.createElement('img');
    imgB.src = BACK_IMAGE;
    imgB.alt = '';
    back.appendChild(imgB);

    tile.appendChild(front);
    tile.appendChild(back);
    board.appendChild(tile);
    tiles.push({ el: tile, diag: col + row });
  }
}

// Set starting state explicitly before building the scrubbed timeline.
gsap.set(
  tiles.map((t) => t.el),
  { rotateY: 0, transformOrigin: '50% 50%' },
);

const tl = gsap.timeline({
  defaults: { ease: 'power2.inOut' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      gsap.set(fillEl, { scaleX: p });
      pctEl.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
      plateAEl.classList.toggle('is-active', p < 0.5);
      plateBEl.classList.toggle('is-active', p >= 0.5);
    },
  },
});

const waveWindow = 1 - TILE_SPAN;
tiles.forEach(({ el, diag }) => {
  const start = maxDiag > 0 ? (diag / maxDiag) * waveWindow : 0;
  tl.to(el, { rotateY: 180, duration: TILE_SPAN }, start);
});
