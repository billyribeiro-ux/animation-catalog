/**
 * Book page counter. One scrubbed ScrollTrigger rolls a vertical strip of folio
 * numbers behind a clipped window, so the page indicator flips continuously from
 * 01 to 08 across the essay's full scroll range, with a hairline rule riding along.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the roll lags behind the scroll
const CELL = 64; // px height of one folio cell; must match the CSS
const CHAPTERS = 8; // folio cells, one per chapter
// ---------------------------------------------------------------------------------------------

const strip = document.querySelector('[data-strip]');
const fill = document.querySelector('[data-fill]');

gsap.set(strip, { y: 0 });

gsap.to(strip, {
  y: () => -(CHAPTERS - 1) * CELL,
  ease: 'none',
  scrollTrigger: {
    trigger: 'main',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    invalidateOnRefresh: true,
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
