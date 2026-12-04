/**
 * Pointer tilt with a specular glare. The card leans toward the cursor (rotateX/rotateY via
 * gsap.quickTo, so the motion keeps travelling after the pointer stops), while a diagonal
 * sheen band and a soft radial glare slide across the artwork in the opposite direction —
 * reading as one fixed studio light reflecting off the print's glass. The tilt angles are
 * read against the untransformed scene wrapper, never the card's own rotated bounding box.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_TILT_Y = 11;    // deg of lean left and right
const MAX_TILT_X = 9;     // deg of lean up and down
const FOLLOW = 0.8;       // seconds the tilt takes to catch up with the pointer
const SHEEN_TRAVEL = 110; // % of its own width the sheen band slides
const GLARE_TRAVEL = 90;  // px the soft glare dot drifts from centre
const SHADOW_SHIFT = 22;  // px the floor shadow slides opposite the lean
// ----------------------------------------------------------------------------------------------

const scene = document.querySelector('[data-scene]');
const card = document.querySelector('[data-card]');
const sheen = document.querySelector('[data-sheen]');
const glare = document.querySelector('[data-glare]');
const shadow = document.querySelector('[data-shadow]');

const REST_Y = -4;
const REST_X = 2;

const tiltX = gsap.quickTo(card, 'rotationX', { duration: FOLLOW, ease: 'power3.out' });
const tiltY = gsap.quickTo(card, 'rotationY', { duration: FOLLOW, ease: 'power3.out' });
const sheenX = gsap.quickTo(sheen, 'xPercent', { duration: FOLLOW, ease: 'power3.out' });
const shadowX = gsap.quickTo(shadow, 'x', { duration: FOLLOW, ease: 'power3.out' });
const glareX = gsap.quickSetter(glare, 'x', 'px');
const glareY = gsap.quickSetter(glare, 'y', 'px');

gsap.set(card, { rotationY: REST_Y, rotationX: REST_X });
gsap.set(sheen, { xPercent: 0 });

let bounds = null;
const measure = () => {
  bounds = scene.getBoundingClientRect();
};
measure();
window.addEventListener('resize', measure);

window.addEventListener('pointermove', (event) => {
  if (!bounds) return;
  const nx = gsap.utils.clamp(-1, 1, ((event.clientX - bounds.left) / bounds.width) * 2 - 1);
  const ny = gsap.utils.clamp(-1, 1, ((event.clientY - bounds.top) / bounds.height) * 2 - 1);
  tiltY(nx * MAX_TILT_Y);
  tiltX(-ny * MAX_TILT_X);
  sheenX(-nx * SHEEN_TRAVEL);
  shadowX(-nx * SHADOW_SHIFT);
  glareX(-nx * GLARE_TRAVEL);
  glareY(-ny * GLARE_TRAVEL * 0.6);
  glare.style.opacity = String(0.2 + 0.3 * Math.sqrt(nx * nx + ny * ny * 0.5));
});

scene.addEventListener('pointerleave', () => {
  tiltY(REST_Y);
  tiltX(REST_X);
  sheenX(0);
  shadowX(0);
  glareX(0);
  glareY(0);
  glare.style.opacity = '0.35';
});
