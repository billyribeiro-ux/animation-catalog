/**
 * Curtain slit headline reveal: three stacked display lines sit inside tightly clipped hairline
 * slit tracks and rise simultaneously into view with crisp deceleration as the page scrolls.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the reveal lags smoothly behind scroll
const START_Y_PERCENT = 94; // initial tucked offset below each hairline slit
const EASE = 'power4.out'; // crisp deceleration curve as lines settle onto their slits
// ---------------------------------------------------------------------------------------------

const lines = [...document.querySelectorAll('[data-slit]')];
const fill = document.querySelector('[data-fill]');
const readout = document.querySelector('[data-readout]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduced) {
  gsap.set(lines, { yPercent: 0, opacity: 1 });
  gsap.set(fill, { scaleX: 1 });
  readout.textContent = '100%';
} else {
  // Set starting tucked state before building the scrubbed timeline so scroll 0 renders cleanly.
  gsap.set(lines, { yPercent: START_Y_PERCENT, opacity: 0.45 });
  gsap.set(fill, { scaleX: 0 });

  const tl = gsap.timeline({
    defaults: { duration: 1 },
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        readout.textContent = `${String(Math.round(self.progress * 100)).padStart(3, '0')}%`;
        gsap.set(fill, { scaleX: self.progress });
      },
    },
  });

  // All three display lines rise simultaneously out of their hairline slits with crisp deceleration.
  tl.to(
    lines,
    {
      yPercent: 0,
      opacity: 1,
      ease: EASE,
      duration: 1,
    },
    0
  );
}
