/**
 * Trigger table rows cascade: table rows slide in from the left with a staggered cascade
 * delay when the table enters the viewport.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const OFFSET_X = -56; // horizontal slide distance in pixels
const DURATION = 0.65; // seconds for each row to arrive
const STAGGER = 0.075; // seconds between successive rows
const EASE = 'power3.out'; // arrival curve
const START = 'top 82%'; // ScrollTrigger start position
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const wrap = document.querySelector('[data-table-wrap]');
const rows = gsap.utils.toArray('[data-row]');

if (!reduced) {
  gsap.set(rows, { x: OFFSET_X, autoAlpha: 0 });
  gsap.to(rows, {
    x: 0,
    autoAlpha: 1,
    duration: DURATION,
    stagger: STAGGER,
    ease: EASE,
    scrollTrigger: {
      trigger: wrap,
      start: START,
      once: true,
    },
  });
}
