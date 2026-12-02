/**
 * Soft mask wipe: a feathered gradient mask sweeps upward through a sticky paragraph. Scroll
 * progress is scrubbed into a CSS custom property that the mask-image gradient reads, so the
 * reveal has a soft, wide edge instead of a hard clip line.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the wipe lags behind the scroll
const FEATHER = 30; // softness of the mask edge, as a percent of the paragraph height
const HIDE = -FEATHER; // mask position where the paragraph is fully hidden
const SHOW = 100 + FEATHER; // mask position where it is fully shown
// ---------------------------------------------------------------------------------------------

const wipe = document.querySelector('[data-wipe]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const state = { progress: 0 };

const apply = () => {
  const position = HIDE + (SHOW - HIDE) * state.progress;
  wipe.style.setProperty('--wipe', position.toFixed(2) + '%');
  readout.textContent = String(Math.round(state.progress * 100)).padStart(3, '0') + '%';
  gsap.set(fill, { scaleX: state.progress });
};

gsap
  .timeline({
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  })
  .to(state, { progress: 1, ease: 'none', duration: 1, onUpdate: apply }, 0);

apply();
