/**
 * Bubble-wrap letters. Every letter sits in a translucent blister; clicking one inflates it a
 * touch, fires a spoke burst, and slowly deflates the blister to a flat remnant. The tally
 * counts what is still sealed; when the sheet is spent, a pill re-inflates every bubble with
 * a stagger.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'FRAGILE';
const INFLATE = 0.12; // quick pre-pop inflation, as an extra scale
const DEFLATE = 1.5; // seconds the blister takes to go flat
const BURST_TIME = 0.95; // seconds the burst mark lives
const REFILL_STAGGER = 0.06; // seconds between re-inflating bubbles
// ---------------------------------------------------------------------------------------------

const sheet = document.querySelector('[data-sheet]');
const board = document.querySelector('[data-board]');
const leftOut = document.querySelector('[data-left]');
const refill = document.querySelector('[data-refill]');

// A small spoke-and-ring burst mark per bubble.
function burstSvg() {
  let lines = '';
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + 0.35;
    const c = Math.cos(a);
    const s = Math.sin(a);
    lines +=
      '<line x1="' + (50 + c * 13).toFixed(1) + '" y1="' + (50 + s * 13).toFixed(1) +
      '" x2="' + (50 + c * 42).toFixed(1) + '" y2="' + (50 + s * 42).toFixed(1) + '"/>';
  }
  return (
    '<svg class="burst" viewBox="0 0 100 100" aria-hidden="true"><g stroke="#ffd9a0" stroke-width="3.5" stroke-linecap="round">' +
    lines +
    '</g><circle cx="50" cy="50" r="24" fill="none" stroke="#ffd9a0" stroke-width="2" opacity="0.7"/></svg>'
  );
}

const cells = [...WORD].map((ch) => {
  const cell = document.createElement('span');
  cell.className = 'cell';
  const bubble = document.createElement('span');
  bubble.className = 'bubble';
  const lt = document.createElement('span');
  lt.className = 'lt';
  lt.textContent = ch;
  bubble.appendChild(lt);
  cell.appendChild(bubble);
  cell.insertAdjacentHTML('beforeend', burstSvg());
  sheet.appendChild(cell);
  return { cell, bubble, lt, burst: cell.querySelector('.burst') };
});

function updateTally() {
  const sealed = cells.filter((c) => !c.cell.dataset.popped).length;
  leftOut.textContent = sealed;
  if (sealed === 0) gsap.to(refill, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power2.out' });
}

function pop(entry) {
  if (entry.cell.dataset.popped) return;
  entry.cell.dataset.popped = '1';
  updateTally();
  gsap
    .timeline()
    .to(entry.bubble, { scale: 1 + INFLATE, duration: 0.09, ease: 'power2.out' })
    .to(entry.lt, { scale: 0.35, opacity: 0, duration: 0.28, ease: 'power2.in' }, 0.03)
    .fromTo(
      entry.burst,
      { opacity: 1, scale: 0.3, rotation: -10 },
      { opacity: 0, scale: 1.3, rotation: 0, duration: BURST_TIME, ease: 'power2.out' },
      0.1
    )
    .to(entry.bubble, { scale: 0.58, scaleY: 0.16, duration: DEFLATE, ease: 'power2.out' }, 0.14);
  gsap.fromTo(board, { x: 0 }, { x: 2.5, duration: 0.05, yoyo: true, repeat: 3 });
}

sheet.addEventListener('click', (event) => {
  const cell = event.target.closest('.cell');
  if (!cell) return;
  pop(cells.find((c) => c.cell === cell));
});

refill.addEventListener('click', () => {
  gsap.to(refill, { autoAlpha: 0, y: 8, duration: 0.3 });
  cells.forEach((entry, i) => {
    gsap
      .timeline({ delay: i * REFILL_STAGGER, onComplete: () => {
        delete entry.cell.dataset.popped;
        updateTally();
      } })
      .to(entry.bubble, { scale: 1, scaleY: 1, duration: 0.5, ease: 'back.out(2)' })
      .to(entry.lt, { scale: 1, opacity: 1, duration: 0.3, ease: 'power2.out' }, 0.15);
  });
});

gsap.set(refill, { autoAlpha: 0, y: 8 });
updateTally();
