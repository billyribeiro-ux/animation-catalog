/**
 * Split checkerboard flip: a 6x4 tile grid turns 180 degrees in two checkerboard parity
 * passes on scroll—even squares first, then odd squares—to resolve into the full image.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 6; // columns in the checkerboard grid
const ROWS = 4; // rows in the checkerboard grid
const TILE_DURATION = 0.24; // fraction of timeline one tile takes to flip 180 deg
const PHASE_GAP = 0.52; // timeline position where the second (odd) parity pass begins
const SCRUB = 0.8; // seconds the flip sequence lags behind the scroll
// ---------------------------------------------------------------------------------------------

const board = document.querySelector('[data-board]');
const phaseReadout = document.querySelector('[data-phase]');
const fill = document.querySelector('[data-fill]');

board.style.gridTemplateColumns = `repeat(${COLS}, 1fr)`;
board.style.gridTemplateRows = `repeat(${ROWS}, 1fr)`;

const colLetters = 'ABCDEFGHIJ';
const evenTiles = [];
const oddTiles = [];
const totalTiles = COLS * ROWS;

for (let row = 0; row < ROWS; row++) {
  for (let col = 0; col < COLS; col++) {
    const isEven = (row + col) % 2 === 0;
    const tile = document.createElement('div');
    tile.className = `tile ${isEven ? 'even' : 'odd'}`;

    const inner = document.createElement('div');
    inner.className = 'tile-inner';

    const front = document.createElement('div');
    front.className = 'face face-front';
    front.innerHTML = `<span>${colLetters[col]}${row + 1}</span>`;

    const back = document.createElement('div');
    back.className = 'face face-back';
    back.style.backgroundSize = `${COLS * 100}% ${ROWS * 100}%`;
    back.style.backgroundPosition = `${(col / (COLS - 1)) * 100}% ${(row / (ROWS - 1)) * 100}%`;

    inner.append(front, back);
    tile.appendChild(inner);
    board.appendChild(tile);

    const record = { inner, diag: row + col };
    (isEven ? evenTiles : oddTiles).push(record);
  }
}

const maxDiag = ROWS + COLS - 2;
gsap.set([...evenTiles, ...oddTiles].map((t) => t.inner), { rotateY: 0 });

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const flipped = Math.round(self.progress * totalTiles);
      phaseReadout.textContent = `${String(flipped).padStart(2, '0')} / ${totalTiles} TILES`;
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});

const evenSpan = 0.44 - TILE_DURATION;
evenTiles.forEach(({ inner, diag }) => {
  const start = (diag / maxDiag) * evenSpan;
  timeline.to(inner, { rotateY: 180, duration: TILE_DURATION, ease: 'power2.inOut' }, start);
});

const oddSpan = 1 - PHASE_GAP - TILE_DURATION;
oddTiles.forEach(({ inner, diag }) => {
  const start = PHASE_GAP + (diag / maxDiag) * oddSpan;
  timeline.to(inner, { rotateY: 180, duration: TILE_DURATION, ease: 'power2.inOut' }, start);
});
