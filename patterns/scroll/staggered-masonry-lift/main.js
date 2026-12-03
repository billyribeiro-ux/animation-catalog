/**
 * Staggered masonry lift: four offset columns rise at staggered scroll thresholds while each
 * card locks into full scale and crisp contrast as it enters the reading band.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the column lift trails scroll
const COLUMN_OFFSETS = [0, 72, 28, 110]; // initial vertical offset per column in px
const COLUMN_LIFTS = [-40, -130, -75, -175]; // vertical travel across the gallery scroll in px
// ---------------------------------------------------------------------------------------------

const gallery = document.querySelector('[data-gallery]');
const cols = [...document.querySelectorAll('[data-col]')];
const cards = [...document.querySelectorAll('[data-card]')];

cols.forEach((col, i) => {
  gsap.set(col, { y: COLUMN_OFFSETS[i] });
});

const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: gallery,
    start: 'top bottom',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

cols.forEach((col, i) => {
  tl.to(col, { y: COLUMN_LIFTS[i] }, 0);
});

cards.forEach((card) => {
  gsap.fromTo(
    card,
    { scale: 0.94, filter: 'contrast(0.84) saturate(0.75)' },
    {
      scale: 1,
      filter: 'contrast(1.04) saturate(1.06)',
      ease: 'power2.out',
      scrollTrigger: {
        trigger: card,
        start: 'top 92%',
        end: 'top 42%',
        scrub: SCRUB,
      },
    }
  );
});
