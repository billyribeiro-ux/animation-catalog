/**
 * Counter-scroll Y-direction parallax inside a frame.
 *
 * The image is pre-sized taller than its overflow-hidden window (148% height, -24% top) and
 * translates purely along the Y axis from -TRAVEL_PERCENT to +TRAVEL_PERCENT as scroll moves
 * downward, opposing the upward movement of the scrolling narrative column.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the vertical image translation lags behind the scroll
const TRAVEL_PERCENT = 15; // vertical yPercent range (-TRAVEL to +TRAVEL, within 24% frame bleed)
// ---------------------------------------------------------------------------------------------

const img = document.querySelector('[data-parallax-y]');
const dot = document.querySelector('[data-axis-dot]');
const readout = document.querySelector('[data-y-readout]');

gsap.set(img, { yPercent: -TRAVEL_PERCENT });
gsap.set(dot, { top: '0%' });

const state = { y: -TRAVEL_PERCENT };

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  onUpdate() {
    const progress = timeline.progress();
    gsap.set(dot, { top: `${(progress * 100).toFixed(2)}%` });
    const sign = state.y >= 0 ? '+' : '-';
    readout.textContent = `${sign}${Math.abs(state.y).toFixed(1)}%`;
  },
  scrollTrigger: {
    trigger: '[data-band]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline
  .to(img, { yPercent: TRAVEL_PERCENT, duration: 1 }, 0)
  .to(state, { y: TRAVEL_PERCENT, duration: 1 }, 0);
