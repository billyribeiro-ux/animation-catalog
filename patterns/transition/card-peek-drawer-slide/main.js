/**
 * Peek drawer. A frosted, blurred drawer lives at the bottom edge of the product card,
 * translated fully below its rim. Clicking "Specs" slides it up over the card while the
 * spec rows cascade in behind it; the plus on the button rotates into a cross. Closing
 * runs the same move backwards.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE_DURATION = 1.6; // seconds for the drawer to travel
const SLIDE_EASE = 'power4.inOut';
const ROWS_DELAY = 0.55; // seconds before the spec rows start cascading in
const ROWS_STAGGER = 0.05; // seconds between rows
// ---------------------------------------------------------------------------------------------

const drawer = document.querySelector('[data-drawer]');
const toggle = document.querySelector('[data-toggle]');
const close = document.querySelector('[data-close]');
const plus = toggle.querySelector('.plus');
const rows = [...drawer.querySelectorAll('.spec'), drawer.querySelector('.note')];

gsap.set(drawer, { yPercent: 103 });
gsap.set(rows, { autoAlpha: 0, y: 16 });

let open = false;

function setOpen(next) {
  open = next;
  gsap.to(drawer, { yPercent: open ? 0 : 103, duration: SLIDE_DURATION, ease: SLIDE_EASE, overwrite: true });
  gsap.to(plus, { rotation: open ? 45 : 0, duration: 0.6, ease: 'power3.inOut', overwrite: true });
  if (open) {
    gsap.fromTo(
      rows,
      { autoAlpha: 0, y: 16 },
      { autoAlpha: 1, y: 0, duration: 0.5, stagger: ROWS_STAGGER, delay: ROWS_DELAY, ease: 'power2.out', overwrite: true }
    );
  } else {
    gsap.to(rows, { autoAlpha: 0, duration: 0.25, overwrite: true });
  }
}

toggle.addEventListener('click', () => setOpen(!open));
close.addEventListener('click', () => setOpen(false));
