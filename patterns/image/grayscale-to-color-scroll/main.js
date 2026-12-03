/**
 * Grayscale-to-color on scroll. Every plate is printed in grayscale by CSS; a scrubbed
 * ScrollTrigger per figure grades the filter back to full colour across the middle of the
 * viewport, so the colour literally arrives as the reader reaches the image.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const START = 'top 92%'; // scroll position where the grading begins
const END = 'top 32%'; // scroll position where the plate reaches full colour
// ---------------------------------------------------------------------------------------------

document.querySelectorAll('[data-tint]').forEach((img) => {
  gsap.fromTo(
    img,
    { filter: 'grayscale(1) contrast(1.02) brightness(0.96)' },
    {
      filter: 'grayscale(0) contrast(1) brightness(1)',
      ease: 'none',
      scrollTrigger: { trigger: img.closest('figure'), start: START, end: END, scrub: true },
    }
  );
});
