/**
 * 3D vertical notepad sheet flip: the active sheet hinges from the top ring binding and lifts
 * upward toward the viewer in perspective, casting a sweeping shadow onto the sheet beneath it
 * until it clears the top spine.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LIFT_ANGLE = 74; // degrees of lift at the end of the main sweep before clearing the spine
const CLEAR_ANGLE = 114; // degrees where the flipped sheet clears the top binding
const LIFT_DURATION = 1.35; // seconds to lift the sheet into mid-air perspective
const CLEAR_DURATION = 0.95; // seconds to finish swinging past the binding rings
const UNDER_SCALE = 0.985; // subtle resting scale of the underlying sheet before it becomes active
// ---------------------------------------------------------------------------------------------

const leaf = document.querySelector('[data-leaf]');
const leafShade = document.querySelector('[data-leaf-shade]');
const nextSheet = document.querySelector('[data-next]');
const castShadow = document.querySelector('[data-cast-shadow]');
const sheetIndex = document.querySelector('[data-sheet-index]');
const triggerBtn = document.querySelector('[data-trigger]');
const backBtn = document.querySelector('[data-back]');

let turned = false;
let isAnimating = false;

gsap.set(nextSheet, { scale: UNDER_SCALE });

function flipSheet(toNext) {
  if (isAnimating || toNext === turned) return;
  isAnimating = true;

  if (toNext) {
    leaf.style.pointerEvents = 'none';
    const tl = gsap.timeline({
      onComplete() {
        turned = true;
        isAnimating = false;
        sheetIndex.textContent = 'Sheet 02 / 02';
      },
    });

    // Lift bottom edge toward the viewer around the top binding hinge while shadowing Sheet 02.
    tl.to(leaf, { rotationX: LIFT_ANGLE, duration: LIFT_DURATION, ease: 'power2.inOut' }, 0)
      .to(leafShade, { opacity: 0.85, duration: LIFT_DURATION, ease: 'power2.out' }, 0)
      .fromTo(
        castShadow,
        { opacity: 0.88, scaleY: 1 },
        { opacity: 0.62, scaleY: 0.65, duration: LIFT_DURATION, ease: 'power2.inOut' },
        0
      )
      .to(leaf, { rotationX: CLEAR_ANGLE, duration: CLEAR_DURATION, ease: 'power2.in' }, LIFT_DURATION)
      .to(leaf, { autoAlpha: 0, duration: 0.28, ease: 'power1.in' }, LIFT_DURATION + CLEAR_DURATION - 0.3)
      .to(castShadow, { opacity: 0, scaleY: 0.15, duration: CLEAR_DURATION * 0.85, ease: 'power2.out' }, LIFT_DURATION)
      .to(nextSheet, { scale: 1, duration: CLEAR_DURATION, ease: 'power3.out' }, LIFT_DURATION);
  } else {
    const tl = gsap.timeline({
      onComplete() {
        turned = false;
        isAnimating = false;
        leaf.style.pointerEvents = 'auto';
        sheetIndex.textContent = 'Sheet 01 / 02';
      },
    });

    tl.set(leaf, { autoAlpha: 1, rotationX: CLEAR_ANGLE }, 0)
      .to(nextSheet, { scale: UNDER_SCALE, duration: CLEAR_DURATION, ease: 'power2.inOut' }, 0)
      .to(leaf, { rotationX: LIFT_ANGLE, duration: CLEAR_DURATION, ease: 'power2.out' }, 0)
      .fromTo(
        castShadow,
        { opacity: 0, scaleY: 0.15 },
        { opacity: 0.65, scaleY: 0.65, duration: CLEAR_DURATION, ease: 'power2.out' },
        0
      )
      .to(leaf, { rotationX: 0, duration: LIFT_DURATION, ease: 'power3.out' }, CLEAR_DURATION)
      .to(leafShade, { opacity: 0, duration: LIFT_DURATION * 0.9, ease: 'power2.out' }, CLEAR_DURATION)
      .to(castShadow, { opacity: 0, scaleY: 1, duration: LIFT_DURATION * 0.7, ease: 'power2.in' }, CLEAR_DURATION);
  }
}

triggerBtn.addEventListener('click', () => flipSheet(true));
backBtn.addEventListener('click', () => flipSheet(false));
