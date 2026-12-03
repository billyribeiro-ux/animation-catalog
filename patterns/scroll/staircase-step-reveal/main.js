/**
 * Staircase step reveal: six full-width editorial bands enter from alternating left and right
 * edges in rising order (bottom step 01 to top step 06) on a single scrubbed timeline.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the bands lag behind scroll
const BAND_DURATION = 0.28; // normalized timeline duration for each band's slide-in
const OVERLAP = 0.42; // fraction of duration overlapping the previous band
// ---------------------------------------------------------------------------------------------

const statusEl = document.querySelector('[data-status]');
const introEl = document.querySelector('[data-intro]');
// Order from bottom step (01) to top step (06) so the staircase climbs upward.
const steps = gsap.utils
  .toArray('[data-step]')
  .sort((a, b) => Number(a.dataset.step) - Number(b.dataset.step));

// Step 01 starts grounded on screen; steps 02–06 start tucked off their alternating edges.
steps.forEach((el, index) => {
  if (index === 0) {
    gsap.set(el, { xPercent: 0 });
  } else {
    const dir = el.dataset.from === 'right' ? 102 : -102;
    gsap.set(el, { xPercent: dir });
  }
});
gsap.set(introEl, { autoAlpha: 1, y: 0 });

const risingSteps = steps.slice(1);
const stride = (1 - BAND_DURATION) / Math.max(1, risingSteps.length - 1);

const tl = gsap.timeline({
  defaults: { ease: 'power2.out' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const active = Math.min(steps.length, 1 + Math.round(self.progress * (steps.length - 1)));
      statusEl.textContent = `STEP 0${active} / 0${steps.length}`;
    },
  },
});

risingSteps.forEach((el, idx) => {
  const start = Math.max(0, idx * stride - (idx > 0 ? BAND_DURATION * OVERLAP * 0.15 : 0));
  const clampedStart = Math.min(1 - BAND_DURATION, start);
  tl.to(el, { xPercent: 0, duration: BAND_DURATION }, clampedStart);
});

// Quietly fade the upper intro copy just before the top two bands arrive over it.
tl.to(introEl, { autoAlpha: 0, y: -14, duration: 0.2, ease: 'power1.in' }, 0.56);
