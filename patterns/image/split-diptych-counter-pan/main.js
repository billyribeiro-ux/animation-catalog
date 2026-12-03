/**
 * Split diptych counter pan: splits one continuous composition across twin gallery frames
 * and pans the left and right halves vertically in opposite directions on scroll, passing
 * through exact seam alignment at midpoint.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9; // seconds the twin pans lag behind scroll
const MAX_PAN_PERCENT = 15; // peak opposing vertical travel (% of oversized image height)
// ---------------------------------------------------------------------------------------------

const leftLayer = document.querySelector('[data-left]');
const rightLayer = document.querySelector('[data-right]');
const leftReadout = document.querySelector('[data-left-readout]');
const rightReadout = document.querySelector('[data-right-readout]');
const alignEl = document.querySelector('[data-align]');

const state = { progress: 0 };

function apply(raw) {
  const p = Math.max(0, Math.min(1, raw));
  // -1 at top -> 0 at center seam lock -> +1 at bottom
  const signed = p * 2 - 1;
  const leftY = -signed * MAX_PAN_PERCENT;
  const rightY = signed * MAX_PAN_PERCENT;

  leftLayer.style.transform = `translate3d(0, ${leftY.toFixed(3)}%, 0)`;
  rightLayer.style.transform = `translate3d(0, ${rightY.toFixed(3)}%, 0)`;

  const fmt = (v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}%`;
  leftReadout.textContent = fmt(leftY);
  rightReadout.textContent = fmt(rightY);
  alignEl.textContent = Math.abs(signed) < 0.14 ? 'SEAM ALIGNED' : 'COUNTER PAN ACTIVE';
}

gsap.set(leftLayer, { yPercent: MAX_PAN_PERCENT });
gsap.set(rightLayer, { yPercent: -MAX_PAN_PERCENT });
apply(0);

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
    onUpdate: () => apply(state.progress),
  },
  0
);
