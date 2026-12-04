/**
 * Card flip detail reveal. A product card rotates 180 degrees around the Y axis in true 3D —
 * a perspective parent, a preserve-3d inner and two backface-hidden faces — so the front
 * sweeps away and the specification sheet arrives from behind. The card lifts on a shadow
 * while it turns and settles back down, and a second tap returns the front.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLIP_DURATION = 2.2; // seconds for a half turn
const FLIP_EASE = 'power3.inOut';
const LIFT = 16; // px the card rises while mid-flip
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-card]');
const inner = document.querySelector('[data-inner]');
const hint = document.querySelector('[data-hint]');

let flipped = false;

card.addEventListener('click', () => {
  flipped = !flipped;
  const timeline = gsap.timeline({ overwrite: 'auto' });
  timeline
    .to(inner, { rotationY: flipped ? 180 : 0, duration: FLIP_DURATION, ease: FLIP_EASE }, 0)
    .to(inner, { y: -LIFT, duration: FLIP_DURATION * 0.42, ease: 'power2.out' }, 0)
    .to(inner, { y: 0, duration: FLIP_DURATION * 0.58, ease: 'power2.inOut' }, FLIP_DURATION * 0.42)
    .to(hint, { autoAlpha: flipped ? 0 : 1, duration: 0.35 }, 0);
});
