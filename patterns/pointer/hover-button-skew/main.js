/**
 * Hover button skew.
 *
 * Entering the button leans it into a kinetic horizontal skew; moving the pointer across the
 * button modulates the slant angle so the control feels responsive to lateral motion.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BASE_SKEW = -12; // degrees of horizontal skew on hover
const POINTER_SKEW = 8; // additional degrees modulated by horizontal pointer position
const DURATION = 0.75; // seconds for the skew transition
const EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const button = document.querySelector('[data-skew-btn]');

let hovered = false;

function updateSkew(clientX) {
  const rect = button.getBoundingClientRect();
  const normX = ((clientX - rect.left) / rect.width - 0.5) * 2;
  const targetSkew = BASE_SKEW - normX * POINTER_SKEW;
  gsap.to(button, {
    skewX: targetSkew,
    x: 6 - normX * 6,
    scale: 1.03,
    duration: DURATION,
    ease: EASE,
    overwrite: 'auto',
  });
}

button.addEventListener('pointerenter', (event) => {
  hovered = true;
  updateSkew(event.clientX);
});

button.addEventListener('pointermove', (event) => {
  if (!hovered) return;
  updateSkew(event.clientX);
});

button.addEventListener('pointerleave', () => {
  hovered = false;
  gsap.to(button, {
    skewX: 0,
    x: 0,
    scale: 1,
    duration: 0.55,
    ease: 'power3.out',
    overwrite: 'auto',
  });
});

button.addEventListener('focus', () => {
  gsap.to(button, { skewX: BASE_SKEW, x: 6, scale: 1.03, duration: DURATION, ease: EASE });
});

button.addEventListener('blur', () => {
  gsap.to(button, { skewX: 0, x: 0, scale: 1, duration: 0.55, ease: 'power3.out' });
});
