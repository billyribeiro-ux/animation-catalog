/**
 * Morphing Serif Crossfade.
 * Two overlaid editorial serif headlines crossfade along opposing scale and blur curves
 * scrubbed by scroll so the transition reads like an optical rack-focus pull.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.75; // seconds the optical crossfade lags behind scroll
const MAX_BLUR_PX = 18; // peak Gaussian blur in pixels for the out-of-focus headline
const EXIT_SCALE = 0.86; // receding scale of the outgoing headline as it softens
const ENTER_SCALE = 1.16; // magnified starting scale of the incoming headline before snapping sharp
// ---------------------------------------------------------------------------------------------

const plateA = document.querySelector('[data-plate="a"]');
const plateB = document.querySelector('[data-plate="b"]');
const dial = document.querySelector('[data-dial]');
const needle = document.querySelector('[data-needle]');
const labelEl = document.querySelector('[data-plane-label]');
const readoutEl = document.querySelector('[data-focus-readout]');

const state = { t: 0 };

function applyOptics(progress) {
  // Smooth S-curve keeps both headlines visibly overlapping at the 50% optical crossover.
  const easeOut = Math.pow(progress, 1.15);
  const easeIn = Math.pow(1 - progress, 1.15);

  const opacityA = Math.max(0, 1 - progress * 1.18);
  const opacityB = Math.max(0, Math.min(1, (progress - 0.12) / 0.88));

  const scaleA = 1 + (EXIT_SCALE - 1) * easeOut;
  const scaleB = 1 + (ENTER_SCALE - 1) * easeIn;

  const blurA = MAX_BLUR_PX * Math.pow(progress, 1.35);
  const blurB = MAX_BLUR_PX * Math.pow(1 - progress, 1.35);

  plateA.style.opacity = opacityA.toFixed(3);
  plateA.style.transform = `scale(${scaleA.toFixed(4)})`;
  plateA.style.filter = `blur(${blurA.toFixed(2)}px)`;

  plateB.style.opacity = opacityB.toFixed(3);
  plateB.style.transform = `scale(${scaleB.toFixed(4)})`;
  plateB.style.filter = `blur(${blurB.toFixed(2)}px)`;

  const travel = Math.max(1, dial.clientWidth - 2);
  needle.style.transform = `translateX(${(progress * travel).toFixed(1)}px)`;

  if (progress < 0.25) {
    labelEl.textContent = 'PLANE A · 50MM';
  } else if (progress > 0.75) {
    labelEl.textContent = 'PLANE B · 85MM';
  } else {
    labelEl.textContent = 'OPTICAL CROSSOVER';
  }
  const activeBlur = Math.min(blurA, blurB);
  readoutEl.textContent = `BLUR ${activeBlur.toFixed(1)}PX`;
}

applyOptics(0);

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
    t: 1,
    onUpdate() {
      applyOptics(state.t);
    },
  },
  0
);

window.addEventListener('resize', () => applyOptics(state.t));
