/**
 * Colorize progress: every print starts fully grayscale. A scrubbed ScrollTrigger watches each
 * image travel through the viewport and eases its `filter: grayscale()` from 1 to 0 between two
 * scroll positions, so color develops exactly as fast as the reader scrolls, and drains away
 * again on the way back up. A small counter under each print reports the saturation.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const START = 'top 45%'; // the image's top passes here: color begins to develop
const END = 'center 30%'; // the image's center passes here: fully saturated
const SCRUB = 0.5; // seconds the filter lags behind the scroll
const FROM = 'grayscale(1)'; // filter at zero progress
const TO = 'grayscale(0)'; // filter at full progress
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const pieces = [...document.querySelectorAll('[data-piece]')];

pieces.forEach((piece) => {
  const image = piece.querySelector('[data-color]');
  const readout = piece.querySelector('[data-sat]');
  if (reduced) {
    gsap.set(image, { filter: TO });
    readout.textContent = '100';
    return;
  }
  gsap.fromTo(
    image,
    { filter: FROM },
    {
      filter: TO,
      ease: 'none',
      scrollTrigger: {
        trigger: piece,
        start: START,
        end: END,
        scrub: SCRUB,
        onUpdate(self) {
          readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
        },
      },
    },
  );
});
