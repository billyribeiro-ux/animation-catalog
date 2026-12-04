/**
 * Focus pull. Each print travels a scrubbed filter timeline tied to its full pass through
 * the viewport: it enters soft and dim, pulls into crisp focus as it crosses the middle of
 * the screen, then softens again as it leaves — sharpness lives at the viewport centre,
 * like a rack focus in film.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const BLUR_IN = 22; // px of blur a print carries before it enters
const BLUR_OUT = 9; // px of blur left behind once it passes focus
const FOCUS_AT = 0.46; // traversal progress where the pull completes (0 = entering, 1 = gone)
const DIM_IN = 0.3; // opacity before entry
const DIM_OUT = 0.55; // opacity after it passes focus
const SCALE_IN = 1.05; // slight settle onto the focus plane
const SCALE_PAST = 1.03; // gentle drift once focus has passed
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.querySelectorAll('[data-print]').forEach((print) => {
  const media = print.querySelector('[data-media]');

  if (reduced) {
    gsap.set(media, { filter: 'none', opacity: 1, scale: 1 });
    return;
  }

  gsap
    .timeline({ scrollTrigger: { trigger: print, start: 'top bottom', end: 'bottom top', scrub: true } })
    .fromTo(
      media,
      { filter: `blur(${BLUR_IN}px) saturate(0.25) brightness(1.06)`, opacity: DIM_IN, scale: SCALE_IN },
      { filter: 'blur(0px) saturate(1) brightness(1)', opacity: 1, scale: 1, ease: 'power1.inOut', duration: FOCUS_AT },
      0
    )
    .to(
      media,
      { filter: `blur(${BLUR_OUT}px) saturate(0.55)`, opacity: DIM_OUT, scale: SCALE_PAST, ease: 'power1.in', duration: 1 - FOCUS_AT },
      FOCUS_AT
    );
});
