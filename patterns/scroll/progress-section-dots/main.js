/**
 * Progress Section Dots.
 *
 * Tracks each full-height section with ScrollTrigger to illuminate the active dot and visited
 * milestones on a fixed right-side rail, while scrubbing a hairline spine between the dots.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const RAIL_SCRUB = 0.25; // seconds of smoothing on the connecting spine fill
const ACTIVE_OFFSET = '50%'; // viewport line where a section becomes active
// ---------------------------------------------------------------------------------------------

const sections = gsap.utils.toArray('[data-section]');
const dots = gsap.utils.toArray('[data-dot]');
const railFill = document.querySelector('[data-rail-fill]');

function setActive(index) {
  dots.forEach((dot, i) => {
    dot.classList.toggle('is-active', i === index);
    dot.classList.toggle('is-passed', i < index);
    dot.setAttribute('aria-current', i === index ? 'true' : 'false');
  });
}

sections.forEach((section, index) => {
  ScrollTrigger.create({
    trigger: section,
    start: `top ${ACTIVE_OFFSET}`,
    end: `bottom ${ACTIVE_OFFSET}`,
    onEnter: () => setActive(index),
    onEnterBack: () => setActive(index),
  });
});

gsap.to(railFill, {
  scaleY: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: document.documentElement,
    start: 'top top',
    end: 'bottom bottom',
    scrub: RAIL_SCRUB,
  },
});

dots.forEach((dot, index) => {
  dot.addEventListener('click', () => {
    const target = sections[index];
    if (!target) return;
    window.scrollTo({ top: target.offsetTop, behavior: 'smooth' });
  });
});

setActive(0);
