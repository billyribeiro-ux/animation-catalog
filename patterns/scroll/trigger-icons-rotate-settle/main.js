/**
 * Trigger icons rotate settle: each row of icon badges rotates into place with an overshoot
 * curve when its section enters the viewport.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const START_ROTATION = -135; // initial rotation in degrees before entering
const START_SCALE = 0.45; // initial scale before popping into place
const DURATION = 0.85; // seconds for each icon to rotate and settle
const STAGGER = 0.1; // seconds between icons in a row
const EASE = 'back.out(1.75)'; // overshoot curve for the settle
const START = 'top 82%'; // ScrollTrigger start position
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (!reduced) {
  document.querySelectorAll('[data-icon-row]').forEach((row) => {
    const icons = row.querySelectorAll('[data-icon]');
    gsap.set(icons, { rotation: START_ROTATION, scale: START_SCALE, autoAlpha: 0 });
    gsap.to(icons, {
      rotation: 0,
      scale: 1,
      autoAlpha: 1,
      duration: DURATION,
      stagger: STAGGER,
      ease: EASE,
      scrollTrigger: {
        trigger: row,
        start: START,
        once: true,
      },
    });
  });
}
