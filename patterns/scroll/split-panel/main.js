/**
 * Split panel. Two panels shut over a poster like a pair of doors. As the page scrolls they
 * slide apart, each carrying its own word, while the poster beneath settles from a slight zoom
 * and its copy rises into view.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the panels lag behind the scroll
const OPEN = [0.12, 0.88]; // scroll progress over which the panels slide out
const EASE = 'power2.inOut'; // shapes position against scroll: shut, a swift opening, then settled
const INNER = 150; // px the words trail behind their panel, so they stay in view longer
const REVEAL = [0.28, 0.58]; // when the poster's copy arrives
// ---------------------------------------------------------------------------------------------

const timeline = gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
});
const span = OPEN[1] - OPEN[0];

timeline
  .to('.panel--left', { xPercent: -100, duration: span, ease: EASE }, OPEN[0])
  .to('.panel--right', { xPercent: 100, duration: span, ease: EASE }, OPEN[0])
  .to('.panel--left .word', { x: INNER, duration: span, ease: EASE }, OPEN[0])
  .to('.panel--right .word', { x: -INNER, duration: span, ease: EASE }, OPEN[0])
  // Runs to the very end so the timeline spans exactly 0–1 and progress maps one to one.
  .fromTo('.poster img', { scale: 1.2 }, { scale: 1, duration: 1 - OPEN[0], ease: 'power1.out' }, OPEN[0])
  .from('.plate > *', { y: 36, autoAlpha: 0, duration: 0.18, stagger: 0.05, ease: 'power2.out' }, REVEAL[0])
  .to('.cue', { autoAlpha: 0, duration: 0.1 }, 0.04);
