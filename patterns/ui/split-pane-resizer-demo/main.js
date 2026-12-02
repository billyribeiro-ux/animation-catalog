/**
 * Split Pane Resizer Demo.
 * Dragging the vertical divider smoothly resizes a dual-pane IDE/inspector layout, updating
 * percentage readouts, revealing code annotations on wide splits, and reflowing the right
 * inspector grid from two columns to a single column below the threshold.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const INITIAL_SPLIT = 0.36; // starting left-pane share of total width
const MIN_SPLIT = 0.24; // minimum left-pane fraction
const MAX_SPLIT = 0.72; // maximum left-pane fraction
const RIGHT_STACK_PX = 450; // right pane width below which cards reflow to 1 column
const LEFT_NOTES_PX = 500; // left pane width above which inline metadata annotations appear
// ---------------------------------------------------------------------------------------------

const splitEl = document.querySelector('[data-split]');
const leftPane = document.querySelector('[data-left]');
const rightPane = document.querySelector('[data-right]');
const divider = document.querySelector('[data-divider]');
const ratioEl = document.querySelector('[data-ratio]');
const leftPxEl = document.querySelector('[data-left-px]');
const rightPxEl = document.querySelector('[data-right-px]');
const layoutChip = document.querySelector('[data-layout-chip]');

const state = { ratio: INITIAL_SPLIT };
let dragging = false;

function applySplit() {
  const total = Math.max(1, splitEl.clientWidth);
  const ratio = Math.max(MIN_SPLIT, Math.min(MAX_SPLIT, state.ratio));
  const leftW = Math.round(total * ratio);
  const rightW = Math.max(0, total - leftW);

  leftPane.style.width = `${(ratio * 100).toFixed(2)}%`;

  const narrow = rightW < RIGHT_STACK_PX;
  const wideLeft = leftW >= LEFT_NOTES_PX;
  rightPane.classList.toggle('is-narrow', narrow);
  leftPane.classList.toggle('is-wide', wideLeft);

  const leftPct = Math.round(ratio * 100);
  ratioEl.textContent = `${leftPct}% · ${100 - leftPct}%`;
  leftPxEl.textContent = `${leftW} px`;
  rightPxEl.textContent = `${rightW} px · ${narrow ? '1 column' : '2 columns'}`;
  layoutChip.textContent = narrow ? '1-COL STACK' : '2-COL GRID';
}

divider.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  dragging = true;
  divider.classList.add('is-dragging');
});

window.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  const rect = splitEl.getBoundingClientRect();
  const nextRatio = (event.clientX - rect.left) / rect.width;
  state.ratio = Math.max(MIN_SPLIT, Math.min(MAX_SPLIT, nextRatio));
  applySplit();
});

function stopDrag() {
  if (!dragging) return;
  dragging = false;
  divider.classList.remove('is-dragging');
}

window.addEventListener('pointerup', stopDrag);
window.addEventListener('pointercancel', stopDrag);

divider.addEventListener('dblclick', () => {
  gsap.to(state, {
    ratio: 0.5,
    duration: 0.45,
    ease: 'power3.out',
    onUpdate: applySplit,
  });
});

window.addEventListener('resize', applySplit);
applySplit();
