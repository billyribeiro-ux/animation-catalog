/**
 * Chromatic split vertical: three additive RGB text plates separate cleanly along the vertical
 * axis through peak optical dispersion, then snap tightly back together into pure white lock.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the plate displacement lags behind scroll
const INITIAL_SPLIT = 8; // starting vertical offset in px at scroll 0
const PEAK_SPLIT = 38; // maximum vertical separation of R and B plates in px
const GREEN_DRIFT = 3; // subtle vertical counter-offset on the green plate at peak split
const LOCK_AT = 0.88; // progress fraction where the three plates snap into register
// ---------------------------------------------------------------------------------------------

const plateR = document.querySelector('[data-plate="r"]');
const plateG = document.querySelector('[data-plate="g"]');
const plateB = document.querySelector('[data-plate="b"]');
const deltaEl = document.querySelector('[data-delta]');
const lockEl = document.querySelector('[data-lock]');
const bracketsTL = document.querySelector('[data-bracket="tl"]');
const bracketsTR = document.querySelector('[data-bracket="tr"]');
const bracketsBL = document.querySelector('[data-bracket="bl"]');
const bracketsBR = document.querySelector('[data-bracket="br"]');

const state = { split: INITIAL_SPLIT, green: 0, tighten: 0 };

function applyPlates() {
  gsap.set(plateR, { y: -state.split });
  gsap.set(plateG, { y: state.green });
  gsap.set(plateB, { y: state.split });

  const inset = state.tighten * 36;
  gsap.set([bracketsTL, bracketsBL], { x: inset });
  gsap.set([bracketsTR, bracketsBR], { x: -inset });

  deltaEl.textContent = `ΔY ±${state.split.toFixed(1).padStart(4, '0')}PX`;
  const isLocked = state.split <= 0.35;
  lockEl.classList.toggle('locked', isLocked);
  if (isLocked) {
    lockEl.textContent = 'Phase 03 · Register Locked';
  } else if (state.split > 18) {
    lockEl.textContent = 'Phase 02 · Chromatic Split';
  } else {
    lockEl.textContent = 'Phase 01 · Input Signal';
  }
}

applyPlates();

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline
  .to(
    state,
    {
      split: PEAK_SPLIT,
      green: GREEN_DRIFT,
      tighten: -0.45,
      duration: 0.45,
      ease: 'power2.out',
      onUpdate: applyPlates,
    },
    0,
  )
  .to(
    state,
    {
      split: 0,
      green: 0,
      tighten: 1,
      duration: LOCK_AT - 0.45,
      ease: 'power3.inOut',
      onUpdate: applyPlates,
    },
    0.45,
  )
  .to(
    state,
    {
      split: 0,
      green: 0,
      tighten: 1,
      duration: 1 - LOCK_AT,
      onUpdate: applyPlates,
    },
    LOCK_AT,
  );
