/**
 * Curtain accent rail wipe transition (right-to-left).
 *
 * A sleek dark curtain bordered by a glowing 2px leading cyan rail sweeps smoothly from
 * right to left across the viewport, swaps the underlying view at peak coverage, and
 * clears off the left edge with a matching luminous trailing rail to reveal the next view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP_IN = 0.78; // seconds for the curtain to sweep right-to-left into full coverage
const HOLD = 0.06; // brief beat at full coverage while the underlying views swap
const SWEEP_OUT = 0.78; // seconds for the curtain to clear off the left edge
const EASE_IN = 'power1.inOut';
const EASE_OUT = 'power1.inOut';
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const curtain = document.querySelector('[data-curtain]');
const trigger = document.querySelector('[data-transition-trigger]');
const btnLabel = document.querySelector('[data-btn-label]');
const modeLabel = document.querySelector('[data-mode]');

gsap.set(curtain, { xPercent: 104 });

let activeIndex = 0;
let animating = false;

function swapView(nextIndex) {
  views[activeIndex].classList.remove('is-active');
  views[nextIndex].classList.add('is-active');
  activeIndex = nextIndex;
  modeLabel.textContent = activeIndex === 0 ? 'Channel 01 — Daylight' : 'Channel 02 — Darkroom';
  btnLabel.textContent = activeIndex === 0 ? '← Engage Darkroom' : '← Return to Daylight';
  trigger.classList.toggle('is-night', activeIndex === 1);
}

function wipe() {
  if (animating) return;
  animating = true;
  const nextIndex = (activeIndex + 1) % views.length;

  gsap.set(curtain, { xPercent: 104 });

  const tl = gsap.timeline({
    onComplete() {
      gsap.set(curtain, { xPercent: 104 });
      animating = false;
    },
  });

  tl.to(curtain, { xPercent: 0, duration: SWEEP_IN, ease: EASE_IN }, 0)
    .call(() => swapView(nextIndex), null, SWEEP_IN + HOLD * 0.5)
    .to(curtain, { xPercent: -104, duration: SWEEP_OUT, ease: EASE_OUT }, SWEEP_IN + HOLD);
}

trigger.addEventListener('click', wipe);
