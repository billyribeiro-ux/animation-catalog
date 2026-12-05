/**
 * Pinhole long exposure.
 *
 * A black veil with a feathered radial hole sits over the photograph; at rest only a tiny
 * glowing pinhole shows at centre. Clicking runs the exposure: the hole radius grows until it
 * clears the frame, a bloom flare flickers and gathers, the blurred long-exposure layer
 * dissolves into the sharp print, and an exposure readout counts fake seconds as the hole opens.
 */
import gsap from 'gsap';

gsap.ticker.lagSmoothing(0); // keep tweens on the wall clock under slow software rendering

// --- Tunables ---------------------------------------------------------------------------------
const PLATES = [
  '/assets/abstract-05.jpg',
  '/assets/abstract-01.jpg',
  '/assets/abstract-07.jpg',
];
const REST_RADIUS = 13; // px radius of the closed pinhole
const EXPOSE_TIME = 1.7; // seconds for the hole to clear the frame
const SOFT_TIME = 1.6; // seconds for the blurred layer to resolve sharp
const R_MARGIN = 1.2; // how far past the frame diagonal the hole must reach
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const veil = document.querySelector('[data-veil]');
const bloom = document.querySelector('[data-bloom]');
const softLayer = document.querySelector('[data-soft]');
const imgSoft = document.querySelector('[data-img-soft]');
const img = document.querySelector('[data-img]');
const expEl = document.querySelector('[data-exp]');

let open = false;
let busy = false;
let maxR = 800;
const state = { r: REST_RADIUS, blur: 1 };

PLATES.forEach((src) => {
  const img = new Image();
  img.src = src;
});

function syncVeil() {
  veil.style.setProperty('--r', state.r.toFixed(1));
  softLayer.style.opacity = state.blur.toFixed(3);
  expEl.textContent = `exp ${((state.r / maxR) * 24).toFixed(1)}s`;
}

function measure() {
  maxR = (Math.hypot(stage.clientWidth, stage.clientHeight) / 2) * R_MARGIN + REST_RADIUS;
  syncVeil();
}

function expose() {
  busy = true;
  open = true;
  const tl = gsap.timeline({
    onUpdate: syncVeil,
    onComplete() {
      busy = false;
    },
  });
  tl.to(bloom, { opacity: 0.45, duration: 0.07 }, 0.04)
    .to(bloom, { opacity: 0.12, duration: 0.06 }, 0.14)
    .to(bloom, { opacity: 0.9, duration: 0.09 }, 0.22)
    .to(state, { r: maxR, duration: EXPOSE_TIME, ease: 'power2.inOut' }, 0.1)
    .to(state, { blur: 0, duration: SOFT_TIME, ease: 'power1.inOut' }, 0.3)
    .to(bloom, { opacity: 0.14, duration: 0.9, ease: 'power2.inOut' }, 1.15);
}

function closeUp() {
  busy = true;
  open = false;
  const tl = gsap.timeline({
    onUpdate: syncVeil,
    onComplete() {
      busy = false;
    },
  });
  tl.to(bloom, { opacity: 0, duration: 0.4 }, 0)
    .to(state, { blur: 1, duration: 0.6, ease: 'power2.in' }, 0)
    .to(state, { r: REST_RADIUS, duration: 0.85, ease: 'power3.in' }, 0.1)
    .add(() => {
      const nextIdx = (PLATES.indexOf(img.getAttribute('src')) + 1) % PLATES.length;
      const src = PLATES[nextIdx];
      img.src = src;
      imgSoft.src = src;
    });
}

function advance() {
  if (busy) return;
  if (open) closeUp();
  else expose();
}

stage.addEventListener('click', advance);
window.addEventListener('resize', measure);
measure();
