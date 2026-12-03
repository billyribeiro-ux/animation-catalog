/**
 * Type Weight Scrub Axis.
 *
 * A pinned variable-font headline scrubs Mona Sans smoothly across its weight (200..900)
 * and width (88..116) axes directly from ScrollTrigger progress, paired with a live axis
 * ruler and optical tracking compensation.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the variable axis lags behind scroll
const MIN_WEIGHT = 200; // starting hairline weight
const MAX_WEIGHT = 900; // final heavy display weight
const MIN_WIDTH = 88; // starting condensed width percentage
const MAX_WIDTH = 116; // final expanded width percentage
const LINE_PHASE = 0.14; // slight phase offset between consecutive lines
// ---------------------------------------------------------------------------------------------

const headline = document.querySelector('[data-headline]');
const lines = [...document.querySelectorAll('[data-line]')];
const fill = document.querySelector('[data-fill]');
const needle = document.querySelector('[data-needle]');
const wghtSmall = document.querySelector('[data-wght-small]');
const wdthSmall = document.querySelector('[data-wdth-small]');
const wghtBig = document.querySelector('[data-wght-big]');
const gradeEl = document.querySelector('[data-grade]');
const tickEls = [...document.querySelectorAll('[data-stop]')];

const GRADES = [
  [280, 'Hairline'],
  [440, 'Light'],
  [560, 'Regular'],
  [690, 'SemiBold'],
  [820, 'Bold'],
  [999, 'Black'],
];

const clamp01 = (v) => Math.max(0, Math.min(1, v));

function applyProgress(progress) {
  const globalWeight = MIN_WEIGHT + (MAX_WEIGHT - MIN_WEIGHT) * progress;
  const globalWidth = MIN_WIDTH + (MAX_WIDTH - MIN_WIDTH) * progress;

  lines.forEach((line, index) => {
    const start = index * LINE_PHASE * 0.5;
    const span = 1 - (lines.length - 1) * LINE_PHASE * 0.5;
    const local = clamp01((progress - start) / span);
    const w = MIN_WEIGHT + (MAX_WEIGHT - MIN_WEIGHT) * local;
    const wd = MIN_WIDTH + (MAX_WIDTH - MIN_WIDTH) * local;
    line.style.fontVariationSettings = `'wght' ${w.toFixed(1)}, 'wdth' ${wd.toFixed(1)}`;
  });

  // Slight optical tracking tightening as strokes thicken.
  const tracking = -0.025 - progress * 0.025;
  headline.style.letterSpacing = `${tracking.toFixed(4)}em`;

  const wInt = Math.round(globalWeight);
  const wdInt = Math.round(globalWidth);
  wghtSmall.textContent = String(wInt);
  wdthSmall.textContent = `${wdInt}%`;
  wghtBig.textContent = String(wInt);
  gradeEl.textContent = GRADES.find(([max]) => wInt <= max)[1];

  gsap.set(fill, { scaleX: progress });
  needle.style.left = `${(progress * 100).toFixed(2)}%`;

  let closest = tickEls[0];
  let bestDist = Infinity;
  tickEls.forEach((el) => {
    const d = Math.abs(Number(el.dataset.stop) - wInt);
    if (d < bestDist) {
      bestDist = d;
      closest = el;
    }
    el.classList.remove('active');
  });
  closest.classList.add('active');
}

// Render initial hairline state synchronously before the timeline attaches.
applyProgress(0);

const state = { progress: 0 };

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(
  state,
  {
    progress: 1,
    ease: 'none',
    onUpdate() {
      applyProgress(state.progress);
    },
  },
  0,
);

document.fonts.ready.then(() => applyProgress(state.progress));
