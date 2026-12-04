/**
 * Pinned polaroid sway. The print hangs from a single pin and rotates around that pivot
 * with two overlapping sine waves; a soft drop shadow swings in the opposite direction,
 * so the card reads as physically pinned to the wall. The whole effect is a pure function
 * of the clock, so it warms up instantly and never settles.
 */

// --- Tunables ---------------------------------------------------------------------------------
const AMP = 2.6; // degrees of the main sway
const PERIOD = 3.6; // seconds for one full main sway
const AMP_SECONDARY = 0.9; // degrees of the slower counter-sway
const PERIOD_SECONDARY = 5.3; // seconds for the counter-sway
const SHADOW_SHIFT = 9; // px the shadow travels per degree of sway
const SHADOW_BLUR = 22; // px of the resting shadow blur
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-card]');
const TAU = Math.PI * 2;

function frame(nowMs) {
  const t = nowMs / 1000;
  const angle = AMP * Math.sin((TAU * t) / PERIOD) + AMP_SECONDARY * Math.sin((TAU * t) / PERIOD_SECONDARY + 1.4);
  const dx = -angle * SHADOW_SHIFT;
  card.style.transform = `rotate(${angle.toFixed(3)}deg)`;
  card.style.filter = `drop-shadow(${dx.toFixed(1)}px 16px ${SHADOW_BLUR}px rgba(64, 45, 20, 0.34)) drop-shadow(0 3px 6px rgba(64, 45, 20, 0.26))`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
