/**
 * Scale clamp on entry. Every image starts at 1.2 and eases down to 1 while its figure
 * crosses the lower band of the viewport. Each figure carries its own scrubbed
 * ScrollTrigger, so progress clamps at 0 and 1: an image never sits above 1.2 before it
 * enters or drifts below 1.0 once its band has passed.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCALE_FROM = 1.2;   // scale while the figure waits below the viewport
const START = 'top bottom'; // the band opens when the figure's top reaches the viewport bottom
const END = 'bottom 60%';   // and closes when its bottom crosses the 60% line
const SCRUB = 0.5;          // seconds the scale lags behind the scroll
// ---------------------------------------------------------------------------------------------

document.querySelectorAll('.exhibits figure').forEach((figure) => {
  const img = figure.querySelector('img');
  gsap.fromTo(
    img,
    { scale: SCALE_FROM },
    {
      scale: 1,
      ease: 'none',
      scrollTrigger: { trigger: figure, start: START, end: END, scrub: SCRUB },
    }
  );
});
