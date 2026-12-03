/**
 * Clip-path ripple across a tiled grid.
 *
 * One photograph is cut into 6 × 4 cells, each cell showing its own slice via
 * background-position. A scroll-scrubbed timeline expands every cell's
 * `clip-path: circle()` from zero, ordered by each cell's distance from the centre of
 * the grid, so the photograph resolves outward as a radial ripple.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 6; // tiles across
const ROWS = 4; // tiles down
const RIPPLE_SPAN = 0.5; // fraction of the scroll the stagger occupies
const CELL_DURATION = 0.16; // duration of one cell's circle expansion, in timeline units
const OPEN_RADIUS = 72; // percent; 71% of the diagonal-formula radius covers the corners
const SETTLE_ZOOM = 1.045; // slow zoom the finished mosaic drifts into
const SCRUB = 1.0; // seconds the ripple lags behind the scroll
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const mosaic = document.querySelector('[data-mosaic]');
const readout = document.querySelector('[data-readout]');
const note = document.querySelector('[data-note]');

const cells = [];
for (let row = 0; row < ROWS; row++) {
  for (let col = 0; col < COLS; col++) {
    const cell = document.createElement('div');
    cell.className = 'cell';
    cell.style.backgroundImage = "url('/assets/abstract-07.jpg')";
    cell.style.backgroundSize = `${COLS * 100}% ${ROWS * 100}%`;
    cell.style.backgroundPosition = `${(col / (COLS - 1)) * 100}% ${(row / (ROWS - 1)) * 100}%`;
    mosaic.appendChild(cell);
    cells.push({ cell, col, row });
  }
}

const centreX = (COLS - 1) / 2;
const centreY = (ROWS - 1) / 2;
const maxDist = Math.hypot(centreX, centreY);

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
    },
  },
  defaults: { ease: 'power1.out' },
});

cells.forEach(({ cell, col, row }) => {
  const dist = Math.hypot(col - centreX, row - centreY) / maxDist;
  timeline.fromTo(
    cell,
    { clipPath: 'circle(0% at 50% 50%)' },
    { clipPath: `circle(${OPEN_RADIUS}% at 50% 50%)`, duration: CELL_DURATION },
    dist * RIPPLE_SPAN
  );
});

// With the ripple done, the whole wall breathes into a slow zoom and the note arrives.
timeline.fromTo(mosaic, { scale: 1 }, { scale: SETTLE_ZOOM, ease: 'none', duration: 1 - RIPPLE_SPAN }, RIPPLE_SPAN);
timeline.fromTo(
  note,
  { autoAlpha: 0 },
  { autoAlpha: 1, duration: 0.1, ease: 'none' },
  RIPPLE_SPAN + CELL_DURATION
);
