/**
 * Residency standings that glide between two orders. Flip records every row's slot, the
 * rows are re-appended in the new order, and Flip.from glides each row to where it now
 * belongs, staggered from the bottom so the table reads as one flowing rearrangement.
 * The board's height is locked while rows are absolute so nothing below shifts.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.15; // seconds for the table to glide into its new order
const EASE = 'power2.inOut';
const STAGGER = 0.05;  // seconds between rows starting their move
// ---------------------------------------------------------------------------------------------

const board = document.querySelector('[data-board]');
const rows = gsap.utils.toArray('.row');
const buttons = [...document.querySelectorAll('.seg button')];
const note = document.querySelector('[data-note]');

function applySort(key) {
  buttons.forEach((button) => {
    const active = button.dataset.sort === key;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  note.textContent = key === 'alpha' ? 'Ordered alphabetically' : 'Ordered by jury score';
  const state = Flip.getState(rows);
  const ordered = [...rows].sort((a, b) => (key === 'alpha'
    ? a.dataset.name.localeCompare(b.dataset.name, 'en')
    : Number(a.dataset.rank) - Number(b.dataset.rank)));
  gsap.set(board, { height: board.offsetHeight });
  ordered.forEach((row) => board.appendChild(row));
  Flip.from(state, {
    duration: DURATION,
    ease: EASE,
    absolute: true,
    stagger: { each: STAGGER, from: 'end' },
    onComplete: () => gsap.set(board, { clearProps: 'height' }),
  });
}

buttons.forEach((button) => button.addEventListener('click', () => applySort(button.dataset.sort)));
