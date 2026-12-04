/**
 * 3D tilt with layered depth. The pointer maps to a normalised (-1..1) position that is
 * eased on a ticker; the eased values drive rotationX/rotationY and a small z lift on the
 * card, the glare highlight and the ground shadow. Children keep their own translateZ
 * layers, so the badge, icon and button float above the surface as it tilts.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_TILT_X = 9; // degrees of rotateX at the card's top or bottom edge
const MAX_TILT_Y = 11; // degrees of rotateY at the card's left or right edge
const LIFT = 24; // px the card floats toward the viewer while hovered
const FOLLOW = 0.12; // per-tick follow factor for tilt and glare
const LIFT_IN = 0.08; // per-tick factor for the z lift fading in and out
const SHADOW_SHIFT = 26; // px the ground shadow travels opposite the tilt
// ---------------------------------------------------------------------------------------------

const scene = document.querySelector('[data-tilt-scene]');
const card = scene.querySelector('.tilt-card');

let nx = 0;
let ny = 0;
let cx = 0;
let cy = 0;
let lift = 0;
let liftTarget = 0;
let glareX = 0.5;
let glareY = 0.5;

scene.addEventListener('pointermove', (event) => {
  const rect = card.getBoundingClientRect();
  nx = gsap.utils.clamp(-1, 1, ((event.clientX - rect.left) / rect.width) * 2 - 1);
  ny = gsap.utils.clamp(-1, 1, ((event.clientY - rect.top) / rect.height) * 2 - 1);
  glareX = (event.clientX - rect.left) / rect.width;
  glareY = (event.clientY - rect.top) / rect.height;
});
scene.addEventListener('pointerenter', () => {
  liftTarget = 1;
});
scene.addEventListener('pointerleave', () => {
  liftTarget = 0;
  nx = 0;
  ny = 0;
});

gsap.ticker.add(() => {
  cx += (nx - cx) * FOLLOW;
  cy += (ny - cy) * FOLLOW;
  lift += (liftTarget - lift) * LIFT_IN;
  gsap.set(card, { rotationY: cx * MAX_TILT_Y, rotationX: -cy * MAX_TILT_X, z: lift * LIFT });
  card.style.setProperty('--gx', `${(glareX * 100).toFixed(2)}%`);
  card.style.setProperty('--gy', `${(glareY * 100).toFixed(2)}%`);
  scene.style.setProperty('--sx', `${(-cx * SHADOW_SHIFT).toFixed(1)}px`);
});
