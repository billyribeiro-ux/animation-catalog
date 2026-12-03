/**
 * Staggered char rotate-in: characters pivot around their bottom-left corners from
 * 25 degrees into a locked horizontal baseline, then cycle cleanly for continuous preview.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const START_ANGLE = 25; // starting rotation in degrees around bottom-left
const DURATION = 0.72; // seconds for each character to lock onto the baseline
const STAGGER = 0.055; // seconds between successive characters
const HOLD = 1.1; // seconds the locked headline holds before replaying
const EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const lines = [...document.querySelectorAll('[data-rotate-line]')];

document.fonts.ready.then(() => {
  const chars = [];
  lines.forEach((line) => {
    const split = SplitText.create(line, { type: 'chars' });
    chars.push(...split.chars);
  });

  gsap.set(chars, {
    transformOrigin: '0% 100%',
    rotation: START_ANGLE,
    y: 24,
    opacity: 0,
  });

  const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.25 });
  tl.to(chars, {
    rotation: 0,
    y: 0,
    opacity: 1,
    duration: DURATION,
    stagger: STAGGER,
    ease: EASE,
  });
  tl.to(chars, {
    rotation: -14,
    y: -14,
    opacity: 0,
    duration: 0.42,
    stagger: 0.02,
    ease: 'power2.in',
  }, `+=${HOLD}`);
  tl.set(chars, {
    rotation: START_ANGLE,
    y: 24,
    opacity: 0,
  });
});
