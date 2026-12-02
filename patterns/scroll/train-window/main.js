/**
 * Train window: stacked scenery layers translate left at their own speed while the page
 * scrolls, so the far ridge crawls and the telegraph poles whip past the glass. A kilometre
 * readout counts the distance covered. Layer speeds live in the data-speed attributes.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SPAN = 0.95;      // travel of a speed-1 layer, as a fraction of the window width
const KM_START = 118.4; // kilometres shown at the top of the page
const KM_END = 214.6;   // kilometres shown at the bottom
const SCRUB = 0.9;      // seconds the scenery lags behind the scroll
const POLES = 12;       // telegraph poles spread across the 300%-wide layer
const BRUSH = 12;       // blurred foreground bushes across the 400%-wide layer
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('.frame');
const km = document.querySelector('[data-km]');
const layers = [...document.querySelectorAll('[data-speed]')].map((el) => ({
  el,
  speed: Number(el.dataset.speed),
}));
let span = 0;
let current = 0;

const poles = document.querySelector('[data-poles]');
for (let i = 0; i < POLES; i++) {
  const pole = document.createElement('i');
  pole.className = 'pole';
  pole.style.left = `${2.5 + i * 25}%`;
  pole.style.height = `${i % 2 ? 56 : 63}%`;
  poles.appendChild(pole);
}

const brush = document.querySelector('[data-brush]');
for (let i = 0; i < BRUSH; i++) {
  const bush = document.createElement('i');
  bush.className = 'bush';
  bush.style.left = `${-3 + i * 30 + (i % 3) * 6}%`;
  bush.style.width = `${18 + (i % 4) * 3}%`;
  bush.style.height = `${34 + (i % 3) * 7}%`;
  brush.appendChild(bush);
}

function layout() {
  span = frame.clientWidth * SPAN;
}

function render(p) {
  current = p;
  layers.forEach(({ el, speed }) => {
    el.style.transform = `translate3d(${(-p * span * speed).toFixed(1)}px, 0, 0)`;
  });
  km.textContent = (KM_START + (KM_END - KM_START) * p).toFixed(1);
}

const state = { p: 0 };
gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
}).to(state, { p: 1, ease: 'none', duration: 1, onUpdate: () => render(state.p) }, 0);

layout();
render(0);
window.addEventListener('resize', () => {
  layout();
  render(current);
});
