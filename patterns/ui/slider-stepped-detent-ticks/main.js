/**
 * Stepped detent slider.
 *
 * The handle never rests between ticks: while the pointer moves, the nearest of eleven steps
 * wins and the handle springs onto it with a short elastic ease, the value bubble pops, the
 * active tick lights up, and the photo's grade (contrast and saturation) answers the step so
 * the snap is felt, not just seen.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STEPS = 10; // highest detent; the slider runs 0..STEPS
const START_STEP = 2; // detent the handle sits on when the page opens
const THUMB_INSET = 18; // px kept free at each end so the handle never leaves the rail
const SPRING_DURATION = 0.55; // seconds of the elastic snap
const SPRING_EASE = 'elastic.out(1.05, 0.58)';
const FILTER_CONTRAST = 0.055; // contrast added per step on the preview
const FILTER_SATURATE = 0.04; // saturation added per step on the preview
// ---------------------------------------------------------------------------------------------

const slider = document.querySelector('[data-slider]');
const thumb = document.querySelector('[data-thumb]');
const bubbleSlot = document.querySelector('[data-bubble]');
const bubble = bubbleSlot.querySelector('.bubble');
const ticksWrap = document.querySelector('[data-ticks]');
const trackFill = document.querySelector('[data-fill]');
const readout = document.querySelector('[data-readout]');
const preview = document.querySelector('[data-preview]');

let width = 1;
let step = START_STEP;

const ticks = [];
for (let i = 0; i <= STEPS; i++) {
  const tick = document.createElement('div');
  tick.className = 'tick';
  if (i % 2 === 0) tick.innerHTML = `<b>${i}</b>`;
  ticksWrap.appendChild(tick);
  ticks.push(tick);
}

const xFor = (value) => THUMB_INSET + (value / STEPS) * Math.max(1, width - THUMB_INSET * 2);

function renderFilter() {
  preview.style.filter = `contrast(${(1 + step * FILTER_CONTRAST).toFixed(3)}) saturate(${(
    1 +
    step * FILTER_SATURATE
  ).toFixed(3)})`;
}

function layout() {
  width = Math.max(1, slider.clientWidth);
  ticks.forEach((tick, i) => {
    tick.style.left = `${xFor(i)}px`;
  });
  gsap.set(thumb, { x: xFor(step) });
  gsap.set(bubbleSlot, { x: xFor(step) });
  gsap.set(trackFill, { width: Math.max(0, xFor(step) - THUMB_INSET) });
  renderFilter();
}

function setStep(next, pop) {
  next = gsap.utils.clamp(0, STEPS, Math.round(next));
  const changed = next !== step;
  step = next;
  const x = xFor(step);
  gsap.to(thumb, { x, duration: SPRING_DURATION, ease: SPRING_EASE, overwrite: true });
  gsap.to(bubbleSlot, { x, duration: SPRING_DURATION, ease: SPRING_EASE, overwrite: true });
  gsap.to(trackFill, { width: Math.max(0, x - THUMB_INSET), duration: 0.3, ease: 'power2.out', overwrite: true });
  readout.textContent = String(step);
  bubble.textContent = String(step);
  ticks.forEach((tick, i) => tick.classList.toggle('on', i === step));
  if (changed && pop) {
    gsap.fromTo(bubble, { scale: 1.3 }, { scale: 1, duration: 0.45, ease: 'back.out(2.6)', overwrite: 'auto' });
  }
}

const fracFromPointer = (event) => {
  const rect = slider.getBoundingClientRect();
  return gsap.utils.clamp(0, 1, (event.clientX - rect.left) / Math.max(1, rect.width));
};

thumb.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  const move = (ev) => setStep(fracFromPointer(ev) * STEPS, true);
  const up = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
});

window.addEventListener('resize', layout);
layout();
setStep(START_STEP, false);
