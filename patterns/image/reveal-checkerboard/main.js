/**
 * Checkerboard tile reveal: a grid of alternating light and dark tiles covers the image
 * and clears in two parity waves — even cells first to form a live checkerboard mid-scroll,
 * then odd cells in a counter-diagonal sweep to expose the full photograph.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 8; // horizontal tile count
const ROWS = 5; // vertical tile count
const SCRUB = 0.6; // seconds the reveal lags behind scroll
const TILE_DURATION = 0.18; // timeline fraction each tile takes to clear
const IMAGE_SCALE = 1.08; // starting zoom on the underlying photograph
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const photo = document.querySelector('[data-photo]');
const readout = document.querySelector('[data-readout]');
const phaseLabel = document.querySelector('[data-phase]');

grid.style.gridTemplateColumns = `repeat(${COLS}, 1fr)`;
grid.style.gridTemplateRows = `repeat(${ROWS}, 1fr)`;

const evenTiles = [];
const oddTiles = [];
const total = COLS * ROWS;
const maxDiag = Math.max(1, COLS + ROWS - 2);

for (let row = 0; row < ROWS; row++) {
  for (let col = 0; col < COLS; col++) {
    const tile = document.createElement('div');
    const isEven = (row + col) % 2 === 0;
    tile.className = `tile ${isEven ? 'even' : 'odd'}`;
    grid.appendChild(tile);
    const entry = { el: tile, diag: (row + col) / maxDiag };
    (isEven ? evenTiles : oddTiles).push(entry);
  }
}

const allTiles = [...evenTiles, ...oddTiles].map((item) => item.el);
gsap.set(photo, { scale: IMAGE_SCALE });
gsap.set(allTiles, { scale: 1, autoAlpha: 1, transformOrigin: '50% 50%' });

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      const pct = String(Math.round(p * 100)).padStart(3, '0');
      const cleared = String(Math.round(p * total)).padStart(2, '0');
      readout.textContent = `${pct}% · ${cleared} / ${total}`;
      if (p < 0.08) phaseLabel.textContent = 'Phase 01 · Closed';
      else if (p < 0.62) phaseLabel.textContent = 'Phase 02 · Checker';
      else if (p < 0.96) phaseLabel.textContent = 'Phase 03 · Clearing';
      else phaseLabel.textContent = 'Phase 04 · Revealed';
    },
  },
});

timeline.to(photo, { scale: 1, ease: 'none', duration: 1 }, 0);

// Wave 1 (0.02 -> 0.44): even squares vanish along the main diagonal, forming the checkerboard.
evenTiles.forEach(({ el, diag }) => {
  timeline.to(
    el,
    { scale: 0, autoAlpha: 0, duration: TILE_DURATION, ease: EASE },
    0.02 + diag * 0.24,
  );
});

// Wave 2 (0.52 -> 0.96): odd squares clear along the reverse diagonal.
oddTiles.forEach(({ el, diag }) => {
  timeline.to(
    el,
    { scale: 0, autoAlpha: 0, duration: TILE_DURATION, ease: EASE },
    0.52 + (1 - diag) * 0.26,
  );
});
