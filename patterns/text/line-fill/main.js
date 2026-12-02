/**
 * Line fill. Every line is painted twice by one gradient — lit on the left half, dim on the
 * right — and clipped to the glyphs with background-clip: text. A scroll-scrubbed timeline
 * slides each line's background-position from the dim half to the lit half, so ink floods
 * each line from left to right, one line after another, and drains back on the way up.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const FILL = 0.7; // timeline seconds one line takes to fill
const STAGGER = 0.07; // timeline seconds between the starts of successive lines
// ---------------------------------------------------------------------------------------------

const lines = gsap.utils.toArray('.fill-line');
const read = document.querySelector('[data-read]');

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: true,
    onUpdate(self) {
      read.textContent = `ink ${String(Math.round(self.progress * 100)).padStart(3, '0')}%`;
    },
  },
});
lines.forEach((line, index) => {
  timeline.to(line, { backgroundPosition: '0% 0%', duration: FILL }, index * STAGGER);
});
