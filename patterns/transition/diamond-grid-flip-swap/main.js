/**
 * Diamond grid 3D flip swap transition.
 *
 * A 6x4 matrix of 45-degree rotated diamond tiles scales up and flips 180 degrees in a
 * diagonal wave across the viewport, swaps the underlying ceramic studio views at peak
 * coverage, and flips away along the diagonal to reveal the alternate collection.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 6; // horizontal diamond matrix count
const ROWS = 4; // vertical diamond matrix count
const FLIP_IN = 0.56; // seconds for each diamond tile to scale in and flip 180deg
const FLIP_OUT = 0.58; // seconds for each diamond tile to flip away onto the next view
const DIAGONAL_STEP = 0.055; // seconds between each diagonal wave rank (col + row)
const HOLD = 0.06; // pause in seconds at peak coverage while views swap
const DIAMOND_ANGLE = 45; // rotation in degrees forming the diamond grid
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const gridEl = document.querySelector('[data-diamond-grid]');
const views = [...document.querySelectorAll('[data-view]')];
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');

gridEl.style.gridTemplateColumns = `repeat(${COLS}, 1fr)`;
gridEl.style.gridTemplateRows = `repeat(${ROWS}, 1fr)`;

const tiles = [];
for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    const cell = document.createElement('div');
    cell.className = 'diamond-cell';

    const card = document.createElement('div');
    card.className = 'diamond-card';

    const front = document.createElement('div');
    front.className = 'diamond-face diamond-front';
    const back = document.createElement('div');
    back.className = 'diamond-face diamond-back';

    card.append(front, back);
    cell.appendChild(card);
    gridEl.appendChild(cell);
    tiles.push({ card, rank: c + r });
  }
}

const maxRank = COLS - 1 + (ROWS - 1);

function resetTiles() {
  tiles.forEach(({ card }) => {
    gsap.set(card, { rotation: DIAMOND_ANGLE, rotateY: 0, scale: 0 });
  });
}

resetTiles();

let activeIndex = 0;
let busy = false;

function runTransition() {
  if (busy) return;
  busy = true;

  const nextIndex = (activeIndex + 1) % views.length;
  const currentView = views[activeIndex];
  const nextView = views[nextIndex];

  resetTiles();

  const coverEnd = FLIP_IN + maxRank * DIAGONAL_STEP;
  const exitStart = coverEnd + HOLD;

  const tl = gsap.timeline({
    onComplete() {
      activeIndex = nextIndex;
      triggerLabel.textContent = activeIndex === 0 ? 'Flip Collection' : 'Return Collection';
      busy = false;
    },
  });

  // Diagonal wave: rotated diamond tiles scale up and flip 180deg across the viewport.
  tiles.forEach(({ card, rank }) => {
    const delayIn = rank * DIAGONAL_STEP;
    const delayOut = exitStart + rank * DIAGONAL_STEP;

    tl.to(card, {
      scale: 1.06,
      rotateY: 180,
      duration: FLIP_IN,
      ease: EASE,
    }, delayIn);

    tl.to(card, {
      scale: 0,
      rotateY: 360,
      duration: FLIP_OUT,
      ease: EASE,
    }, delayOut);
  });

  // Swap underlying views at peak diamond coverage.
  tl.add(() => {
    currentView.classList.remove('is-active');
    nextView.classList.add('is-active');
  }, coverEnd - 0.04);
}

trigger.addEventListener('click', runTransition);
