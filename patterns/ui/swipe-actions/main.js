/**
 * Swipe actions. Clicking a row, or dragging it left, slides its content over to reveal two
 * actions pinned to its right edge; the actions pop in one after the other as it opens.
 * Only one row is open at a time. Choosing an action slides the row back and leaves a status
 * line with an undo.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ACTIONS = 232; // px the content slides, matching the width of the two buttons
const SLIDE = 0.7; // seconds for a row to open
const CLOSE = 0.35; // seconds for it to slide back
const POP_START = 0.22; // seconds after opening starts that the first button pops
const STAGGER = 0.12; // seconds between the two buttons popping in
const THRESHOLD = 0.5; // share of ACTIONS a drag must pass before it opens on release
// ---------------------------------------------------------------------------------------------

const list = document.querySelector('[data-list]');
const rows = gsap.utils.toArray('[data-row]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const seconds = (value) => (reduced ? 0 : value);

let openRow = null;
let drag = null;

function setOpen(row, open) {
  const body = row.querySelector('.row__body');
  const acts = row.querySelectorAll('.act');
  row.classList.toggle('is-open', open);
  row.classList.remove('is-done');
  gsap.killTweensOf(acts);
  gsap.to(body, { x: open ? -ACTIONS : 0, duration: seconds(open ? SLIDE : CLOSE), ease: open ? 'power2.inOut' : 'power3.out', overwrite: true });
  if (!open) return gsap.set(acts, { clearProps: 'opacity,scale' });
  gsap.fromTo(
    acts,
    { scale: 0.55, opacity: 0 },
    { scale: 1, opacity: 1, duration: seconds(0.4), ease: 'back.out(2.2)', stagger: seconds(STAGGER), delay: seconds(POP_START) },
  );
}

function toggle(row) {
  const willOpen = !row.classList.contains('is-open');
  if (openRow && openRow !== row) setOpen(openRow, false);
  setOpen(row, willOpen);
  openRow = willOpen ? row : null;
  list.classList.toggle('has-open', willOpen);
}

function settle(row, action) {
  openRow = null;
  list.classList.remove('has-open');
  setOpen(row, false);
  row.classList.add('is-done');
  row.querySelector('[data-status]').textContent = action === 'archive' ? 'Archived' : 'Snoozed until tomorrow';
}

rows.forEach((row) => {
  const body = row.querySelector('.row__body');
  body.addEventListener('click', () => {
    // A drag ends with a click on the same element; only a clean click toggles.
    if (body.dataset.dragged) return delete body.dataset.dragged;
    toggle(row);
  });
  body.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    gsap.killTweensOf(body);
    drag = { row, body, x: event.clientX, offset: gsap.getProperty(body, 'x'), id: event.pointerId, moved: 0 };
  });
  row.addEventListener('click', (event) => {
    const act = event.target.closest('.act');
    if (!act) return;
    event.stopPropagation();
    settle(row, act.dataset.act);
  });
  row.querySelector('[data-undo]').addEventListener('click', (event) => {
    event.stopPropagation();
    row.classList.remove('is-done');
  });
});

window.addEventListener('pointermove', (event) => {
  if (!drag || event.pointerId !== drag.id) return;
  const dx = event.clientX - drag.x;
  drag.moved = Math.max(drag.moved, Math.abs(dx));
  if (drag.moved > 6) gsap.set(drag.body, { x: gsap.utils.clamp(-ACTIONS, 0, drag.offset + dx) });
});
window.addEventListener('pointerup', (event) => {
  if (!drag || event.pointerId !== drag.id) return;
  const { row, body, moved } = drag;
  drag = null;
  if (moved <= 6) return;
  body.dataset.dragged = '';
  const open = gsap.getProperty(body, 'x') < -ACTIONS * THRESHOLD;
  if (open !== row.classList.contains('is-open')) toggle(row);
  else setOpen(row, open);
});
document.addEventListener('click', (event) => {
  if (openRow && !event.target.closest('[data-row]')) toggle(openRow);
});
