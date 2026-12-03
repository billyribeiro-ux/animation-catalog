/**
 * Hover restores colour. The featured plate is stored grayscale; a full-colour copy sits
 * exactly on top of it and is revealed through a soft circular mask whose centre follows
 * the pointer, so colour blooms in wherever the visitor looks. The radius eases open on
 * entry and closed on exit, and the follow point is lerped so the disc glides.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LENS_FACTOR = 0.34; // lens radius as a fraction of the plate's smaller side
const FOLLOW = 0.14; // how quickly the lens centre catches up with the pointer, 0..1
const BLOOM = 0.09; // how quickly the radius opens and closes, 0..1
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-lens]');

const pointer = { x: 0, y: 0 };
const shown = { x: 0, y: 0 };
let radiusTarget = 0;
let radius = 0;
let firstEntry = true;

stage.addEventListener('pointerenter', (event) => {
  const box = stage.getBoundingClientRect();
  pointer.x = event.clientX - box.left;
  pointer.y = event.clientY - box.top;
  if (firstEntry) {
    shown.x = pointer.x;
    shown.y = pointer.y;
    firstEntry = false;
  }
  radiusTarget = Math.min(box.width, box.height) * LENS_FACTOR;
});

stage.addEventListener('pointermove', (event) => {
  const box = stage.getBoundingClientRect();
  pointer.x = event.clientX - box.left;
  pointer.y = event.clientY - box.top;
});

stage.addEventListener('pointerleave', () => {
  radiusTarget = 0;
});

gsap.ticker.add(() => {
  shown.x += (pointer.x - shown.x) * FOLLOW;
  shown.y += (pointer.y - shown.y) * FOLLOW;
  radius += (radiusTarget - radius) * BLOOM;
  stage.style.setProperty('--mx', `${shown.x.toFixed(1)}px`);
  stage.style.setProperty('--my', `${shown.y.toFixed(1)}px`);
  stage.style.setProperty('--r', `${radius.toFixed(1)}px`);
});
