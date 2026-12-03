/**
 * Duotone thermal sweep: a luminous horizontal calibration beam sweeps vertically down a
 * dark portrait on scroll, wiping smoothly between indigo duotone and vivid color.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const START_PCT = 16; // starting vertical position of the horizontal calibration beam (%)
const END_PCT = 88; // ending vertical position of the horizontal calibration beam (%)
const SCRUB = 0.8; // seconds the calibration sweep lags behind scroll
// ---------------------------------------------------------------------------------------------

const portrait = document.querySelector('[data-portrait]');
const beam = document.querySelector('[data-beam]');
const yTag = document.querySelector('[data-y]');
const scanEl = document.querySelector('[data-scan]');
const profileEl = document.querySelector('[data-profile]');

const state = { pct: START_PCT };

function applySweep(pct) {
  const value = `${pct.toFixed(2)}%`;
  portrait.style.setProperty('--sweep', value);
  beam.style.top = value;
  const rounded = Math.round(pct);
  yTag.textContent = `${rounded}%`;
  scanEl.textContent = `${pct.toFixed(1).padStart(5, '0')}%`;
  profileEl.textContent = pct >= 55 ? `VIVID ${rounded}%` : `INDIGO ${100 - rounded}%`;
}

applySweep(START_PCT);

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(state, {
  pct: END_PCT,
  duration: 1,
  ease: 'none',
  onUpdate: () => applySweep(state.pct),
}, 0);
