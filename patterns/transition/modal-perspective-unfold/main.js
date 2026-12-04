/**
 * Perspective unfold. The dialog is hinged at its top edge: it enters tilted back at
 * UNFOLD_DEG of rotateX inside a perspective seat, then rotates forward into perfectly
 * flat alignment while the page dims behind it. Closing folds it part way back.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const UNFOLD_DEG = -25; // starting tilt; negative rotationX folds the top edge away
const DURATION = 2.2; // seconds for the unfold
const EASE = 'power2.inOut'; // in-out keeps it visibly mid-flight late into the move
const START_SCALE = 0.965; // slight recede so the flat landing reads as crisp
const START_DRIFT = -5; // yPercent the dialog drifts down from while unfolding
const SCRIM_TIME = 0.7; // seconds for the page dim
const CLOSE_TIME = 0.7; // seconds for the fold back
// ---------------------------------------------------------------------------------------------

const layer = document.querySelector('[data-layer]');
const scrim = document.querySelector('[data-scrim]');
const dialog = document.querySelector('[data-dialog]');

let current = null;

function openDialog() {
  if (current) current.kill();
  gsap.set(layer, { visibility: 'visible' });
  current = gsap
    .timeline()
    .fromTo(scrim, { opacity: 0 }, { opacity: 1, duration: SCRIM_TIME, ease: 'power1.out' }, 0)
    .fromTo(
      dialog,
      {
        rotationX: UNFOLD_DEG,
        scale: START_SCALE,
        yPercent: START_DRIFT,
        autoAlpha: 0,
      },
      {
        rotationX: 0,
        scale: 1,
        yPercent: 0,
        autoAlpha: 1,
        duration: DURATION,
        ease: EASE,
      },
      0
    );
}

function closeDialog() {
  if (current) current.kill();
  current = gsap
    .timeline({
      onComplete() {
        gsap.set(layer, { visibility: 'hidden' });
      },
    })
    .to(scrim, { opacity: 0, duration: CLOSE_TIME, ease: 'power1.in' }, 0)
    .to(
      dialog,
      {
        rotationX: UNFOLD_DEG * 0.6,
        yPercent: START_DRIFT,
        scale: START_SCALE,
        autoAlpha: 0,
        duration: CLOSE_TIME,
        ease: 'power2.in',
      },
      0
    );
}

document.querySelectorAll('[data-open]').forEach((el) => el.addEventListener('click', openDialog));
document.querySelectorAll('[data-close]').forEach((el) => el.addEventListener('click', closeDialog));
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeDialog();
});
