/**
 * Table density toggle with a Flip reflow. Flip.getState captures every row and cell before
 * the density preset swaps; the swap changes paddings, type sizes and avatar sizes through
 * CSS custom properties, and Flip.from glides the whole table through the reflow, tweening
 * fontSize and padding alongside the position changes so nothing snaps. The button's label
 * rolls between "Compact rows" and "Comfortable rows" in a clipped stack.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.0; // seconds the reflow takes
const DENSITY = {
  comfortable: { pad: '15px 14px', font: 15, avatar: 40 },
  compact: { pad: '7px 12px', font: 12.5, avatar: 28 },
};
// ---------------------------------------------------------------------------------------------

const table = document.querySelector('[data-table]');
const btn = document.querySelector('[data-density]');
const stack = document.querySelector('[data-stack]');
let compact = false;

function apply(mode) {
  const d = DENSITY[mode];
  table.style.setProperty('--pad', d.pad);
  table.style.setProperty('--row-font', `${d.font}px`);
  table.style.setProperty('--avatar', `${d.avatar}px`);
}

apply('comfortable');

btn.addEventListener('click', () => {
  const state = Flip.getState('.row, .cell');
  compact = !compact;
  apply(compact ? 'compact' : 'comfortable');
  btn.classList.toggle('compact', compact);
  btn.setAttribute('aria-pressed', String(compact));
  gsap.to(stack, { yPercent: compact ? -50 : 0, duration: 0.5, ease: 'power2.inOut' });
  Flip.from(state, {
    duration: DURATION,
    ease: 'power2.inOut',
    absolute: true,
    nested: true,
    props: 'fontSize,padding',
  });
});
