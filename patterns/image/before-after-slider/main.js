/**
 * Before/after slider. The restored picture is clipped to the right of a seam and laid over
 * its faded original on the left. Moving the pointer across the frame eases the seam toward
 * the pointer; leaving eases it back to its resting position. No drag is needed.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const HOME = 78; // resting seam position, in percent of the width from the left
const FOLLOW = 0.55; // seconds the seam takes to reach the pointer
const RETURN = 0.9; // seconds it takes to settle back home
const EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-compare]');
const seam = { x: HOME };
const apply = () => frame.style.setProperty('--x', seam.x.toFixed(2) + '%');
const moveTo = (x, duration) => gsap.to(seam, { x, duration, ease: EASE, overwrite: true, onUpdate: apply });

frame.addEventListener('pointermove', (event) => {
  const bounds = frame.getBoundingClientRect();
  moveTo(gsap.utils.clamp(0, 100, ((event.clientX - bounds.left) / bounds.width) * 100), FOLLOW);
});
frame.addEventListener('pointerleave', () => moveTo(HOME, RETURN));
