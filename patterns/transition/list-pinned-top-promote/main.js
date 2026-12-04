/**
 * Saved-reads list with pinning. Flip records every row's slot; pinning a row re-appends
 * the rows with the pinned ones first, so Flip.from glides the pinned piece to the top of
 * the list (staggered from the bottom) while it picks up an amber tint, a soft pulsing
 * glow and a "Pinned" pill. Unpinning returns it to its saved position the same way.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.0; // seconds for the list to glide into its new order
const EASE = 'power2.inOut';
const STAGGER = 0.05; // seconds between rows starting their move
// ---------------------------------------------------------------------------------------------

const board = document.querySelector('[data-board]');
const rows = gsap.utils.toArray('.row');
const note = document.querySelector('[data-note]');
const idx = (row) => Number(row.dataset.idx);

function orderedRows() {
  const pins = rows.filter((row) => row.classList.contains('is-pinned')).sort((a, b) => idx(a) - idx(b));
  const rest = rows.filter((row) => !row.classList.contains('is-pinned')).sort((a, b) => idx(a) - idx(b));
  return [...pins, ...rest];
}

function applyOrder() {
  const pins = rows.filter((row) => row.classList.contains('is-pinned')).length;
  note.textContent = pins === 0 ? 'Nothing pinned yet' : `${pins} pinned · riding at the top`;
  const state = Flip.getState(rows);
  gsap.set(board, { height: board.offsetHeight });
  orderedRows().forEach((row) => board.appendChild(row));
  Flip.from(state, {
    duration: DURATION,
    ease: EASE,
    absolute: true,
    stagger: { each: STAGGER, from: 'end' },
    onComplete: () => gsap.set(board, { clearProps: 'height' }),
  });
}

rows.forEach((row) => {
  const pin = row.querySelector('.pin');
  pin.addEventListener('click', () => {
    const want = !row.classList.contains('is-pinned');
    row.classList.toggle('is-pinned', want);
    pin.setAttribute('aria-pressed', String(want));
    applyOrder();
  });
});
