/**
 * Trigger border corners draw: four SVG corner paths expand simultaneously from each corner
 * using DrawSVGPlugin to form a complete rectangular border when the box enters view.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 0.95; // seconds for the four corners to meet
const EASE = 'power3.inOut'; // drawing curve
const START = 'top 84%'; // ScrollTrigger start position
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (!reduced) {
  document.querySelectorAll('[data-corner-box]').forEach((box) => {
    const corners = box.querySelectorAll('[data-corner]');
    // Each path runs edge-midpoint -> corner -> edge-midpoint, so 50% 50% sits right at the corner.
    gsap.set(corners, { drawSVG: '50% 50%' });
    gsap.to(corners, {
      drawSVG: '0% 100%',
      duration: DURATION,
      ease: EASE,
      scrollTrigger: {
        trigger: box,
        start: START,
        once: true,
      },
    });
  });
}
