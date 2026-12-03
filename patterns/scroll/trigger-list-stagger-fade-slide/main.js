/**
 * Staggered list entrance. One gsap.from over every row carries autoAlpha and a small
 * upward travel; a single ScrollTrigger on the list plays it once when the list crosses the
 * lower part of the viewport, and the stagger spreads the arrival down the rows.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 0.85;      // seconds for one row to arrive
const STAGGER = 0.085;      // seconds between successive rows
const Y = 46;               // pixels each row travels up while fading in
const EASE = 'power3.out';
const START = 'top 82%';    // when the list begins revealing
const ONCE = true;          // play only on the first entry
// ---------------------------------------------------------------------------------------------

gsap.from('[data-list] .row', {
  autoAlpha: 0,
  y: Y,
  duration: DURATION,
  ease: EASE,
  stagger: STAGGER,
  scrollTrigger: { trigger: '[data-list]', start: START, once: ONCE },
});
