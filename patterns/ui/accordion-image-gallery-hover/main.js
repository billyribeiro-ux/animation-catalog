/**
 * Horizontal image accordion.
 *
 * The columns are a flex row whose `flex-grow` is the whole mechanism: the hovered column
 * grows to ACTIVE_GROW while its siblings are compressed to REST_GROW, and the caption
 * under the image unrolls by animating its height to auto. Everything eases on one shared
 * curve so the row reads as a single accordion rather than five separate boxes.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 0.9; // seconds for the width exchange
const CAP_DURATION = 0.55; // seconds for the caption unroll
const EASE = 'power3.inOut';
const ACTIVE_GROW = 1.7; // flex-grow of the hovered column
const REST_GROW = 0.85; // flex-grow of every sibling while one is hovered
// ---------------------------------------------------------------------------------------------

const gallery = document.querySelector('[data-gallery]');
const cols = [...document.querySelectorAll('[data-col]')];

function open(active) {
  gsap.to(cols, {
    flexGrow: (i, el) => (el === active ? ACTIVE_GROW : REST_GROW),
    duration: DURATION,
    ease: EASE,
    overwrite: true,
  });
  cols.forEach((col) => {
    const on = col === active;
    col.classList.toggle('is-active', on);
    gsap.to(col.querySelector('[data-cap]'), {
      height: on ? 'auto' : 0,
      duration: CAP_DURATION,
      ease: on ? 'power2.out' : 'power2.in',
      overwrite: true,
    });
  });
}

function reset() {
  gsap.to(cols, { flexGrow: 1, duration: DURATION, ease: EASE, overwrite: true });
  cols.forEach((col) => {
    col.classList.remove('is-active');
    gsap.to(col.querySelector('[data-cap]'), { height: 0, duration: CAP_DURATION, ease: 'power2.in', overwrite: true });
  });
}

cols.forEach((col) => col.addEventListener('mouseenter', () => open(col)));
gallery.addEventListener('mouseleave', reset);
