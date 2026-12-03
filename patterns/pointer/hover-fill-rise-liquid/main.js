/**
 * Liquid fill rise.
 *
 * Each button hides a coloured fill below its rounded edge. On hover the fill rises to
 * cover the button while a looping wave SVG riding its top edge keeps the surface
 * undulating like a liquid. The label cross-fades to an ink colour that stays legible
 * on the fill. On leave the liquid drains back down.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RISE_DURATION = 1.8; // seconds for the liquid to fill the button
const RISE_EASE = 'power3.inOut';
const FALL_DURATION = 1.0; // seconds for the liquid to drain away
const FALL_EASE = 'power2.in';
const REST_INK = '#ece9e1'; // label colour at rest
// ---------------------------------------------------------------------------------------------

document.querySelectorAll('.btn').forEach((btn) => {
  const fill = btn.querySelector('.fill');
  const label = btn.querySelector('.label');
  const hoverInk = btn.dataset.ink || REST_INK;

  // Take over the CSS resting transform: clear the px offset the browser resolved from
  // translateY(103%) so yPercent is the only driver of the rise.
  gsap.set(fill, { y: 0, yPercent: 104 });

  btn.addEventListener('mouseenter', () => {
    gsap.killTweensOf([fill, label]);
    gsap.to(fill, { yPercent: 0, duration: RISE_DURATION, ease: RISE_EASE });
    gsap.to(label, { color: hoverInk, duration: RISE_DURATION * 0.7, ease: 'power2.inOut' });
  });

  btn.addEventListener('mouseleave', () => {
    gsap.killTweensOf([fill, label]);
    gsap.to(fill, { yPercent: 104, duration: FALL_DURATION, ease: FALL_EASE });
    gsap.to(label, { color: REST_INK, duration: 0.5, ease: 'power2.out' });
  });
});
