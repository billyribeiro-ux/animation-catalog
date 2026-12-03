/**
 * Mosaic tile scale wave.
 *
 * Splits a photograph into an 8x5 grid of tiles over a dark architectural grid.
 * Scrolling drives a radial wave front from the center outward, momentarily shrinking
 * tiles along the ring to reveal the dark matrix underneath.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 8; // grid columns
const ROWS = 5; // grid rows
const MIN_SCALE = 0.54; // minimum tile scale at the peak of the wave
const WAVE_WIDTH = 0.28; // radial Gaussian width of the ripple ring
const SCRUB = 0.6; // seconds the wave lags behind scroll
// ---------------------------------------------------------------------------------------------

const board = document.querySelector('[data-board]');
const waveOut = document.querySelector('[data-wave]');

const tiles = [];
const cx = (COLS - 1) / 2;
const cy = (ROWS - 1) / 2;
const maxDist = Math.hypot(cx, cy);

for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    const el = document.createElement('div');
    el.className = 'tile';
    el.style.backgroundPosition = `${(c / (COLS - 1)) * 100}% ${(r / (ROWS - 1)) * 100}%`;
    board.appendChild(el);
    tiles.push({
      el,
      dist: Math.hypot(c - cx, r - cy) / maxDist,
    });
  }
}

function updateWave(p) {
  const front = 0.08 + p * 0.96;
  waveOut.textContent = `RADIUS ${front.toFixed(2)}`;

  for (let i = 0; i < tiles.length; i++) {
    const { el, dist } = tiles[i];
    const delta = (dist - front) / WAVE_WIDTH;
    const dip = Math.exp(-(delta ** 2));
    const scale = 1 - dip * (1 - MIN_SCALE);
    const radius = dip * 8;
    el.style.transform = `scale(${scale.toFixed(3)})`;
    el.style.borderRadius = `${radius.toFixed(1)}px`;
  }
}

updateWave(0);

const state = { progress: 0 };
gsap.to(state, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate: () => updateWave(state.progress),
});
