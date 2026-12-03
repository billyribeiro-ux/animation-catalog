/**
 * Split vertical curtain word: left and right masked halves of a centered word
 * slide outward from a central vertical seam into full view, then retract to loop.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OPEN_DURATION = 1.05; // seconds for both halves to slide outward into full view
const HOLD_DURATION = 0.85; // seconds the full word holds before closing
const CLOSE_DURATION = 0.72; // seconds for both halves to retract back into the seam
const EASE_OPEN = 'power3.out';
const EASE_CLOSE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const leftWord = document.querySelector('[data-left]');
const rightWord = document.querySelector('[data-right]');
const seam = document.querySelector('[data-seam]');

// Start tucked behind the central vertical seam (50% of the 200%-wide inner span = full half).
gsap.set(leftWord, { xPercent: 52 });
gsap.set(rightWord, { xPercent: -52 });
gsap.set(seam, { scaleY: 0.35, opacity: 0.9 });

const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.25 });

tl.to(seam, { scaleY: 1, opacity: 1, duration: 0.28, ease: 'power2.out' }, 0)
  .to(leftWord, { xPercent: 0, duration: OPEN_DURATION, ease: EASE_OPEN }, 0.12)
  .to(rightWord, { xPercent: 0, duration: OPEN_DURATION, ease: EASE_OPEN }, 0.12)
  .to(seam, { opacity: 0.25, duration: 0.4, ease: 'power2.out' }, 0.12 + OPEN_DURATION * 0.65)
  .to(seam, { opacity: 1, duration: 0.2 }, `+=${HOLD_DURATION}`)
  .to(leftWord, { xPercent: 52, duration: CLOSE_DURATION, ease: EASE_CLOSE }, '<')
  .to(rightWord, { xPercent: -52, duration: CLOSE_DURATION, ease: EASE_CLOSE }, '<')
  .to(seam, { scaleY: 0.35, duration: 0.25, ease: 'power2.in' });
