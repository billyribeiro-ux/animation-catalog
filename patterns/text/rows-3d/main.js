/**
 * Rows of text rotate in 3D on scroll. Each row is hinged at its own baseline
 * (transform-origin bottom) and folded flat into the screen; a scrubbed ScrollTrigger per
 * untransformed wrapper stands the row upright as it travels up the viewport, so the wall
 * unfolds hinge by hinge and folds back down on the way back up the page.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const FOLD = 84; // degrees a row lies down at the start of its window
const DIM = 0.12; // opacity of a folded row
const START = 'top 96%'; // when a row begins to stand
const END = 'top 38%'; // when it is fully upright
const EASE = 'power2.out';
// ---------------------------------------------------------------------------------------------

document.querySelectorAll('[data-slot]').forEach((slot) => {
  const row = slot.querySelector('.row');
  gsap.fromTo(
    row,
    { rotateX: FOLD, autoAlpha: DIM },
    {
      rotateX: 0,
      autoAlpha: 1,
      ease: EASE,
      duration: 1,
      scrollTrigger: { trigger: slot, start: START, end: END, scrub: true },
    }
  );
});
