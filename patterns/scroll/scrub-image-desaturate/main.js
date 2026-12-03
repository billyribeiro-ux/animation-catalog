/**
 * Scroll desaturate. A pinned full-bleed canvas carries a CSS filter whose saturation
 * a scrubbed ScrollTrigger pulls from full colour down to pure monochrome across the
 * chapter. A readout counts saturation down, the caption swaps from salon to archive,
 * and a hairline meter at the foot of the page mirrors the progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SAT_END = 0; // saturation at the end of the scroll; 0 is pure monochrome
const CONTRAST_END = 1.08; // contrast the grade settles on, lifting the greys slightly
const GRADE_SPAN = 0.8; // share of the scroll the grade takes; the rest is dwell
const SCRUB = 0.9; // seconds the grade lags behind the scroll
// ---------------------------------------------------------------------------------------------

const img = document.querySelector('[data-img]');
const one = document.querySelector('[data-one]');
const two = document.querySelector('[data-two]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

// Starting state lives outside the scrubbed timeline so scroll 0 always shows it.
gsap.set(img, { filter: `saturate(1) contrast(1)` });

const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const grade = Math.min(1, self.progress / GRADE_SPAN);
      readout.textContent = `${Math.round(100 * (1 - grade))}%`;
    },
  },
});

timeline
  .to(img, { filter: `saturate(${SAT_END}) contrast(${CONTRAST_END})`, duration: GRADE_SPAN }, 0)
  .to(fill, { scaleX: 1, duration: 1 }, 0)
  .to(one, { autoAlpha: 0, y: -14, duration: 0.12, ease: 'power2.in' }, 0.42)
  .to(two, { autoAlpha: 1, y: 0, duration: 0.14, ease: 'power2.out' }, 0.56);
