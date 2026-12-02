/**
 * List reorder with Flip. Each move-up or move-down button swaps a row with its neighbour in
 * the DOM; Flip records where every row was beforehand and animates each one from its old box
 * to its new one, so nothing jumps. The row that was moved lifts above its neighbours while it
 * travels.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 0.8; // seconds for the rows to travel
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const list = document.querySelector('[data-list]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const rows = () => gsap.utils.toArray('[data-row]');

/** Ranks and buttons follow the order in the DOM. */
function sync() {
  const items = rows();
  items.forEach((row, index) => {
    row.querySelector('[data-rank]').textContent = String(index + 1).padStart(2, '0');
    row.querySelector('[data-move="up"]').disabled = index === 0;
    row.querySelector('[data-move="down"]').disabled = index === items.length - 1;
  });
}

function move(row, direction) {
  const items = rows();
  const neighbour = items[items.indexOf(row) + direction];
  if (!neighbour) return;

  // Record every row where it is, change the order, then animate from the recorded boxes.
  const state = Flip.getState(items);
  if (direction > 0) neighbour.after(row);
  else neighbour.before(row);
  sync();

  if (reduced) return;
  row.classList.add('is-lifted');
  Flip.from(state, {
    duration: DURATION,
    ease: EASE,
    absolute: true, // rows overlap cleanly while they pass each other
    onComplete: () => row.classList.remove('is-lifted'),
  });
}

list.addEventListener('click', (event) => {
  const button = event.target.closest('[data-move]');
  if (!button || button.disabled) return;
  move(button.closest('[data-row]'), button.dataset.move === 'down' ? 1 : -1);
});

sync();
