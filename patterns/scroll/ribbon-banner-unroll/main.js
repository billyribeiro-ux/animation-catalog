/**
 * Ribbon banner unroll: a geometric coiled paper cylinder sweeps horizontally across the
 * stage on scroll, shedding diameter as it unrolls a clipped headline banner behind it.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.55; // seconds the ribbon unroll lags behind scroll
const START_RATIO = 0.032; // fraction of banner already exposed at scroll 0
const END_RATIO = 0.96; // fraction exposed at scroll 1
const MIN_COIL_SCALE = 0.44; // cylinder horizontal scale when nearly unrolled
const CHAPTER_THRESHOLDS = [0, 0.34, 0.68]; // scroll points where each caption activates
// ---------------------------------------------------------------------------------------------

const deck = document.querySelector('[data-deck]');
const sheet = document.querySelector('[data-sheet]');
const shadow = document.querySelector('[data-shadow]');
const coil = document.querySelector('[data-coil]');
const coilFlutes = document.querySelector('[data-coil-flutes]');
const readout = document.querySelector('[data-readout]');
const chapters = [...document.querySelectorAll('[data-chapter]')];

const state = { progress: 0 };

function applyUnroll(p) {
  const ratio = START_RATIO + (END_RATIO - START_RATIO) * p;
  const deckWidth = deck.clientWidth || window.innerWidth * 0.9;
  const xPos = deckWidth * ratio;
  const coilScaleX = 1 - (1 - MIN_COIL_SCALE) * p;
  const rightInset = Math.max(0, (1 - ratio) * 100);

  gsap.set(sheet, { clipPath: `inset(0 ${rightInset.toFixed(3)}% 0 0)` });
  gsap.set(shadow, { scaleX: ratio });
  // Keep cylinder left tangent seated cleanly onto the clipped right edge of the banner.
  gsap.set(coil, { x: xPos - 10, yPercent: -50, scaleX: coilScaleX });

  // Shift specular highlight lines across the cylinder face as it rotates while unrolling.
  const fluteShift = Math.sin(p * Math.PI * 10) * 6;
  coilFlutes.setAttribute('transform', `translate(${fluteShift.toFixed(2)} 0)`);

  readout.textContent = `UNROLL ${String(Math.round(p * 100)).padStart(3, '0')}%`;

  chapters.forEach((chapter, index) => {
    const active = p >= CHAPTER_THRESHOLDS[index];
    chapter.classList.toggle('is-active', active);
  });
}

applyUnroll(0);

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate() {
      applyUnroll(state.progress);
    },
  },
});

timeline.to(state, {
  progress: 1,
  onUpdate: () => applyUnroll(state.progress),
}, 0);

window.addEventListener('resize', () => {
  applyUnroll(state.progress);
  ScrollTrigger.refresh();
});
