/**
 * FLIP list reorder: captures the bounding geometry of every list row before mutating
 * DOM order, then plays inverted transforms back to zero so items glide smoothly into
 * their new slots with staggered timing.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.65; // seconds for rows to travel to their new positions
const STAGGER = 0.075; // seconds between successive rows starting their move
const EASE = 'power2.inOut'; // symmetric curve keeping motion visible mid-flight
// ---------------------------------------------------------------------------------------------

const list = document.querySelector('[data-list]');
const buttons = [...document.querySelectorAll('[data-sort]')];
const orderLabel = document.querySelector('[data-order-label]');

const LABELS = {
  curated: 'Curated Sequence',
  elevation: 'Highest Elevation First',
  year: 'Most Recent First',
  area: 'Largest Floor Area',
};

let activeKey = 'curated';
let activeTween = null;

function reorder(key) {
  const nextKey = key === activeKey && key !== 'curated' ? 'curated' : key;
  activeKey = nextKey;

  const rows = [...list.querySelectorAll('[data-item]')];
  if (activeTween) activeTween.kill();

  // Hold list height while Flip temporarily positions rows absolutely, keeping the footer steady.
  list.style.minHeight = `${list.offsetHeight}px`;

  // First: snapshot current positions before touching DOM order.
  const state = Flip.getState(rows);

  // Last: sort nodes in the DOM according to the selected key.
  rows.sort((a, b) => {
    const valA = Number(a.dataset[nextKey]);
    const valB = Number(b.dataset[nextKey]);
    return nextKey === 'curated' ? valA - valB : valB - valA;
  });

  rows.forEach((row, index) => {
    list.appendChild(row);
    row.querySelector('[data-rank]').textContent = String(index + 1).padStart(2, '0');
    row.querySelectorAll('[data-col]').forEach((cell) => {
      cell.classList.toggle('highlight', cell.dataset.col === nextKey);
    });
    row.classList.add('is-moving');
  });

  buttons.forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.sort === nextKey);
  });
  orderLabel.textContent = LABELS[nextKey];

  // Invert & Play: animate from previous rects into the newly ordered flow.
  activeTween = Flip.from(state, {
    duration: DURATION,
    stagger: STAGGER,
    ease: EASE,
    absolute: true,
    onComplete() {
      rows.forEach((row) => row.classList.remove('is-moving'));
      list.style.minHeight = '';
      activeTween = null;
    },
  });
}

buttons.forEach((btn) => {
  btn.addEventListener('click', () => reorder(btn.dataset.sort));
});
