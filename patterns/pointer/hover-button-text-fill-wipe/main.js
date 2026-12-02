/**
 * Hover button text fill wipe.
 *
 * A duplicate solid-color label sits directly over an outlined display label and reveals
 * horizontally via clip-path when the button is hovered, paired with a matching baseline rule.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WIPE_DURATION = 1.15; // seconds for the color fill to wipe across the button text
const EASE = 'power2.inOut'; // wipe easing curve
// ---------------------------------------------------------------------------------------------

const button = document.querySelector('[data-wipe-btn]');
const fill = document.querySelector('[data-wipe-fill]');
const bar = document.querySelector('[data-wipe-bar]');

const wipeTl = gsap.timeline({ paused: true });
wipeTl
  .to(fill, { clipPath: 'inset(0 0% 0 0)', duration: WIPE_DURATION, ease: EASE }, 0)
  .to(bar, { scaleX: 1, duration: WIPE_DURATION, ease: EASE }, 0);

button.addEventListener('pointerenter', () => wipeTl.play());
button.addEventListener('pointerleave', () => wipeTl.reverse());
button.addEventListener('focus', () => wipeTl.play());
button.addEventListener('blur', () => wipeTl.reverse());
