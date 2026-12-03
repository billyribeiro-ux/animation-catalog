/**
 * Page exit stagger. Clicking "next chapter" plays the outgoing page out: its mosaic
 * images drop out of their clipped cells in a diagonal stagger, zooming slightly inside
 * their masks as they go, while the type lifts away. The incoming chapter then activates
 * and its images rise into their cells with the same rhythm. One GSAP timeline per hop;
 * each chapter's footer button travels back the other way.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const EXIT_TIME = 0.5; // seconds one image takes to leave its cell
const EXIT_STAGGER = 0.045; // seconds between images leaving
const EXIT_EASE = 'power3.in'; // leaving curve; acceleration reads as falling away
const ENTER_START = 0.82; // timeline position where the incoming chapter begins
const ENTER_TIME = 0.75; // seconds one image takes to arrive
const ENTER_STAGGER = 0.05; // seconds between images arriving
const ENTER_EASE = 'power4.out'; // arrival curve; a strong out curve settles cleanly
// ---------------------------------------------------------------------------------------------

const views = {
  coast: document.querySelector('.coast'),
  ridge: document.querySelector('.ridge'),
};
let current = 'coast';
let busy = false;

function hop(toName) {
  if (busy) return;
  busy = true;
  const outView = views[current];
  const inView = views[toName];
  current = toName;

  const outCells = [...outView.querySelectorAll('.cell')];
  const outImgs = outCells.map((cell) => cell.firstElementChild);
  const outCopy = [...outView.querySelectorAll('[data-lift]')];
  const inCells = [...inView.querySelectorAll('.cell')];
  const inImgs = inCells.map((cell) => cell.firstElementChild);
  const inCopy = [...inView.querySelectorAll('[data-lift]')];

  const tl = gsap.timeline({ onComplete: () => (busy = false) });

  // the outgoing page: copy lifts off first, then the mosaic drains away cell by cell
  tl.to(outCopy, { autoAlpha: 0, yPercent: -35, duration: 0.4, stagger: 0.04, ease: 'power2.in' }, 0);
  tl.to(outCells, { yPercent: 120, duration: EXIT_TIME, ease: EXIT_EASE, stagger: EXIT_STAGGER }, 0.08);
  tl.to(outImgs, { scale: 1.16, duration: EXIT_TIME, ease: EXIT_EASE, stagger: EXIT_STAGGER }, 0.08);

  // hand over once every outgoing cell has cleared its mask
  tl.add(() => {
    outView.classList.remove('active');
    inView.classList.add('active');
  }, ENTER_START - 0.04);

  // the incoming page starts from the same pose it will end the exit in
  tl.set(inCells, { yPercent: 120 }, ENTER_START - 0.02);
  tl.set(inImgs, { scale: 1.16 }, ENTER_START - 0.02);
  tl.set(inCopy, { autoAlpha: 0, yPercent: 0, y: 26 }, ENTER_START - 0.02);

  // arrive: images rise into their cells, copy settles in behind them
  tl.to(inCells, { yPercent: 0, duration: ENTER_TIME, ease: ENTER_EASE, stagger: ENTER_STAGGER }, ENTER_START);
  tl.to(inImgs, { scale: 1, duration: ENTER_TIME, ease: ENTER_EASE, stagger: ENTER_STAGGER }, ENTER_START);
  tl.to(inCopy, { autoAlpha: 1, y: 0, duration: 0.6, stagger: 0.05, ease: 'power3.out' }, ENTER_START + 0.12);
}

document.querySelectorAll('[data-go]').forEach((el) => {
  el.addEventListener('click', () => hop(el.dataset.go));
});
