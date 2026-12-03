/**
 * Trigger timeline node pulse: a scrubbed vertical spine draws downward while each milestone
 * node pops into place and emits an expanding pulse ring as it enters view.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SPINE_SCRUB = 0.6; // seconds the vertical spine lags behind scroll
const NODE_DURATION = 0.55; // seconds for each node dot to pop in
const PULSE_DURATION = 0.9; // seconds for the radar ring to expand and fade
const PULSE_SCALE = 2.4; // maximum scale of the expanding pulse ring
const NODE_START = 'top 78%'; // ScrollTrigger start position for each node
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const timelineEl = document.querySelector('[data-timeline]');
const spine = document.querySelector('[data-spine]');
const steps = gsap.utils.toArray('[data-step]');

if (reduced) {
  gsap.set(spine, { scaleY: 1 });
} else {
  gsap.to(spine, {
    scaleY: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: timelineEl,
      start: 'top 75%',
      end: 'bottom 78%',
      scrub: SPINE_SCRUB,
    },
  });

  steps.forEach((step) => {
    const dot = step.querySelector('[data-dot]');
    const pulse = step.querySelector('[data-pulse]');
    gsap.set(dot, { scale: 0, autoAlpha: 0 });
    gsap.set(pulse, { scale: 0.6, autoAlpha: 0 });

    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: step,
        start: NODE_START,
        once: true,
      },
    });

    tl.to(dot, {
      scale: 1,
      autoAlpha: 1,
      duration: NODE_DURATION,
      ease: 'back.out(2.2)',
    }).fromTo(
      pulse,
      { scale: 0.7, autoAlpha: 0.95 },
      { scale: PULSE_SCALE, autoAlpha: 0, duration: PULSE_DURATION, ease: 'power2.out' },
      '-=0.35'
    );
  });
}
