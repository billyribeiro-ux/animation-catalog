/**
 * Radial CSS mask reveal scrubbed by scroll.
 * Drives custom properties (--r, --f) on a radial-gradient CSS mask-image while easing
 * the artwork scale down for optical depth.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the mask lags behind the scroll
const START_RADIUS = 20; // initial mask radius in %
const END_RADIUS = 145; // final mask radius in % (covers viewport corners)
const FEATHER = 11; // feathered edge width in %
// ---------------------------------------------------------------------------------------------

const maskEl = document.querySelector('[data-mask]');
const photo = document.querySelector('[data-photo]');
const pctEl = document.querySelector('[data-pct]');
const scaleEl = document.querySelector('[data-scale]');

const state = { radius: START_RADIUS, scale: 1.14 };

function render() {
  maskEl.style.setProperty('--r', `${state.radius.toFixed(1)}%`);
  maskEl.style.setProperty('--f', `${FEATHER}%`);
  photo.style.transform = `scale(${state.scale.toFixed(4)})`;
  pctEl.textContent = `IRIS ${Math.round(state.radius)}%`;
  scaleEl.textContent = `SCALE ${state.scale.toFixed(2)}×`;
}

render();

const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

tl.to(state, {
  radius: END_RADIUS,
  scale: 1,
  onUpdate: render,
}, 0);
