/**
 * Block cascade top-left transition.
 * An 8x5 matrix of colored blocks drops in from top-left to bottom-right, swaps the active
 * scene underneath at midpoint, and clears away along the same diagonal wave.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 8; // horizontal tile count
const ROWS = 5; // vertical tile count
const CELL_DURATION = 0.44; // seconds for each block to drop in or clear out
const WAVE_SPAN = 0.72; // seconds across the diagonal from top-left to bottom-right
const SWAP_HOLD = 0.08; // overlap beat before the top-left exit wave starts clearing
const PALETTE = ['#1e45d4', '#ff5a36', '#e2b02c', '#18212e', '#0f7b5f'];
// ---------------------------------------------------------------------------------------------

const scenes = [...document.querySelectorAll('[data-scene]')];
const triggers = [...document.querySelectorAll('[data-trigger]')];
const grid = document.querySelector('[data-grid]');

grid.style.gridTemplateColumns = `repeat(${COLS}, 1fr)`;
grid.style.gridTemplateRows = `repeat(${ROWS}, 1fr)`;

const cells = [];
const maxDiag = Math.max(1, COLS - 1 + (ROWS - 1));

for (let row = 0; row < ROWS; row++) {
  for (let col = 0; col < COLS; col++) {
    const el = document.createElement('div');
    el.className = 'block-cell';
    el.style.background = PALETTE[(col * 2 + row * 3) % PALETTE.length];
    grid.appendChild(el);
    cells.push({
      el,
      norm: (col + row) / maxDiag,
    });
  }
}

let activeIndex = 0;
let busy = false;

function swapScene(nextIndex) {
  scenes.forEach((scene, index) => {
    scene.classList.toggle('is-active', index === nextIndex);
  });
  activeIndex = nextIndex;
}

function runTransition() {
  if (busy) return;
  busy = true;
  const nextIndex = (activeIndex + 1) % scenes.length;
  const exitBase = 0.96 + SWAP_HOLD;

  const tl = gsap.timeline({
    onComplete() {
      busy = false;
    },
  });

  cells.forEach(({ el, norm }) => {
    const enterAt = norm * WAVE_SPAN;
    const exitAt = exitBase + norm * WAVE_SPAN;

    gsap.set(el, {
      transformOrigin: '0% 0%',
      scale: 0,
      y: -26,
      opacity: 1,
    });

    tl.to(
      el,
      {
        scale: 1.03,
        y: 0,
        duration: CELL_DURATION,
        ease: 'power2.inOut',
      },
      enterAt,
    );

    tl.set(el, { transformOrigin: '100% 100%' }, exitAt);

    tl.to(
      el,
      {
        scale: 0,
        y: 26,
        duration: CELL_DURATION,
        ease: 'power2.inOut',
      },
      exitAt,
    );
  });

  tl.call(() => swapScene(nextIndex), null, 1.04);
}

triggers.forEach((button) => {
  button.addEventListener('click', runTransition);
});
