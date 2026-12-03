/**
 * Flip content swap.
 *
 * A card carries a front and a pre-rotated back face, both backface-hidden, inside a
 * preserve-3d wrapper. Hover tweens the wrapper's rotationY through 180 degrees so the
 * card hinges over in real 3D — the turn reads as a physical object, not a crossfade.
 * Moving off swings it back on a slightly quicker curve.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLIP_DURATION = 1.7; // seconds for the full turn to the back
const RETURN_DURATION = 1.15; // seconds for the swing back to the front
const EASE = 'power3.inOut';
const ROTATION = 180; // degrees of the hinge
// ---------------------------------------------------------------------------------------------

document.querySelectorAll('.card').forEach((card) => {
  const inner = card.querySelector('.inner');

  card.addEventListener('mouseenter', () => {
    gsap.killTweensOf(inner);
    gsap.to(inner, { rotationY: ROTATION, duration: FLIP_DURATION, ease: EASE });
  });

  card.addEventListener('mouseleave', () => {
    gsap.killTweensOf(inner);
    gsap.to(inner, { rotationY: 0, duration: RETURN_DURATION, ease: EASE });
  });
});
