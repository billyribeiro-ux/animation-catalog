/**
 * Parallax window. Every pane is an overflow-hidden mask and every picture is taller than its
 * pane. While a pane crosses the viewport its picture is translated from slightly above centre
 * to slightly below, so the picture lags behind the frame and the scene appears to drift past
 * the glass.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const OVERSCAN = 0.36; // how much taller than its pane each picture is (fraction of pane height)
const TRAVEL = 0.32; // total vertical travel of the picture across the pane's full pass; keep it under OVERSCAN
const SCRUB = 0.8; // seconds the picture lags behind the scroll
const START = 'top bottom'; // pane's top meets the viewport's bottom edge: travel begins
const END = 'bottom top'; // pane's bottom leaves the viewport's top edge: travel ends
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
document.documentElement.style.setProperty('--overscan', `${OVERSCAN * 100}%`);

if (!reduced) {
  gsap.utils.toArray('.pane').forEach((pane) => {
    // Function-based values are re-read on refresh, so a resized pane keeps its slack.
    const half = () => (pane.offsetHeight * TRAVEL) / 2;
    gsap.fromTo(
      pane.querySelector('img'),
      { y: () => -half() },
      {
        y: () => half(),
        ease: 'none',
        scrollTrigger: { trigger: pane, start: START, end: END, scrub: SCRUB, invalidateOnRefresh: true },
      },
    );
  });
}
