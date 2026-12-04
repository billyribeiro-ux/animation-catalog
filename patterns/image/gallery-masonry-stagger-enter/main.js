/**
 * Masonry cascade. A twelve-work asymmetric photo wall in CSS columns; every work carries
 * its own scrubbed ScrollTrigger, so as the wall scrolls each print rises, un-scales and
 * un-fades over the last stretch of its approach. The cascade is progress-linked rather
 * than played once, so it can be scrolled in both directions and always shows a soft
 * gradient of arrivals along the bottom edge.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TRAVEL = 56; // pixels each print rises while entering
const SCALE_FROM = 0.94; // scale a print starts from before settling
const START = 'top 96%'; // where a print begins its entrance
const END = 'top 58%'; // where the entrance completes
// ---------------------------------------------------------------------------------------------

gsap.utils.toArray('[data-work]').forEach((work) => {
  gsap.fromTo(
    work,
    { autoAlpha: 0, y: TRAVEL, scale: SCALE_FROM },
    {
      autoAlpha: 1,
      y: 0,
      scale: 1,
      ease: 'power2.out',
      scrollTrigger: { trigger: work, start: START, end: END, scrub: true },
    }
  );
});
