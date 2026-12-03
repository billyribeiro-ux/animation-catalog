/**
 * Oversized tall image parallax. The image is taller than its masked window; ScrollTrigger
 * scrubs its translateY across the window's full pass through the viewport, so the visible
 * crop slides from the top of the picture to the bottom while the window itself scrolls
 * with the page. The travel consumes exactly the overflow, so no letterboxing ever shows.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.5;    // seconds the crop lags behind the scroll
const OVERSIZE = 1.8; // image height as a multiple of the window height
// ---------------------------------------------------------------------------------------------

const windowEl = document.querySelector('.window');
const img = document.querySelector('[data-pan]');

// Height comes from the tunable so the travel below always matches the CSS.
img.style.height = `${OVERSIZE * 100}%`;

// -((OVERSIZE - 1) / OVERSIZE) * 100 % of the image's own height puts its bottom edge on the
// window's bottom edge when the window leaves the viewport.
const travel = -((OVERSIZE - 1) / OVERSIZE) * 100;

gsap.fromTo(
  img,
  { yPercent: 0 },
  {
    yPercent: travel,
    ease: 'none',
    scrollTrigger: {
      trigger: windowEl,
      start: 'top bottom',
      end: 'bottom top',
      scrub: SCRUB,
    },
  }
);
