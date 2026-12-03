/**
 * Kinetic Quote Split.
 *
 * A centered two-part editorial pull-quote sits sealed along its horizontal baseline at
 * scroll 0. Scrubbing scroll parts the upper and lower halves symmetrically to reveal a
 * framed author attribution plate centered in the newly opened aperture.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the split lags behind scroll
const SPLIT_DISTANCE = 104; // pixels each half travels away from the center baseline
const PLATE_REVEAL_START = 0.12; // scroll progress when the attribution plate begins emerging
const PLATE_REVEAL_SPAN = 0.72; // normalized duration for the plate to fully open
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const topHalf = document.querySelector('[data-top]');
const bottomHalf = document.querySelector('[data-bottom]');
const plate = document.querySelector('[data-plate]');
const fill = document.querySelector('[data-fill]');
const gapEl = document.querySelector('[data-gap]');
const pctEl = document.querySelector('[data-pct]');

// Establish closed resting states outside the timeline so scroll 0 renders flush.
gsap.set(topHalf, { y: 0 });
gsap.set(bottomHalf, { y: 0 });
gsap.set(plate, {
  opacity: 0,
  scale: 0.9,
  clipPath: 'inset(50% 0% 50% 0%)',
});

const timeline = gsap.timeline({
  defaults: { ease: EASE },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      gsap.set(fill, { scaleX: p });
      pctEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
      gapEl.textContent = `${String(Math.round(p * SPLIT_DISTANCE * 2)).padStart(3, '0')} PX`;
    },
  },
});

timeline
  .to(topHalf, { y: -SPLIT_DISTANCE, duration: 1 }, 0)
  .to(bottomHalf, { y: SPLIT_DISTANCE, duration: 1 }, 0)
  .to(
    plate,
    {
      opacity: 1,
      scale: 1,
      clipPath: 'inset(0% 0% 0% 0%)',
      duration: PLATE_REVEAL_SPAN,
      ease: 'power2.out',
    },
    PLATE_REVEAL_START,
  );
