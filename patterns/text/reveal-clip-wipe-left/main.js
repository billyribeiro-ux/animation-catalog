/**
 * Clip-path wipe reveal. Each solid block of display type stays clipped to nothing on its
 * right edge and wipes cleanly from left to right into full view when the block enters the
 * viewport. No split is needed: one animated clip-path per block.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const CLOSED = 'inset(-15% 100% -15% -2%)'; // hidden: right edge fully clipped (negative insets keep descenders safe)
const OPEN = 'inset(-15% -2% -15% -2%)'; // fully revealed
const DURATION = 1.05; // seconds for the wipe to cross the block
const EASE = 'power3.inOut'; // a confident start and a soft landing
const START = 'top 88%'; // when a block begins revealing on entry
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.querySelectorAll('[data-reveal]').forEach((element) => {
  if (reduced) {
    element.style.clipPath = OPEN;
    return;
  }
  gsap.fromTo(
    element,
    { clipPath: CLOSED },
    {
      clipPath: OPEN,
      duration: DURATION,
      ease: EASE,
      scrollTrigger: { trigger: element, start: START, once: true },
    }
  );
});
