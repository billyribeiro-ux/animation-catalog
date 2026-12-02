/**
 * List swap rows: swapping two rows in the DOM is animated with GSAP Flip for the vertical
 * glide while a subtle opposing horizontal slide separates the two rows as they pass.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const SWAP_DURATION = 1.5; // seconds for two rows to swap places
const SLIDE_OFFSET = 32; // px horizontal offset as the two rows pass each other
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const list = document.querySelector('[data-list]');
const topBtn = document.querySelector('[data-swap-btn]');

function updateRanks() {
  [...list.querySelectorAll('[data-row]')].forEach((row, index) => {
    row.querySelector('[data-rank]').textContent = String(index + 1).padStart(2, '0');
  });
}

function swapRows(rowA, rowB) {
  if (!rowA || !rowB || rowA === rowB) return;
  const rows = [...list.querySelectorAll('[data-row]')];
  const state = Flip.getState(rows);

  const indexA = rows.indexOf(rowA);
  const indexB = rows.indexOf(rowB);
  if (indexA < indexB) {
    list.insertBefore(rowB, rowA);
  } else {
    list.insertBefore(rowA, rowB);
  }
  updateRanks();

  rowA.classList.add('is-moving');
  rowB.classList.add('is-moving');

  Flip.from(state, {
    duration: SWAP_DURATION,
    ease: EASE,
    onComplete() {
      rowA.classList.remove('is-moving');
      rowB.classList.remove('is-moving');
    },
  });

  gsap.to(rowA, { x: SLIDE_OFFSET, duration: SWAP_DURATION * 0.45, ease: 'power2.out', yoyo: true, repeat: 1 });
  gsap.to(rowB, { x: -SLIDE_OFFSET, duration: SWAP_DURATION * 0.45, ease: 'power2.out', yoyo: true, repeat: 1 });
}

topBtn.addEventListener('click', () => {
  const rows = [...list.querySelectorAll('[data-row]')];
  if (rows.length >= 2) swapRows(rows[0], rows[1]);
});

list.addEventListener('click', (event) => {
  const btn = event.target.closest('[data-dir]');
  if (!btn) return;
  const row = btn.closest('[data-row]');
  const dir = Number(btn.dataset.dir);
  const sibling = dir < 0 ? row.previousElementSibling : row.nextElementSibling;
  if (sibling) swapRows(row, sibling);
});
