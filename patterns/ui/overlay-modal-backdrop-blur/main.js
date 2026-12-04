/**
 * Modal over a blurred backdrop. The scrim element carries the backdrop-filter, so fading
 * the scrim in ramps the blur and the dim together instead of popping the glass on. The
 * dialog itself scales up from 92% and rises a few pixels while the backdrop softens.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OPEN = 2.2; // seconds for the dialog to arrive
const EASE = 'power2.inOut'; // arrival curve
const CLOSE = 0.55; // seconds for the dismissal
const SCALE_FROM = 0.92; // dialog scale at the start of the entrance
const RISE = 18; // px the dialog travels up as it arrives
const SCRIM_SHARE = 0.7; // the scrim finishes at this share of OPEN
// ---------------------------------------------------------------------------------------------

const scrim = document.querySelector('[data-scrim]');
const dialog = document.querySelector('[data-dialog]');
const openBtn = document.querySelector('[data-open]');
const closeBtns = [...document.querySelectorAll('[data-close]')];
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let flow = null;
let isOpen = false;

function open() {
  if (isOpen) return;
  isOpen = true;
  flow?.kill();
  flow = gsap
    .timeline()
    .to(scrim, { autoAlpha: 1, duration: REDUCED ? 0 : OPEN * SCRIM_SHARE, ease: 'power1.inOut' }, 0)
    .fromTo(
      dialog,
      { autoAlpha: 0, scale: SCALE_FROM, y: RISE },
      { autoAlpha: 1, scale: 1, y: 0, duration: REDUCED ? 0 : OPEN, ease: EASE },
      0
    );
}

function close() {
  if (!isOpen) return;
  isOpen = false;
  flow?.kill();
  flow = gsap
    .timeline()
    .to(dialog, { autoAlpha: 0, scale: SCALE_FROM + 0.02, y: RISE * 0.6, duration: CLOSE, ease: 'power2.in' }, 0)
    .to(scrim, { autoAlpha: 0, duration: CLOSE }, 0.06);
}

openBtn.addEventListener('click', open);
closeBtns.forEach((btn) => btn.addEventListener('click', close));
scrim.addEventListener('click', close);
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') close();
});
