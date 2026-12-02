/**
 * Block grid stagger swap.
 *
 * An 8x5 grid of colored blocks scales in diagonally across the viewport to conceal the current
 * exhibition panel, swaps the active view behind the mosaic, and scales back out in a reverse wave.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 8; // columns in the transition grid
const ROWS = 5; // rows in the transition grid
const IN_DURATION = 0.48; // seconds for each block to scale in
const OUT_DURATION = 0.48; // seconds for each block to scale out
const WAVE_AMOUNT = 0.62; // total stagger span in seconds across the 8x5 diagonal wave
const PALETTE = ['#d94e28', '#e26a3b', '#22252b', '#191b20', '#c98e2b']; // alternating tile colors
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const panels = [...document.querySelectorAll('[data-panel]')];
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');
const status = document.querySelector('[data-status]');

const META = [
  { status: 'Grid 01 / 02 · Archive', button: 'Switch Exhibition' },
  { status: 'Grid 02 / 02 · Matrix', button: 'Return to Archive' },
];

grid.style.gridTemplateColumns = `repeat(${COLS}, 1fr)`;
grid.style.gridTemplateRows = `repeat(${ROWS}, 1fr)`;

const cells = [];
for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    const cell = document.createElement('div');
    cell.className = 'block-cell';
    cell.style.background = PALETTE[(r * 3 + c) % PALETTE.length];
    grid.appendChild(cell);
    cells.push(cell);
  }
}

let activeIndex = 0;
let busy = false;

function swapPanel(index) {
  panels.forEach((panel, i) => {
    panel.classList.toggle('is-active', i === index);
  });
  status.textContent = META[index].status;
  label.textContent = META[index].button;
}

function runGridSwap() {
  if (busy) return;
  busy = true;
  const nextIndex = (activeIndex + 1) % panels.length;
  const inEnd = IN_DURATION + WAVE_AMOUNT;
  const outStart = inEnd * 0.88;

  gsap.set(cells, { scale: 0, borderRadius: '10px' });

  const tl = gsap.timeline({
    onComplete() {
      activeIndex = nextIndex;
      busy = false;
    },
  });

  // Diagonal wave scaling blocks in from top-left to bottom-right
  tl.to(
    cells,
    {
      scale: 1.04,
      borderRadius: '0px',
      duration: IN_DURATION,
      ease: 'power3.inOut',
      stagger: {
        grid: [ROWS, COLS],
        from: 'start',
        amount: WAVE_AMOUNT,
      },
    },
    0,
  );

  // Swap the underlying view at peak mosaic coverage
  tl.call(() => swapPanel(nextIndex), [], inEnd * 0.86);

  // Reverse wave scaling blocks out from bottom-right to top-left
  tl.to(
    cells,
    {
      scale: 0,
      borderRadius: '10px',
      duration: OUT_DURATION,
      ease: 'power3.inOut',
      stagger: {
        grid: [ROWS, COLS],
        from: 'end',
        amount: WAVE_AMOUNT,
      },
    },
    outStart,
  );
}

trigger.addEventListener('click', runGridSwap);
