/**
 * Before/after divider sweep. Two copies of the same scan sit stacked — the raw negative
 * on top, clipped to the left of the divider, the graded print beneath. The toggle eases
 * the divider across the whole frame; the handle drags it by hand for fine comparison.
 * Both are the same picture, so the sweep reads as one photograph being re-graded.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.0; // seconds for the sweep in either direction
const EASE = 'power3.inOut';
const REST_BEFORE = 88; // divider position (%) showing mostly the raw scan
const REST_AFTER = 12; // divider position (%) after sweeping to the grade
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const before = document.querySelector('[data-before]');
const divider = document.querySelector('[data-divider]');
const readout = document.querySelector('[data-readout]');
const label = document.querySelector('[data-toggle-label]');
const toggle = document.querySelector('[data-toggle]');
const split = { v: REST_BEFORE };

function apply() {
  before.style.clipPath = `inset(0 ${100 - split.v}% 0 0)`;
  divider.style.left = `${split.v}%`;
  readout.textContent = String(Math.round(split.v));
}

let graded = false;
function syncLabel() {
  label.textContent = graded ? 'Back to the raw scan' : 'Sweep to the grade';
}
toggle.addEventListener('click', () => {
  graded = !graded;
  syncLabel();
  gsap.to(split, { v: graded ? REST_AFTER : REST_BEFORE, duration: DURATION, ease: EASE, overwrite: true, onUpdate: apply });
});

const drag = { on: false };
divider.addEventListener('pointerdown', (e) => {
  drag.on = true;
  divider.setPointerCapture(e.pointerId);
  gsap.killTweensOf(split);
});
divider.addEventListener('pointermove', (e) => {
  if (!drag.on) return;
  const r = stage.getBoundingClientRect();
  split.v = Math.max(2, Math.min(98, ((e.clientX - r.left) / r.width) * 100));
  apply();
});
divider.addEventListener('pointerup', () => {
  drag.on = false;
  graded = split.v < 50;
  syncLabel();
});

apply();
