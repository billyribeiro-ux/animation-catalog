/**
 * Dual marquee cross-scroll: two opposing horizontal bands of oversized bold sans-serif
 * typography accelerate in opposite directions as vertical scroll scrubs the stage.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the horizontal bands lag behind vertical scroll
const TRAVEL_PERCENT = 36; // percent of band width traveled in each opposing direction
const ACCEL_POWER = 1.45; // exponent > 1 accelerates displacement smoothly down the scroll track
const SKEW_MAX = 6; // subtle directional skew degrees added as bands accelerate
// ---------------------------------------------------------------------------------------------

const topBand = document.querySelector('[data-band-top]');
const bottomBand = document.querySelector('[data-band-bottom]');
const meterA = document.querySelector('[data-meter-a]');
const meterB = document.querySelector('[data-meter-b]');
const deltaEl = document.querySelector('[data-delta]');
const rateEl = document.querySelector('[data-rate]');

function renderBands(progress) {
  // Nonlinear acceleration curve so motion visibly builds momentum across scroll.
  const eased = Math.pow(progress, ACCEL_POWER);
  const topX = -2 - eased * TRAVEL_PERCENT;
  const bottomX = -(2 + TRAVEL_PERCENT) + eased * TRAVEL_PERCENT;
  const speedFactor = 1 + progress * 1.4;
  const skew = progress * SKEW_MAX;

  gsap.set(topBand, { xPercent: topX, skewX: -skew });
  gsap.set(bottomBand, { xPercent: bottomX, skewX: skew });
  gsap.set(meterA, { scaleX: 0.14 + progress * 0.86 });
  gsap.set(meterB, { scaleX: 0.14 + progress * 0.86 });

  const px = Math.round(eased * 1420);
  deltaEl.textContent = `DISPLACEMENT ±${String(px).padStart(4, '0')} PX`;
  rateEl.textContent = `VELOCITY MULTIPLIER ${speedFactor.toFixed(2)}×`;
}

renderBands(0);

const motion = { progress: 0 };
gsap.to(motion, {
  progress: 1,
  ease: 'none',
  duration: 1,
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate() {
    renderBands(motion.progress);
  },
});
