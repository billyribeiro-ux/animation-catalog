/**
 * Tilt scroll: each line of display type is tipped in perspective by its own travel through
 * the viewport. It rises from the bottom edge lying back, stands upright as it passes the
 * middle, and tips forward again as it leaves at the top. Scroll scrubs the whole move.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const PERSPECTIVE = 1000; // px of the per-line perspective
const TILT_IN = 64; // degrees a line lies back as it enters from the bottom
const TILT_OUT = 42; // degrees a line tips forward as it leaves at the top
const SETTLE = 0.82; // scale a line starts at, growing to 1 as it stands up
const FLAT_AT = 0.52; // share of the travel at which the line is upright
const SCRUB = 0.6; // seconds the tilt lags behind the scroll
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const lines = document.querySelectorAll('[data-tilt]');

if (!reduced) {
  gsap.set(lines, { transformPerspective: PERSPECTIVE, transformOrigin: '50% 100%' });
  lines.forEach((line) => {
    gsap
      .timeline({
        scrollTrigger: { trigger: line, start: 'top bottom', end: 'bottom top', scrub: SCRUB },
      })
      .fromTo(
        line,
        { rotateX: TILT_IN, scale: SETTLE, opacity: 0 },
        { rotateX: 0, scale: 1, opacity: 1, ease: 'none', duration: FLAT_AT },
      )
      // Past the middle the line pivots on its top edge instead of its base.
      .set(line, { transformOrigin: '50% 0%' })
      .to(line, { rotateX: -TILT_OUT, ease: 'power1.in', duration: 1 - FLAT_AT }, FLAT_AT);
  });
}
