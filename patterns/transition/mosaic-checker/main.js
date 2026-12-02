/**
 * Mosaic checkerboard cover transition.
 *
 * A grid of cells splits into even and odd checkerboard parities. On trigger, both parities
 * scale in with a diagonal stagger to cover the outgoing view, swap the active view beneath,
 * and scale back out in offset parity waves so the incoming view appears through a crisp
 * checkerboard lattice.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 10; // columns in the mosaic grid
const ROWS = 6; // rows in the mosaic grid
const COVER_DURATION = 0.3; // seconds for each tile to cover
const REVEAL_DURATION = 0.36; // seconds for each tile to retract
const PARITY_OFFSET = 0.14; // delay between even and odd checkerboard sets
const DIAGONAL_SPREAD = 0.16; // diagonal stagger spread across the grid
const EASE_IN = 'power3.inOut';
const EASE_OUT = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const triggers = [...document.querySelectorAll('[data-transition-trigger]')];
const overlay = document.querySelector('[data-overlay]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

overlay.style.gridTemplateColumns = `repeat(${COLS}, 1fr)`;
overlay.style.gridTemplateRows = `repeat(${ROWS}, 1fr)`;

const evenCells = [];
const oddCells = [];
const maxDiag = COLS - 1 + (ROWS - 1);

for (let row = 0; row < ROWS; row++) {
  for (let col = 0; col < COLS; col++) {
    const cell = document.createElement('div');
    const isEven = (row + col) % 2 === 0;
    cell.className = `mosaic-cell ${isEven ? 'mosaic-cell--even' : 'mosaic-cell--odd'}`;
    cell.dataset.diag = String((row + col) / maxDiag);
    overlay.appendChild(cell);
    (isEven ? evenCells : oddCells).push(cell);
  }
}

const allCells = [...evenCells, ...oddCells];
gsap.set(allCells, { scale: 0, transformOrigin: '50% 50%' });

let activeIndex = 0;
let busy = false;

function swapView(nextIndex) {
  views[activeIndex].classList.remove('is-active');
  views[nextIndex].classList.add('is-active');
  activeIndex = nextIndex;
}

function runTransition() {
  if (busy) return;
  const nextIndex = (activeIndex + 1) % views.length;

  if (reduced) {
    swapView(nextIndex);
    return;
  }

  busy = true;
  overlay.classList.toggle('is-reverse', nextIndex === 0);

  const diagDelay = (cells) => (_, target) => Number(target.dataset.diag) * DIAGONAL_SPREAD;
  const nextContent = views[nextIndex].querySelectorAll('.copy, .frame');

  const tl = gsap.timeline({
    onComplete() {
      gsap.set(allCells, { scale: 0 });
      busy = false;
    },
  });

  // Cover: even tiles lead, odd tiles close the checkerboard.
  tl.to(
    evenCells,
    { scale: 1.03, duration: COVER_DURATION, ease: EASE_IN, stagger: diagDelay(evenCells) },
    0,
  )
    .to(
      oddCells,
      { scale: 1.03, duration: COVER_DURATION, ease: EASE_IN, stagger: diagDelay(oddCells) },
      PARITY_OFFSET * 0.7,
    )
    .add(() => {
      swapView(nextIndex);
      gsap.fromTo(
        nextContent,
        { y: 18, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.45, stagger: 0.06, ease: 'power3.out' },
      );
    }, 0.46)
    // Reveal: even tiles open first, leaving an unmistakable checkerboard before odd tiles clear.
    .to(
      evenCells,
      { scale: 0, duration: REVEAL_DURATION, ease: EASE_OUT, stagger: diagDelay(evenCells) },
      0.5,
    )
    .to(
      oddCells,
      { scale: 0, duration: REVEAL_DURATION, ease: EASE_OUT, stagger: diagDelay(oddCells) },
      0.5 + PARITY_OFFSET * 1.45,
    );
}

triggers.forEach((button) => button.addEventListener('click', runTransition));
