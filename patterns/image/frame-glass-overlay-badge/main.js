/**
 * Frosted glass EXIF badge. Hovering the plate slides a blurred glass pill up over the
 * bottom corner; its rows follow a beat later, and the photograph breathes in slightly.
 * Leaving the plate slides the pill back down and lets the photo settle.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE = 1.05; // seconds for the pill to travel in
const ROW_STAGGER = 0.09; // seconds between badge rows appearing
const ROW_TIME = 0.55; // seconds for one row to arrive
const ZOOM_ON_HOVER = 1.02; // the photo's scale while the badge shows
// ---------------------------------------------------------------------------------------------

const plate = document.querySelector('[data-plate]');
const badge = document.querySelector('[data-badge]');
const image = document.querySelector('[data-image]');
const rows = gsap.utils.toArray('[data-row]');

gsap.set(badge, { yPercent: 140, autoAlpha: 0 });
gsap.set(rows, { y: 16, autoAlpha: 0 });

let flight = null;

function slideIn() {
  if (flight) flight.kill();
  flight = gsap
    .timeline()
    .to(badge, { yPercent: 0, autoAlpha: 1, duration: SLIDE, ease: 'power2.inOut' }, 0)
    .to(rows, { y: 0, autoAlpha: 1, duration: ROW_TIME, ease: 'power3.out', stagger: ROW_STAGGER }, SLIDE * 0.3)
    .to(image, { scale: ZOOM_ON_HOVER, duration: 2.6, ease: 'power1.out' }, 0);
}

function slideOut() {
  if (flight) flight.kill();
  flight = gsap
    .timeline()
    .to(badge, { yPercent: 140, autoAlpha: 0, duration: 0.55, ease: 'power2.in' }, 0)
    .to(rows, { autoAlpha: 0, duration: 0.25, ease: 'power1.in' }, 0)
    .to(image, { scale: 1, duration: 1.2, ease: 'power2.inOut' }, 0);
}

plate.addEventListener('pointerenter', slideIn);
plate.addEventListener('pointerleave', slideOut);
