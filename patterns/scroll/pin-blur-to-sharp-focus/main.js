/**
 * Blur to sharp focus. A pinned photograph sits behind a defocused copy of itself: the blurred
 * layer is a static, oversized, CSS-filtered duplicate whose opacity scrubs to zero while the
 * sharp layer beneath relaxes from an oversized scale to 1, so the two stay registered during
 * the move and the frame "racks" into focus with the scroll.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const BLUR = 26; // px of defocus the CSS filter applies to the blurred layer
const SCALE_FROM = 1.16; // sharp layer starts oversized to match the blurred copy
const SCALE_TO = 1; // sharp layer settles at native scale when fully focused
const SCRUB = 1; // seconds the focus pull lags behind the scroll
// ---------------------------------------------------------------------------------------------

const blurred = document.querySelector('[data-blurred]');
const sharp = document.querySelector('[data-sharp]');
const blurReadout = document.querySelector('[data-blur]');

gsap.set(sharp, { scale: SCALE_FROM });

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      blurReadout.textContent = String(Math.round(BLUR * (1 - self.progress)));
    },
  },
});

timeline.to(blurred, { opacity: 0 }, 0).to(sharp, { scale: SCALE_TO }, 0);
