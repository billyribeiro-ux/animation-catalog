/**
 * Zoom-out crop reveal.
 *
 * The photograph begins tightly cropped at START_SCALE and offset toward a focal detail, then
 * smoothly pulls back to 1.0× full composition as scroll advances. A logarithmic power1.out
 * curve gives an even visual pullback rate across the scroll range.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the zoom pullback lags behind the scroll
const START_SCALE = 2.35; // initial tight-crop magnification
const END_SCALE = 1.0; // resting full-composition scale
const START_X_PERCENT = 5; // subtle horizontal focal offset during the tight crop
const START_Y_PERCENT = -6; // subtle vertical focal offset during the tight crop
const EASE = 'power1.out'; // slightly bowed curve so perceived magnification drops evenly
// ---------------------------------------------------------------------------------------------

const img = document.querySelector('[data-zoom-img]');
const scaleEl = document.querySelector('[data-scale]');
const lensEl = document.querySelector('[data-lens]');
const fill = document.querySelector('[data-fill]');

gsap.set(img, { scale: START_SCALE, xPercent: START_X_PERCENT, yPercent: START_Y_PERCENT });

const state = { scale: START_SCALE };

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: EASE },
  onUpdate() {
    const progress = timeline.progress();
    gsap.set(fill, { scaleX: progress });
    const current = state.scale;
    scaleEl.textContent = `${current.toFixed(2)}×`;
    const mm = Math.round(24 + ((current - END_SCALE) / (START_SCALE - END_SCALE)) * 61);
    const label = progress < 0.3 ? 'CROP' : progress < 0.85 ? 'PULLBACK' : 'FULL FRAME';
    lensEl.textContent = `${mm}MM ${label}`;
  },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline
  .to(img, { scale: END_SCALE, xPercent: 0, yPercent: 0, duration: 1 }, 0)
  .to(state, { scale: END_SCALE, duration: 1 }, 0);
