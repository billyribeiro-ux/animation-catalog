/**
 * High-contrast destructive confirmation. The backdrop dims hard (no blur — a destructive
 * read must be instant) while the alert dialog arrives briskly from a slight drop and
 * scale; the dialog names whichever folder's delete button asked for it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ENTER = 1.9; // seconds for the dialog to arrive
const EASE = 'power2.inOut'; // arrival curve; decisive start, soft landing
const SCALE_FROM = 0.94; // dialog scale at the start of the entrance
const DROP = 14; // px the dialog falls as it arrives
const EXIT = 0.45; // seconds the dismissal takes
// ---------------------------------------------------------------------------------------------

const scrim = document.querySelector('[data-scrim]');
const dialog = document.querySelector('[data-dialog]');
const openBtns = [...document.querySelectorAll('[data-open]')];
const closeBtns = [...document.querySelectorAll('[data-close]')];
const nameField = dialog.querySelector('[data-field]');
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let flow = null;
let isOpen = false;

function open(card) {
  nameField.textContent = card?.dataset.name || 'this folder';
  if (isOpen) return;
  isOpen = true;
  flow?.kill();
  flow = gsap
    .timeline()
    .to(scrim, { autoAlpha: 1, duration: REDUCED ? 0 : ENTER * 0.55, ease: 'power1.inOut' }, 0)
    .fromTo(
      dialog,
      { autoAlpha: 0, scale: SCALE_FROM, y: DROP },
      { autoAlpha: 1, scale: 1, y: 0, duration: REDUCED ? 0 : ENTER, ease: EASE },
      0
    );
}

function close() {
  if (!isOpen) return;
  isOpen = false;
  flow?.kill();
  flow = gsap
    .timeline()
    .to(dialog, { autoAlpha: 0, scale: SCALE_FROM, y: DROP * 0.5, duration: EXIT, ease: 'power2.in' }, 0)
    .to(scrim, { autoAlpha: 0, duration: EXIT }, 0.05);
}

openBtns.forEach((btn) => btn.addEventListener('click', () => open(btn.closest('[data-name]'))));
closeBtns.forEach((btn) => btn.addEventListener('click', close));
dialog.querySelector('[data-confirm]').addEventListener('click', close);
scrim.addEventListener('click', close);
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') close();
});
