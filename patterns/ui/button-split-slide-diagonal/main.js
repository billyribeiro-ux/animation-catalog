/**
 * Diagonal split slide button: two diagonally clipped panels slide in from opposite corners
 * on hover to form a unified fill while the label color inverts and the arrow glides forward.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE_DURATION = 1.45; // seconds for the diagonal halves to meet
const SLIDE_EASE = 'power3.inOut';
const ARROW_SHIFT = 10; // px the arrow advances on hover
// ---------------------------------------------------------------------------------------------

const button = document.querySelector('[data-diag-btn]');
const leftHalf = document.querySelector('[data-half-left]');
const rightHalf = document.querySelector('[data-half-right]');
const label = document.querySelector('[data-diag-label]');
const arrow = document.querySelector('[data-diag-arrow]');

gsap.set(leftHalf, { xPercent: -105, yPercent: -105 });
gsap.set(rightHalf, { xPercent: 105, yPercent: 105 });

let activeTl = null;

function playHover(entering) {
  if (activeTl) activeTl.kill();
  activeTl = gsap.timeline({ defaults: { duration: SLIDE_DURATION, ease: SLIDE_EASE } });

  if (entering) {
    activeTl
      .to(leftHalf, { xPercent: 0, yPercent: 0 }, 0)
      .to(rightHalf, { xPercent: 0, yPercent: 0 }, 0)
      .to([label, arrow], { color: '#f4f1ea', duration: SLIDE_DURATION * 0.65 }, 0.12)
      .to(button, { borderColor: '#1d4ed8', duration: SLIDE_DURATION * 0.65 }, 0.12)
      .to(arrow, { x: ARROW_SHIFT }, 0.1);
  } else {
    activeTl
      .to(leftHalf, { xPercent: -105, yPercent: -105 }, 0)
      .to(rightHalf, { xPercent: 105, yPercent: 105 }, 0)
      .to([label, arrow], { color: '#151411', duration: SLIDE_DURATION * 0.55 }, 0)
      .to(button, { borderColor: '#151411', duration: SLIDE_DURATION * 0.55 }, 0)
      .to(arrow, { x: 0 }, 0);
  }
}

button.addEventListener('pointerenter', () => playHover(true));
button.addEventListener('pointerleave', () => playHover(false));
button.addEventListener('focus', () => playHover(true));
button.addEventListener('blur', () => playHover(false));
