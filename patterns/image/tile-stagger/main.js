/**
 * Tile stagger. A photograph is split across a grid of tiles, each showing the part of the
 * picture that belongs in its place. A scrubbed timeline scales them in one after another,
 * ordered by distance from the centre, so the image assembles as a wave while the section
 * stays pinned.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 16; // tiles across
const ROWS = 6; // tiles down
const IMAGE = [1600, 1000]; // pixel size of the photograph behind the tiles
const TILE_TIME = 0.35; // time one tile takes to grow, the whole wave being SPREAD + TILE_TIME
const SPREAD = 1; // time between the first tile starting and the last one starting
const EASE = 'power3.out'; // how each tile settles into place
const FROM_SCALE = 0; // scale each tile starts from
const SCRUB = 0.8; // seconds the wave lags behind the scroll
const START = 'top 30%'; // the section is already this far into its range when the page opens
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const count = document.querySelector('[data-count]');

// Every tile carries the slice of the photograph that belongs in its cell.
const tiles = [];
for (let row = 0; row < ROWS; row++) {
  for (let col = 0; col < COLS; col++) {
    const tile = document.createElement('i');
    tile.style.gridArea = `${row + 1} / ${col + 1}`;
    tile.dataset.at = `${col} ${row}`;
    grid.appendChild(tile);
    tiles.push(tile);
  }
}
const fit = () => {
  const { width, height } = grid.getBoundingClientRect();
  const scale = Math.max(width / IMAGE[0], height / IMAGE[1]); // cover
  const w = (IMAGE[0] * scale) / COLS;
  const h = (IMAGE[1] * scale) / ROWS;
  const originX = (width - IMAGE[0] * scale) / 2;
  const originY = (height - IMAGE[1] * scale) / 2;
  tiles.forEach((tile) => {
    const [col, row] = tile.dataset.at.split(' ').map(Number);
    tile.style.backgroundSize = `${w * COLS}px ${h * ROWS}px`;
    tile.style.backgroundPosition = `${originX - col * w}px ${originY - row * h}px`;
  });
};

// Distance from the centre of the grid, 0 in the middle and 1 in a corner.
const distance = (tile) => {
  const [col, row] = tile.dataset.at.split(' ').map(Number);
  const x = (col - (COLS - 1) / 2) / (COLS / 2);
  const y = (row - (ROWS - 1) / 2) / (ROWS / 2);
  return Math.hypot(x, y) / Math.hypot(1, 1);
};

const assemble = gsap.fromTo(
  tiles,
  { scale: FROM_SCALE },
  {
    scale: 1,
    duration: TILE_TIME,
    ease: EASE,
    // A function gives each tile its own delay: the wave spreads out from the centre.
    stagger: (index) => distance(tiles[index]) * SPREAD,
    scrollTrigger: { trigger: '[data-track]', start: START, end: 'bottom bottom', scrub: SCRUB },
  },
);

// The readout counts the tiles that have finished growing.
let drawn = -1;
gsap.ticker.add(() => {
  if (assemble.progress() === drawn) return;
  drawn = assemble.progress();
  const time = drawn * (SPREAD + TILE_TIME);
  const arrived = tiles.filter((tile, index) => distance(tile) * SPREAD + TILE_TIME <= time + 1e-6).length;
  count.textContent = String(arrived).padStart(3, '0');
});

window.addEventListener('resize', fit);
fit();
