/**
 * Sepia to vivid wipe bar.
 *
 * Two stacked copies of the same landscape sit in the stage: archival sepia underneath and
 * vivid color on top. Scroll sweeps a vertical hairline divider across the frame, updating
 * the vivid layer's right clip inset in lockstep.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the wipe lags behind the scroll
const START_PCT = 12; // initial divider position in %
const END_PCT = 88; // final divider position in %
// ---------------------------------------------------------------------------------------------

const vivid = document.querySelector('[data-vivid]');
const divider = document.querySelector('[data-divider]');
const pctOut = document.querySelector('[data-pct]');
const state = { pct: START_PCT };

function apply(pct) {
  const rightInset = Math.max(0, 100 - pct);
  vivid.style.clipPath = `inset(0 ${rightInset.toFixed(2)}% 0 0)`;
  divider.style.left = `${pct.toFixed(2)}%`;
  pctOut.textContent = `${String(Math.round(pct)).padStart(2, '0')}%`;
}

apply(START_PCT);

gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
}).to(state, {
  pct: END_PCT,
  duration: 1,
  ease: 'none',
  onUpdate: () => apply(state.pct),
});
