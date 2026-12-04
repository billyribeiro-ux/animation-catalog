/**
 * Parallax window frame: each photograph is oversized inside its fixed-aspect editorial
 * window and glides vertically as the window travels through the viewport, so the frame
 * crops the image like a moving window rather than a scrolling picture.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const OVERSCAN = 35; // percent taller than its window each photograph is (see CSS: 135%)
const DRIFT = 10; // percent of the photograph's own height it glides each way
const SCRUB = 0.8; // seconds the glide lags behind the scroll
// ---------------------------------------------------------------------------------------------

document.querySelectorAll('[data-window]').forEach((block) => {
  const img = block.querySelector('.window img');
  // The image is centred with overscan (top: -17.5%, height: 135%), so drifting DRIFT each
  // way never exposes an edge of the frame.
  gsap.fromTo(
    img,
    { yPercent: -DRIFT },
    {
      yPercent: DRIFT,
      ease: 'none',
      scrollTrigger: {
        trigger: block,
        start: 'top bottom',
        end: 'bottom top',
        scrub: SCRUB,
      },
    }
  );
});
