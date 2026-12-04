/**
 * Before/after curtain. One photograph, two treatments; the ungraded scan sits in an
 * overlay clipped at the curtain edge and the handle rides that same edge. A pointer drag
 * sets a target the curtain eases toward, so the edge feels weighted rather than glued to
 * the pointer, and the corner tags fade as their treatment runs out of room.
 */

// --- Tunables ---------------------------------------------------------------------------------
const START = 0.62; // curtain position on load, as a share of the stage width
const EDGE = 64; // pixels the curtain keeps from either side
const FOLLOW = 0.34; // how quickly the curtain chases the pointer while dragging
const SETTLE = 0.14; // chase speed after release, so the edge glides to rest
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');
const tagBefore = document.querySelector('[data-tag-before]');
const tagAfter = document.querySelector('[data-tag-after]');

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

let width = 1;
let current = 0;
let target = 0;
let dragging = false;
let pressX = 0;
let pressCurtain = 0;

function measure() {
  width = Math.max(1, stage.clientWidth);
  target = clamp(target || width * START, EDGE, width - EDGE);
}

function apply() {
  stage.style.setProperty('--curtain', `${current.toFixed(1)}px`);
  const share = current / width;
  if (readout) readout.textContent = String(Math.round(share * 100)).padStart(3, '0');
  // Each label fades once its treatment no longer has room to be read.
  tagBefore.style.opacity = clamp((current - 130) / 150, 0, 1).toFixed(2);
  tagAfter.style.opacity = clamp((width - current - 130) / 150, 0, 1).toFixed(2);
}

stage.addEventListener('pointerdown', (event) => {
  dragging = true;
  pressX = event.clientX;
  pressCurtain = target;
  stage.setPointerCapture(event.pointerId);
  stage.classList.add('is-dragging');
});

stage.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  target = clamp(pressCurtain + (event.clientX - pressX), EDGE, width - EDGE);
});

const release = () => {
  dragging = false;
  stage.classList.remove('is-dragging');
};
stage.addEventListener('pointerup', release);
stage.addEventListener('pointercancel', release);

measure();
current = target = width * START;
apply();

function frame() {
  const chase = dragging ? FOLLOW : SETTLE;
  current += (target - current) * chase;
  if (Math.abs(target - current) < 0.05) current = target;
  apply();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', measure);
