/**
 * Checkerboard dissolve. The screen is tiled into dark and acid squares that fold flat in
 * two alternating beats — first the dark squares, then the acid ones — the view swaps under
 * the flat board, and the beats reverse in the same rhythm to reveal the next page.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CELL = 128; // target cell size in px
const FOLD_SECONDS = 0.28; // one cell folding flat
const BEAT_GAP = 0.22; // seconds between the two beats
const STAGGER = 0.004; // seconds between cells within a beat
const SWAP_AT = 0.65; // swap under the flat board
const OUT_FIRST_AT = 0.72; // second beat folds away first
// ---------------------------------------------------------------------------------------------

const viewA = document.querySelector('[data-view-a]');
const viewB = document.querySelector('[data-view-b]');
const grid = document.querySelector('[data-grid]');
const label = document.querySelector('[data-label]');
const arrow = document.querySelector('[data-arrow]');
const button = document.querySelector('[data-next]');

let onA = true;
let busy = false;
let beatA = []; // (i + j) even — dark squares
let beatB = []; // (i + j) odd — acid squares

function build() {
  grid.textContent = '';
  beatA = [];
  beatB = [];
  const w = window.innerWidth;
  const h = window.innerHeight;
  const cols = Math.max(6, Math.round(w / CELL));
  const rows = Math.max(4, Math.round(h / CELL));
  const cw = w / cols;
  const ch = h / rows;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const even = (i + j) % 2 === 0;
      const cell = document.createElement('div');
      cell.className = `cell ${even ? 'coal' : 'acid'}`;
      cell.style.left = `${i * cw}px`;
      cell.style.top = `${j * ch}px`;
      cell.style.width = `${cw + 0.5}px`;
      cell.style.height = `${ch + 0.5}px`;
      grid.appendChild(cell);
      (even ? beatA : beatB).push(cell);
    }
  }
  gsap.set(beatA, { rotationX: -90, transformOrigin: '50% 0%' });
  gsap.set(beatB, { rotationX: 90, transformOrigin: '50% 100%' });
}

function swap() {
  onA = !onA;
  viewA.style.visibility = onA ? 'visible' : 'hidden';
  viewB.style.visibility = onA ? 'hidden' : 'visible';
  label.textContent = onA ? 'See the line-up' : 'Back to the poster';
  arrow.textContent = onA ? '→' : '←';
}

function play() {
  if (busy) return;
  busy = true;
  const fold = { duration: FOLD_SECONDS, ease: 'power2.inOut', stagger: STAGGER };
  const tl = gsap.timeline({
    onComplete() {
      busy = false;
      grid.style.visibility = 'hidden';
    },
  });
  tl.set(grid, { visibility: 'visible' }, 0)
    .to(beatA, { rotationX: 0, ...fold }, 0)
    .to(beatB, { rotationX: 0, ...fold }, BEAT_GAP)
    .call(swap, null, SWAP_AT)
    .to(beatB, { rotationX: 90, ...fold }, OUT_FIRST_AT)
    .to(beatA, { rotationX: -90, ...fold }, OUT_FIRST_AT + BEAT_GAP - 0.1);
}

window.addEventListener('resize', () => {
  if (!busy) build();
});
build();
button.addEventListener('click', play);
