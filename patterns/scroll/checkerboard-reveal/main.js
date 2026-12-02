/**
 * Checkerboard reveal. The picture sits under a grid of opaque tiles in two alternating tones.
 * As the page scrolls the light tiles shrink away first, each a moment after its neighbours
 * from the centre outward, then the dark tiles do the same, so halfway through the scroll the
 * image shows through a literal checkerboard.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the tiles lag behind the scroll
const COLS = 8; // tiles across
const ROWS = 6; // tiles down; with a 4:3 frame each tile is square
const LIGHT = '#f6f3ec'; // tiles where row + column is even: these lift first
const DARK = '#e2ddd2'; // tiles where row + column is odd: these lift second
const PASS = { first: 0.03, second: 0.52, amount: 0.26, duration: 0.16 }; // start of each pass on the 0–1 scroll, spread of the wave, seconds a tile takes to go
// ---------------------------------------------------------------------------------------------

const board = document.querySelector('[data-board]');
const readout = document.querySelector('[data-readout]');

// Cover tiles, created in reading order so their stagger reads as a wave across the board.
const light = [];
const dark = [];
const centre = [(COLS - 1) / 2, (ROWS - 1) / 2];
const reach = Math.hypot(centre[0], centre[1]);
for (let row = 0; row < ROWS; row++) {
  for (let col = 0; col < COLS; col++) {
    const el = document.createElement('div');
    el.className = 'tile';
    const even = (row + col) % 2 === 0;
    el.style.left = `${(col / COLS) * 100}%`;
    el.style.top = `${(row / ROWS) * 100}%`;
    el.style.width = `${100 / COLS}%`;
    el.style.height = `${100 / ROWS}%`;
    el.style.background = even ? LIGHT : DARK;
    // Normalised distance from the centre: 0 at the middle of the board, 1 at a corner.
    const dist = Math.hypot(col - centre[0], row - centre[1]) / reach;
    (even ? light : dark).push({ el, dist });
    board.appendChild(el);
  }
}

const state = { p: 0 };

function render() {
  const lifted = Math.min(COLS * ROWS, Math.round(state.p * COLS * ROWS));
  readout.textContent = `${state.p < PASS.second ? 'Pass 1' : 'Pass 2'} · ${String(lifted).padStart(2, '0')} / ${COLS * ROWS}`;
}

const timeline = gsap.timeline({ defaults: { duration: 1, ease: 'none' } });
const lift = () => ({ scale: 0, duration: PASS.duration, ease: 'power2.inOut' });
for (const { el, dist } of light) timeline.to(el, lift(), PASS.first + dist * PASS.amount);
for (const { el, dist } of dark) timeline.to(el, lift(), PASS.second + dist * PASS.amount);
timeline.to(state, { p: 1, onUpdate: render }, 0); // spans the whole track, so progress maps 0–1

render();

if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  timeline.progress(1);
} else {
  ScrollTrigger.create({
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    animation: timeline,
  });
}
