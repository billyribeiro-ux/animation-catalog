/**
 * Horizontal drag wipe: a rail across a framed plate pair. Pressing anywhere grabs the rail;
 * dragging down pulls the alternate photograph over the main one, top-to-bottom. The rail
 * position drives a clip-path on the top layer and a reveal readout.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPLIT_START = 0.5; // rail position on load, as a fraction of the stage height
const EDGE = 0.04; // closest the rail may come to the top or bottom edge
const INTRO = 0.9; // seconds for the page chrome to settle in
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');

let split = SPLIT_START;
let dragging = false;

const apply = () => {
  stage.style.setProperty('--split', split.toFixed(4));
  readout.textContent = `REVEAL ${String(Math.round(split * 100)).padStart(3, '0')}`;
};

const follow = (event) => {
  const box = stage.getBoundingClientRect();
  split = Math.min(1 - EDGE, Math.max(EDGE, (event.clientY - box.top) / box.height));
  apply();
};

stage.addEventListener('pointerdown', (event) => {
  dragging = true;
  try {
    stage.setPointerCapture(event.pointerId);
  } catch {}
  follow(event);
});
stage.addEventListener('pointermove', (event) => {
  if (dragging) follow(event);
});
// A native image drag would swallow the pointermove stream mid-drag.
stage.addEventListener('dragstart', (event) => event.preventDefault());
stage.addEventListener('pointerup', () => {
  dragging = false;
});
stage.addEventListener('pointercancel', () => {
  dragging = false;
});
window.addEventListener('blur', () => {
  dragging = false;
});

apply();

gsap.from(['.masthead', '.caption'], {
  autoAlpha: 0,
  y: 14,
  duration: INTRO,
  stagger: 0.1,
  ease: 'power2.out',
  delay: 0.2,
});
