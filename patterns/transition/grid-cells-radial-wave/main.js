/**
 * Grid cells radial wave transition.
 *
 * A 10x6 matrix of tiles scales from 0 to full cover in a radial wave emanating from the
 * center of the viewport, swaps the underlying architectural plates, and scales back away
 * from center outward so the incoming scene blooms through the receding lattice.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 10; // horizontal tile count
const ROWS = 6; // vertical tile count
const TILE_DURATION = 0.52; // seconds for an individual cell to scale in or out
const WAVE_SPREAD = 0.52; // total seconds across the radial center-outward stagger
const HOLD = 0.08; // brief beat at full grid coverage while scenes swap
const OVERLAP_SCALE = 1.04; // slight overscale to seal subpixel seams between cells
const EASE_IN = 'power3.inOut';
const EASE_OUT = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const gridEl = document.querySelector('[data-grid]');
const views = [...document.querySelectorAll('[data-view]')];
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');

gridEl.style.gridTemplateColumns = `repeat(${COLS}, 1fr)`;
gridEl.style.gridTemplateRows = `repeat(${ROWS}, 1fr)`;

const centerCol = (COLS - 1) / 2;
const centerRow = (ROWS - 1) / 2;

const cells = Array.from({ length: COLS * ROWS }, (_, index) => {
  const cell = document.createElement('div');
  const col = index % COLS;
  const row = Math.floor(index / COLS);
  const dist = Math.hypot(col - centerCol, row - centerRow);
  cell.className = dist < 2.2 ? 'cell is-core' : 'cell';
  gridEl.appendChild(cell);
  return cell;
});

gsap.set(cells, { scale: 0 });

let activeIndex = 0;
let busy = false;

function runTransition() {
  if (busy) return;
  busy = true;

  const nextIndex = (activeIndex + 1) % views.length;
  const currentView = views[activeIndex];
  const nextView = views[nextIndex];

  const coverEnd = TILE_DURATION + WAVE_SPREAD;
  const uncoverStart = coverEnd + HOLD;

  const tl = gsap.timeline({
    onComplete() {
      activeIndex = nextIndex;
      triggerLabel.textContent = activeIndex === 0 ? 'Switch Plate' : 'Return Plate';
      busy = false;
    },
  });

  // Radial wave in from center to cover the viewport.
  tl.to(cells, {
    scale: OVERLAP_SCALE,
    duration: TILE_DURATION,
    ease: EASE_IN,
    stagger: { grid: [ROWS, COLS], from: 'center', amount: WAVE_SPREAD },
  }, 0);

  // Swap views once all cells cover the frame.
  tl.add(() => {
    currentView.classList.remove('is-active');
    nextView.classList.add('is-active');
  }, coverEnd);

  // Radial wave out from center so the incoming view expands from the middle.
  tl.to(cells, {
    scale: 0,
    duration: TILE_DURATION,
    ease: EASE_OUT,
    stagger: { grid: [ROWS, COLS], from: 'center', amount: WAVE_SPREAD },
  }, uncoverStart);
}

trigger.addEventListener('click', runTransition);
