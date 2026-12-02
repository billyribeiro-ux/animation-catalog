/**
 * Blur to sharp text: every block of type enters as a soft, dim blur and resolves to full
 * focus as it crosses the lower half of the viewport. Each block carries its own scrubbed
 * ScrollTrigger, so the page behaves like a lens pulling focus paragraph by paragraph.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const BLUR = 14; // px of blur at entry
const RISE = 36; // px the block drifts up while focusing
const DIM = 0.22; // opacity at entry
const START = 'top 92%'; // where the focus pull begins
const END = 'top 42%'; // where the block is fully sharp
const SCRUB = 0.5; // seconds the focus lags behind the scroll
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (!reduced) {
  document.querySelectorAll('[data-focus]').forEach((element) => {
    gsap.fromTo(
      element,
      { filter: `blur(${BLUR}px)`, opacity: DIM, y: RISE },
      {
        filter: 'blur(0px)',
        opacity: 1,
        y: 0,
        ease: 'none',
        scrollTrigger: { trigger: element, start: START, end: END, scrub: SCRUB },
      }
    );
  });
}
