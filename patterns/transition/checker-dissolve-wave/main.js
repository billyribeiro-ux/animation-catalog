/**
 * Checker dissolve wave transition.
 *
 * Builds a 10x6 checkerboard grid of alternating palette tiles whose opacity ripples
 * diagonally from top-left to bottom-right to cover the viewport, swaps the active palette
 * view at the crest, and dissolves away along the same diagonal wave.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 10; // columns in the checkerboard grid
const ROWS = 6; // rows in the checkerboard grid
const TILE_FADE = 0.16; // seconds for an individual tile to fade in or out
const DIAG_STEP = 0.023; // stagger delay in seconds per diagonal band (col + row)
const PARITY_OFFSET = 0.03; // extra beat offset between alternating checkerboard tiles
const HOLD_BEAT = 0.04; // pause at full cover before the dissolve-out ripple begins
// ---------------------------------------------------------------------------------------------

const palettes = [...document.querySelectorAll('[data-palette]')];
const grid = document.querySelector('[data-grid]');
const button = document.querySelector('[data-transition-btn]');

const tiles = [];
const maxDiag = COLS - 1 + (ROWS - 1);

for (let row = 0; row < ROWS; row++) {
  for (let col = 0; col < COLS; col++) {
    const el = document.createElement('div');
    const parity = (row + col) % 2;
    el.className = `tile ${parity === 0 ? 'tile--even' : 'tile--odd'}`;
    grid.appendChild(el);
    tiles.push({ el, diag: row + col, parity });
  }
}

let activeIndex = 0;
let busy = false;

function swapPalette(nextIndex) {
  palettes[activeIndex].classList.remove('is-active');
  palettes[nextIndex].classList.add('is-active');
  activeIndex = nextIndex;
  button.textContent = activeIndex === 0 ? 'Dissolve to Evening' : 'Dissolve to Daylight';
}

function runTransition() {
  if (busy) return;
  busy = true;
  const nextIndex = (activeIndex + 1) % palettes.length;
  const coverEnd = maxDiag * DIAG_STEP + PARITY_OFFSET + TILE_FADE;
  const outStart = coverEnd + HOLD_BEAT;

  const tl = gsap.timeline({
    onComplete() {
      busy = false;
    },
  });

  tiles.forEach(({ el, diag, parity }) => {
    const delayIn = diag * DIAG_STEP + parity * PARITY_OFFSET;
    const delayOut = outStart + diag * DIAG_STEP + (1 - parity) * PARITY_OFFSET;
    tl.to(el, { opacity: 1, duration: TILE_FADE, ease: 'power2.out' }, delayIn);
    tl.to(el, { opacity: 0, duration: TILE_FADE, ease: 'power2.in' }, delayOut);
  });

  tl.call(() => swapPalette(nextIndex), null, coverEnd + HOLD_BEAT * 0.4);
}

button.addEventListener('click', runTransition);
