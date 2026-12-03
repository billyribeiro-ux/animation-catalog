/**
 * Stacked glass plates shift.
 *
 * Three translucent copies of a photograph start offset along diagonal axes and glide into
 * tight center registration as scroll progresses, increasing opacity as they lock together.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the registration lags behind the scroll
const SPREAD_X = 110; // px horizontal offset of outer plates at scroll 0
const SPREAD_Y = 58; // px vertical offset of outer plates at scroll 0
// ---------------------------------------------------------------------------------------------

const back = document.querySelector('[data-plate="back"]');
const mid = document.querySelector('[data-plate="mid"]');
const front = document.querySelector('[data-plate="front"]');
const offsetOut = document.querySelector('[data-offset]');
const state = { progress: 0 };

gsap.set(back, { x: -SPREAD_X, y: -SPREAD_Y, rotation: -3.5, opacity: 0.45 });
gsap.set(mid, { x: SPREAD_X * 0.65, y: SPREAD_Y * 0.55, rotation: 2.2, opacity: 0.65 });
gsap.set(front, { x: -SPREAD_X * 0.25, y: SPREAD_Y * 0.85, rotation: -1.2, opacity: 0.88 });

const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'power2.inOut' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

tl.to(back, { x: 0, y: 0, rotation: 0, opacity: 1 }, 0)
  .to(mid, { x: 0, y: 0, rotation: 0, opacity: 1 }, 0)
  .to(front, { x: 0, y: 0, rotation: 0, opacity: 1 }, 0)
  .to(
    state,
    {
      progress: 1,
      ease: 'none',
      onUpdate() {
        const px = Math.round((1 - state.progress) * SPREAD_X);
        offsetOut.textContent = px <= 1 ? 'REGISTERED' : `${px}px`;
      },
    },
    0
  );
