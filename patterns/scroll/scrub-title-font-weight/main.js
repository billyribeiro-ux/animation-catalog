/**
 * Scrubbed variable font-weight ramp.
 *
 * Maps scroll progress smoothly across Mona Sans's continuous weight axis (200 to 900) while
 * subtly tightening letter-spacing and moving an axis ruler needle, turning a hero title into a
 * live typographic specimen.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the weight interpolation lags behind scroll
const MIN_WEIGHT = 200; // starting Mona Sans weight (ExtraLight)
const MAX_WEIGHT = 900; // ending Mona Sans weight (Black)
const START_TRACKING = 0.015; // letter-spacing (em) at minimum weight
const END_TRACKING = -0.042; // tighter letter-spacing (em) at maximum weight
// ---------------------------------------------------------------------------------------------

const title = document.querySelector('[data-title]');
const axisEl = document.querySelector('[data-axis]');
const numEl = document.querySelector('[data-num]');
const nameEl = document.querySelector('[data-name]');
const needle = document.querySelector('[data-needle]');

const WEIGHT_NAMES = [
  [250, 'ExtraLight'],
  [350, 'Light'],
  [450, 'Regular'],
  [550, 'Medium'],
  [650, 'SemiBold'],
  [750, 'Bold'],
  [850, 'ExtraBold'],
  [999, 'Black'],
];

function labelForWeight(w) {
  for (const [limit, label] of WEIGHT_NAMES) {
    if (w < limit) return label;
  }
  return 'Black';
}

const state = { t: 0 };

function apply(progress) {
  const weight = Math.round(MIN_WEIGHT + (MAX_WEIGHT - MIN_WEIGHT) * progress);
  const tracking = START_TRACKING + (END_TRACKING - START_TRACKING) * progress;
  title.style.fontWeight = String(weight);
  title.style.fontVariationSettings = `'wght' ${weight}, 'wdth' 112`;
  title.style.letterSpacing = `${tracking.toFixed(4)}em`;
  axisEl.textContent = `font-variation-settings: 'wght' ${weight}`;
  numEl.textContent = String(weight);
  nameEl.textContent = labelForWeight(weight);
  needle.style.left = `${(progress * 100).toFixed(2)}%`;
}

// Render exact starting state immediately before ScrollTrigger builds.
apply(0);

gsap.to(state, {
  t: 1,
  ease: 'none',
  onUpdate() {
    apply(state.t);
  },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
