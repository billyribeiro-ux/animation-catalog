/**
 * Vertical timeline. The rail is scrubbed by the scroll and draws downward behind the entries;
 * its tip follows a line set across the viewport. The moment the tip reaches a dot, that dot pops
 * to full size with an overshoot and a ripple, and its entry lights up. Scrolling back unpops it.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const LINE = '62%'; // viewport line the tip of the rail follows
const SCRUB = true; // the rail tracks the scroll directly, so dots pop exactly as it reaches them
const POP = 0.65; // seconds a dot takes to pop to full size
const POP_EASE = 'back.out(2.8)'; // pop curve; the overshoot is what makes it read as a pop
const PENDING = 0.45; // scale of a dot the rail has not reached yet
const RIPPLE = 0.9; // seconds the ring around a popped dot takes to expand and fade
const RIPPLE_SCALE = 3.6; // how far that ring grows
// ---------------------------------------------------------------------------------------------

const list = document.querySelector('[data-timeline]');
const entries = gsap.utils.toArray('[data-entry]');
const rail = document.querySelector('[data-rail]');
const fill = rail.querySelector('i');
const tip = rail.querySelector('b');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let first = 0;
let span = 1;

// The rail runs from the centre of the first dot to the centre of the last one, measured in the
// list's own coordinates. It is measured again before every ScrollTrigger refresh (resize, fonts).
const centre = (dot) => dot.parentElement.offsetTop + dot.offsetTop + dot.offsetHeight / 2;
function layout() {
  const dots = entries.map((entry) => entry.querySelector('.entry__dot'));
  first = centre(dots[0]);
  span = centre(dots[dots.length - 1]) - first;
  rail.style.top = `${first}px`;
  rail.style.height = `${span}px`;
}
ScrollTrigger.addEventListener('refreshInit', layout);
layout();

gsap
  .timeline({
    scrollTrigger: {
      trigger: list,
      start: () => `${first}px ${LINE}`,
      end: () => `${first + span}px ${LINE}`,
      scrub: SCRUB,
    },
  })
  .fromTo(fill, { scaleY: 0 }, { scaleY: 1, ease: 'none', duration: 1 }, 0)
  .fromTo(tip, { y: 0 }, { y: () => span, ease: 'none', duration: 1 }, 0);

entries.forEach((entry) => {
  const dot = entry.querySelector('.entry__dot');
  const ring = dot.firstElementChild;
  gsap.set(dot, { scale: PENDING });

  ScrollTrigger.create({
    trigger: entry,
    start: () => `${dot.offsetTop + dot.offsetHeight / 2}px ${LINE}`,
    onEnter() {
      entry.classList.add('is-on');
      gsap.fromTo(dot, { scale: PENDING }, { scale: 1, duration: reduced ? 0 : POP, ease: POP_EASE, overwrite: true });
      if (!reduced) {
        gsap.fromTo(ring, { scale: 1, opacity: 0.6 }, { scale: RIPPLE_SCALE, opacity: 0, duration: RIPPLE, ease: 'power2.out', overwrite: true });
      }
    },
    onLeaveBack() {
      entry.classList.remove('is-on');
      gsap.to(dot, { scale: PENDING, duration: reduced ? 0 : 0.3, ease: 'power2.out', overwrite: true });
    },
  });
});
