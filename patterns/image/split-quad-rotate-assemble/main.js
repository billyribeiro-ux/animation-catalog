/**
 * Split quad rotate assemble.
 *
 * The plate is cut into four quadrants; each holds the correct quarter of the photograph but
 * starts rotated 90 degrees (alternating direction) and drifted outward, forming a pinwheel.
 * Scroll rotates all four home simultaneously until they lock into one seamless plate.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the assembly lags behind the scroll
const OFFSET = 12; // percent of the quadrant each drifts outward at the start
// ---------------------------------------------------------------------------------------------

const quads = [
  { el: document.querySelector('.q1'), rot: 90, dx: -1, dy: -1 },
  { el: document.querySelector('.q2'), rot: -90, dx: 1, dy: -1 },
  { el: document.querySelector('.q3'), rot: -90, dx: -1, dy: 1 },
  { el: document.querySelector('.q4'), rot: 90, dx: 1, dy: 1 },
];
const stateOut = document.querySelector('[data-state]');
const state = { progress: 0 };

// Starting pinwheel state, set before the timeline exists so frame zero shows it.
quads.forEach((q) => {
  gsap.set(q.el, { rotation: q.rot, xPercent: q.dx * OFFSET, yPercent: q.dy * OFFSET });
});

function label(progress) {
  const off = Math.round((1 - progress) * 4);
  stateOut.textContent = progress >= 0.99 ? '04 / 04 LOCKED' : `0${4 - off} / 04 OFF`;
}

const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'power2.inOut' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

quads.forEach((q) => {
  tl.to(q.el, { rotation: 0, xPercent: 0, yPercent: 0, ease: 'power2.inOut' }, 0);
});

tl.to(state, { progress: 1, duration: 1, ease: 'none', onUpdate: () => label(state.progress) }, 0);
label(0);
