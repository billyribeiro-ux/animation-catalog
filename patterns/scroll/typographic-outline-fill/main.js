/**
 * Typographic Outline Fill.
 * Stacked hollow display lines fill left-to-right with solid ink via scrubbed clip-path
 * sweeps as scroll progresses through the pinned section.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the ink fill lags behind scroll
const OVERLAP = 0.04; // fraction of timeline overlap between consecutive lines
// ---------------------------------------------------------------------------------------------

const fills = gsap.utils.toArray('[data-fill-text]');
const meter = document.querySelector('[data-meter]');
const readout = document.querySelector('[data-readout]');

gsap.set(fills, { clipPath: 'inset(0 100% 0 0)' });

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      gsap.set(meter, { scaleX: self.progress });
      readout.textContent = `${String(Math.round(self.progress * 100)).padStart(3, '0')}% INKED`;
    },
  },
});

const count = fills.length;
const step = (1 - OVERLAP) / count;
const duration = step + OVERLAP;

fills.forEach((el, index) => {
  timeline.to(
    el,
    {
      clipPath: 'inset(0 0% 0 0)',
      duration,
      ease: 'none',
    },
    index * step
  );
});
