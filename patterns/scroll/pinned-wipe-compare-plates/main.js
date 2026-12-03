/**
 * Pinned vertical wipe comparing two registered photographic plates.
 *
 * A single scrubbed ScrollTrigger timeline drives both the top-plate clip-path and the
 * luminous divider line down the pinned frame, keeping ruler ticks and readouts in sync.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.75; // seconds the wipe plane lags behind the scroll
const START_OFFSET = 6; // initial percentage revealed so the wipe seam is immediately readable
const END_OFFSET = 96; // final percentage revealed at the bottom of the scroll track
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-frame]');
const revealPlate = document.querySelector('[data-reveal]');
const wipeLine = document.querySelector('[data-line]');
const readout = document.querySelector('[data-readout]');
const badge = document.querySelector('[data-badge]');
const phase = document.querySelector('[data-phase]');
const labelA = document.querySelector('[data-label-a]');
const labelB = document.querySelector('[data-label-b]');
const ticks = [...document.querySelectorAll('[data-ruler] .tick')];

const state = { percent: START_OFFSET };

function applyWipe(percent) {
  const clamped = Math.max(0, Math.min(100, percent));
  const bottomInset = 100 - clamped;
  const frameHeight = frame.clientHeight || 1;
  const lineY = (clamped / 100) * frameHeight;

  gsap.set(revealPlate, { clipPath: `inset(0% 0% ${bottomInset.toFixed(3)}% 0%)` });
  gsap.set(wipeLine, { y: lineY });

  const rounded = Math.round(clamped);
  readout.textContent = `${String(rounded).padStart(3, '0')}%`;
  badge.textContent = `${String(rounded).padStart(2, '0')}%`;

  if (clamped < 35) {
    phase.textContent = 'Plate I · Daylight';
  } else if (clamped < 75) {
    phase.textContent = 'Split · Optical / Depth';
  } else {
    phase.textContent = 'Plate II · Depth Relief';
  }

  labelA.classList.toggle('is-active', clamped < 50);
  labelB.classList.toggle('is-active', clamped >= 50);

  ticks.forEach((tick, index) => {
    const threshold = (index / (ticks.length - 1)) * 100;
    tick.classList.toggle('is-passed', clamped >= threshold - 2);
  });
}

applyWipe(START_OFFSET);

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
    percent: END_OFFSET,
    onUpdate: () => applyWipe(state.percent),
  },
  0
);

window.addEventListener('resize', () => {
  applyWipe(state.percent);
  ScrollTrigger.refresh();
});
