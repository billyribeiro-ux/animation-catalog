/**
 * Curtain Wipe Color Grade.
 *
 * A vertical wipe divider scrubs horizontally across a pinned dual-layer image plate using
 * CSS clip-path inset, revealing a vivid cinema color grade over a high-contrast monochrome
 * base while live DI suite telemetry interpolates in sync.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the divider lags behind scroll
const START_PCT = 10; // starting wipe position (%) so divider is visible at scroll 0
const END_PCT = 92; // final wipe position (%) so vivid grade dominates while divider stays framed
// ---------------------------------------------------------------------------------------------

const vivid = document.querySelector('[data-vivid]');
const divider = document.querySelector('[data-divider]');
const dividerTag = document.querySelector('[data-divider-tag]');
const wipePct = document.querySelector('[data-wipe-pct]');
const railFill = document.querySelector('[data-rail-fill]');
const satEl = document.querySelector('[data-sat]');
const tempEl = document.querySelector('[data-temp]');
const contEl = document.querySelector('[data-cont]');
const gammaEl = document.querySelector('[data-gamma]');

function render(progress) {
  const pct = START_PCT + (END_PCT - START_PCT) * progress;
  const rightInset = Math.max(0, 100 - pct);
  vivid.style.clipPath = `inset(0 ${rightInset.toFixed(2)}% 0 0)`;
  divider.style.left = `${pct.toFixed(2)}%`;

  const rounded = `${Math.round(pct)}%`;
  dividerTag.textContent = rounded;
  wipePct.textContent = rounded;

  gsap.set(railFill, { scaleX: progress });
  satEl.textContent = `+${String(Math.round(6 + 52 * progress)).padStart(2, '0')}`;
  tempEl.textContent = `+${String(Math.round(40 + 380 * progress)).padStart(3, '0')}K`;
  contEl.textContent = `+${String(Math.round(2 + 12 * progress)).padStart(2, '0')}`;
  gammaEl.textContent = (1 + 0.14 * progress).toFixed(2);
}

render(0);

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
      render(state.progress);
    },
  },
  0,
);
