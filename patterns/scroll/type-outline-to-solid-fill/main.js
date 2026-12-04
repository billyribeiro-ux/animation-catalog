/**
 * Outline-to-solid display type, filled from the baseline upward by scroll.
 *
 * Every display line is stacked twice in one grid cell: a stroked, transparent ghost and a
 * solid copy clipped with an inset that starts at 100% from the top, so nothing shows. A
 * scrubbed timeline lowers each solid copy's top inset to 0%, which fills the letterforms
 * from the bottom up, one line after another, while a meter reports the ink level.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const FILL_DURATION = 0.4; // timeline seconds one line takes to fill
const LINE_STEP = 0.2; // timeline seconds between the starts of successive lines
const SCRUB = 0.6; // seconds the ink lags behind the scroll
// ---------------------------------------------------------------------------------------------

const solids = Array.from(document.querySelectorAll('[data-solid]'));
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const CLOSED = 'inset(100% 0% 0% 0%)';
const OPEN = 'inset(0% 0% 0% 0%)';
const TOTAL = FILL_DURATION + LINE_STEP * (solids.length - 1);

// The gate starts shut: identical format strings on both ends so the clip interpolates.
gsap.set(solids, { clipPath: CLOSED });

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = gsap.utils.clamp(0, 1, self.progress / TOTAL);
      readout.textContent = String(Math.round(p * 100)).padStart(3, '0');
      gsap.set(fill, { scaleX: p });
    },
  },
});

solids.forEach((solid, index) => {
  timeline.to(solid, { clipPath: OPEN, duration: FILL_DURATION }, index * LINE_STEP);
});
