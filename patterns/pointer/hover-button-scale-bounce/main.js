/**
 * Hover button scale bounce.
 *
 * Entering the pill button scales it up with an elastic overshoot and gentle vertical lift;
 * moving the pointer inside subtly nudges it toward the cursor while keeping the springy feel.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const HOVER_SCALE = 1.16; // target scale on hover
const BOUNCE_DURATION = 1.25; // seconds for the elastic scale-up to settle
const BOUNCE_EASE = 'elastic.out(1.2, 0.34)'; // springy overshoot curve
const NUDGE = 10; // px subtle pointer follow while hovered
// ---------------------------------------------------------------------------------------------

const button = document.querySelector('[data-bounce-btn]');

let hovered = false;

button.addEventListener('pointerenter', () => {
  hovered = true;
  gsap.to(button, {
    scale: HOVER_SCALE,
    y: -5,
    boxShadow: '0 22px 44px rgba(255, 77, 109, 0.42)',
    duration: BOUNCE_DURATION,
    ease: BOUNCE_EASE,
    overwrite: 'auto',
  });
});

button.addEventListener('pointermove', (event) => {
  if (!hovered) return;
  const rect = button.getBoundingClientRect();
  const dx = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
  const dy = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
  gsap.to(button, {
    x: dx * NUDGE,
    y: -5 + dy * (NUDGE * 0.6),
    duration: 0.45,
    ease: 'power2.out',
    overwrite: false,
  });
});

button.addEventListener('pointerleave', () => {
  hovered = false;
  gsap.to(button, {
    scale: 1,
    x: 0,
    y: 0,
    boxShadow: '0 14px 32px rgba(255, 77, 109, 0.32)',
    duration: 0.65,
    ease: 'elastic.out(1, 0.5)',
    overwrite: 'auto',
  });
});

button.addEventListener('focus', () => {
  gsap.to(button, { scale: HOVER_SCALE, y: -5, duration: BOUNCE_DURATION, ease: BOUNCE_EASE });
});

button.addEventListener('blur', () => {
  gsap.to(button, { scale: 1, x: 0, y: 0, duration: 0.55, ease: 'power3.out' });
});
