/**
 * Kanban column move with GSAP Flip.
 *
 * Clicking a task card records the board's layout state, moves the card's DOM node into
 * the next column, and hands the old state to Flip.from: the card glides across the gap
 * while every card it displaced eases into the slot it left behind, all in one motion.
 * The counts in each column header pop as they change.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const FLIP_DURATION = 1.6;        // seconds the board takes to reflow
const FLIP_EASE = 'power2.inOut'; // an in-out curve keeps the glide readable
const COUNT_POP = 0.45;           // seconds the column count badge pops for
// ---------------------------------------------------------------------------------------------

const columns = gsap.utils.toArray('.col');
const cards = gsap.utils.toArray('.card');
let moving = false;

function refreshCounts() {
  columns.forEach((col) => {
    const badge = col.querySelector('[data-count]');
    const next = String(col.querySelectorAll('.card').length);
    if (badge.textContent !== next) {
      badge.textContent = next;
      gsap.fromTo(badge, { scale: 1.3 }, { scale: 1, duration: COUNT_POP, ease: 'power2.out', overwrite: true });
    }
  });
}

cards.forEach((card) => {
  card.addEventListener('click', () => {
    if (moving) return;
    moving = true;
    const state = Flip.getState(cards);
    const from = columns.indexOf(card.closest('.col'));
    columns[(from + 1) % columns.length].querySelector('.stack').appendChild(card);
    refreshCounts();
    Flip.from(state, {
      duration: FLIP_DURATION,
      ease: FLIP_EASE,
      absolute: true,
      onComplete: () => {
        moving = false;
      },
    });
  });
});
