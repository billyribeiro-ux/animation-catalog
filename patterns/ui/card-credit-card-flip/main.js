/**
 * Payment card 3D flip. Clicking the card tweens its inner wrapper around the Y axis to the
 * magnetic-strip back and returns it on the next click. A small rotationX lift runs across
 * the same window so the silhouette still reads while the card passes edge-on.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLIP_TIME = 2.2; // seconds for the full front-to-back flip
const LIFT = 7; // degrees of x-tilt the card rises through mid-flip
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('.pay-card');
const inner = card.querySelector('.card-inner');
let flipped = false;

card.addEventListener('click', () => {
  flipped = !flipped;
  gsap
    .timeline()
    .fromTo(inner, { rotationX: -LIFT }, { rotationX: 0, duration: FLIP_TIME, ease: 'power2.inOut' }, 0)
    .to(inner, { rotationY: flipped ? 180 : 0, duration: FLIP_TIME, ease: 'power2.inOut' }, 0);
});
