/**
 * Grid tile scale ripple: a 5x3 matrix of sliced image tiles contracts smoothly as a Gaussian
 * wave sweeps from left to right on scroll, widening dark hairline gutters along the crest.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 5; // horizontal tile count
const ROWS = 3; // vertical tile count
const SCRUB = 0.6; // seconds the wave lags behind the scroll
const MIN_SCALE = 0.74; // tile scale at the peak of the ripple trough
const WAVE_WIDTH = 1.15; // column spread of the Gaussian ripple envelope
const ROW_LAG = 0.22; // diagonal phase lag per row
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const pips = [...document.querySelectorAll('[data-pip]')];
const colReadout = document.querySelector('[data-col-readout]');

const tiles = [];

for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    const cell = document.createElement('div');
    cell.className = 'tile-cell';
    const inner = document.createElement('div');
    inner.className = 'tile-inner';
    const posX = COLS > 1 ? (c / (COLS - 1)) * 100 : 50;
    const posY = ROWS > 1 ? (r / (ROWS - 1)) * 100 : 50;
    inner.style.backgroundPosition = `${posX}% ${posY}%`;
    cell.appendChild(inner);
    grid.appendChild(cell);
    tiles.push({ inner, col: c, row: r });
  }
}

const state = { progress: 0 };

function render() {
  // Sweep wave center from left column (0.2) across to right column (COLS - 1.2).
  const center = 0.15 + state.progress * (COLS - 1.3);
  const activeCol = Math.min(COLS - 1, Math.max(0, Math.round(center)));

  for (let i = 0; i < tiles.length; i++) {
    const tile = tiles[i];
    const phase = tile.col + (tile.row - 1) * ROW_LAG;
    const dist = (phase - center) / WAVE_WIDTH;
    const wave = Math.exp(-(dist ** 2));
    const scale = 1 - (1 - MIN_SCALE) * wave;
    const radius = (wave * 7).toFixed(1);
    const bright = (1 - wave * 0.14).toFixed(3);
    tile.inner.style.transform = `scale(${scale.toFixed(4)})`;
    tile.inner.style.borderRadius = `${radius}px`;
    tile.inner.style.filter = `brightness(${bright})`;
  }

  pips.forEach((pip, idx) => pip.classList.toggle('active', idx === activeCol));
  colReadout.textContent = `COL 0${activeCol + 1}`;
}

render();

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(state, {
  progress: 1,
  ease: 'none',
  onUpdate: render,
}, 0);
