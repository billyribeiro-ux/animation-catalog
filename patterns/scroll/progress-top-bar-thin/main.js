/**
 * Thin Top Scroll Progress Bar.
 *
 * Drives a hairline GPU-composited `scaleX` bar pinned flush to the top edge of the viewport
 * across the full document scroll range, paired with a compact percentage readout in the masthead.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.2; // seconds of smoothing on the bar fill
const BAR_HEIGHT_PX = 4; // hairline thickness of the top bar
// ---------------------------------------------------------------------------------------------

const bar = document.querySelector('[data-progress-bar]');
const pctEl = document.querySelector('[data-progress-pct]');

bar.parentElement.style.height = `${BAR_HEIGHT_PX}px`;

gsap.to(bar, {
  scaleX: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: document.documentElement,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      pctEl.textContent = `${Math.round(self.progress * 100)}%`;
    },
  },
});
