/**
 * Hero mask text split out.
 * Each headline line sits inside an overflow-hidden mask; scroll scrubs odd and even lines
 * apart in opposing directions while clipping them cleanly out of view.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the split lags behind scroll
const SHIFT_X = 24; // percent horizontal drift per line
const SHIFT_Y = 115; // percent vertical exit through each line mask
// ---------------------------------------------------------------------------------------------

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-hero-track]',
    start: 'top top',
    end: 'bottom top',
    scrub: SCRUB,
  },
});

timeline
  .to('[data-split-left]', { xPercent: -SHIFT_X, yPercent: -SHIFT_Y, duration: 0.75 }, 0)
  .to('[data-split-right]', { xPercent: SHIFT_X, yPercent: SHIFT_Y, duration: 0.75 }, 0)
  .to('[data-hero-foot]', { y: 40, opacity: 0, duration: 0.5 }, 0.05)
  .to('[data-meta]', { opacity: 0, duration: 0.4 }, 0.1);
