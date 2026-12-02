/**
 * Outline fill. Display type is drawn as an outline, and a filled copy of the same word sits
 * on top of it, clipped away. As each line rises through the viewport the clip opens from
 * left to right, so the word fills with ink in step with the scroll.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const FROM = 'inset(-10% 100% -10% 0%)'; // clip of the filled copy before the wipe: fully hidden
const TO = 'inset(-10% 0% -10% 0%)'; // clip after the wipe: fully shown
const START = 'top 62%'; // a line starts filling when its top crosses 62% of the viewport height
const END = 'top 28%'; // and is full once its top reaches 28%
const SCRUB = 0.6; // seconds the wipe lags behind the scroll
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.fonts.ready.then(() => {
  const inks = gsap.utils.toArray('[data-fill] .ink');

  // Without motion the type is simply filled.
  if (reduced) {
    gsap.set(inks, { clipPath: TO });
    return;
  }

  inks.forEach((ink) => {
    gsap.fromTo(
      ink,
      { clipPath: FROM },
      {
        clipPath: TO,
        ease: 'none',
        scrollTrigger: { trigger: ink.closest('[data-fill]'), start: START, end: END, scrub: SCRUB },
      },
    );
  });
});
