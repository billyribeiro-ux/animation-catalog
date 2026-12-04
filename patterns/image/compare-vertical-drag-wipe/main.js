/**
 * Vertical drag wipe: one photograph, two colour grades. A hairline divider sits between a
 * flat camera original and a warm print grade. Pressing anywhere snaps the divider to the
 * pointer; dragging wipes the grade across the frame. The split drives a clip-path, the
 * divider position and a percentage readout.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPLIT_START = 0.5; // divider position on load, as a fraction of the width
const EDGE = 0.04; // closest the divider may come to either side
const INTRO = 0.9; // seconds for the page chrome to settle in
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');

let split = SPLIT_START;
let dragging = false;

const apply = () => {
  stage.style.setProperty('--split', split.toFixed(4));
  readout.textContent = `SPLIT ${String(Math.round(split * 100)).padStart(3, '0')}`;
};

const follow = (event) => {
  const box = stage.getBoundingClientRect();
  split = Math.min(1 - EDGE, Math.max(EDGE, (event.clientX - box.left) / box.width));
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

gsap.from(['.head', '.readout', '.foot'], {
  autoAlpha: 0,
  y: 16,
  duration: INTRO,
  stagger: 0.09,
  ease: 'power2.out',
  delay: 0.2,
});
