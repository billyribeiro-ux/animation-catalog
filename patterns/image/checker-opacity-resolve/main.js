/**
 * Checker opacity resolve.
 *
 * A full-bleed 8x5 grid of photograph squares splits by checkerboard parity (even vs odd) and
 * resolves in two crisp scroll-driven beats: even squares scale and fade to full clarity first,
 * followed by the alternating odd squares locking seamlessly into the complete photograph.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 8; // checkerboard columns spanning the full viewport width
const ROWS = 5; // checkerboard rows spanning the full viewport height
const SCRUB = 0.7; // seconds the two-beat resolve lags behind scroll
const IMAGE_SRC = '/assets/abstract-01.jpg'; // full-bleed plate assembled across the grid
const MIN_SCALE = 0.74; // resting scale of unresolved checkerboard squares
// ---------------------------------------------------------------------------------------------

const board = document.querySelector('[data-board]');
const beatAChip = document.querySelector('[data-beat-a]');
const beatBChip = document.querySelector('[data-beat-b]');
const readout = document.querySelector('[data-readout]');

const cells = [];
const state = { progress: 0 };

for (let row = 0; row < ROWS; row++) {
  for (let col = 0; col < COLS; col++) {
    const el = document.createElement('div');
    el.className = 'cell';
    const img = document.createElement('img');
    img.src = IMAGE_SRC;
    img.alt = row === 0 && col === 0 ? 'Full-bleed luminous chromatic plate' : '';
    el.appendChild(img);
    board.appendChild(el);
    cells.push({ el, img, col, row, parity: (col + row) % 2 });
  }
}

function layout() {
  const w = Math.max(1, board.clientWidth);
  const h = Math.max(1, board.clientHeight);
  const xs = Array.from({ length: COLS + 1 }, (_, c) => Math.round((c / COLS) * w));
  const ys = Array.from({ length: ROWS + 1 }, (_, r) => Math.round((r / ROWS) * h));

  cells.forEach((cell) => {
    const x = xs[cell.col];
    const y = ys[cell.row];
    const cw = xs[cell.col + 1] - x;
    const ch = ys[cell.row + 1] - y;
    cell.el.style.left = `${x}px`;
    cell.el.style.top = `${y}px`;
    cell.el.style.width = `${cw}px`;
    cell.el.style.height = `${ch}px`;
    cell.img.style.width = `${w}px`;
    cell.img.style.height = `${h}px`;
    cell.img.style.left = `${-x}px`;
    cell.img.style.top = `${-y}px`;
  });
  render();
}

function easeOutCubic(t) {
  const inv = 1 - t;
  return 1 - inv * inv * inv;
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function render() {
  const p = state.progress;

  // Beat I (even cells): starts partially emerged at scroll 0 so frame 0 reads clearly,
  // locks to 100% right at mid-scroll (p = 0.48).
  const beatA = easeOutCubic(clamp01(0.32 + (p / 0.48) * 0.68));
  // Beat II (odd cells): holds recessed through Beat I, then resolves crisply from 0.52 to 1.0.
  const beatB = easeOutCubic(clamp01((p - 0.52) / 0.48));

  cells.forEach((cell) => {
    const t = cell.parity === 0 ? beatA : beatB;
    const opacity = cell.parity === 0 ? 0.14 + t * 0.86 : t;
    const scale = MIN_SCALE + (1 - MIN_SCALE) * t;
    cell.el.style.opacity = opacity.toFixed(3);
    cell.el.style.transform = `scale(${scale.toFixed(4)})`;
  });

  beatAChip.classList.toggle('is-lit', beatA > 0.35);
  beatBChip.classList.toggle('is-lit', beatB > 0.15);
  readout.textContent = `RESOLVE ${String(Math.round(p * 100)).padStart(3, '0')}%`;
}

new ResizeObserver(layout).observe(board);
layout();

gsap.to(state, {
  progress: 1,
  ease: 'none',
  onUpdate: render,
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
