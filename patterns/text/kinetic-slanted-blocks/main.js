/**
 * Kinetic slanted blocks: three bold parallelogram headline bars enter from alternating
 * horizontal sides as the page scrolls, combining lateral translation, clip-path expansion,
 * and a dynamic skewX slant that settles into a crisp kinetic italic lockup.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the blocks lag behind the scroll position
const START_SKEW_DEG = -18; // steeper slant angle during lateral launch
const END_SKEW_DEG = -11; // settled italic parallelogram slant angle
const START_OFFSET_PCT = [34, 38, 30]; // initial alternating lateral offset per bar
const END_OFFSET_PCT = [-3.5, 4.5, -2.5]; // staggered poster lockup offset per bar
const START_SCALE_X = 0.86; // horizontal compression applied at the start of the slide
// ---------------------------------------------------------------------------------------------

const blocks = [...document.querySelectorAll('[data-block]')];
const manifesto = document.querySelector('[data-manifesto]');
const slantReadout = document.querySelector('[data-slant]');
const progressReadout = document.querySelector('[data-progress]');
const fillEl = document.querySelector('[data-fill]');

// Set explicit opening transforms before constructing the scrubbed timeline so scroll 0 renders
// cleanly with all three crisp parallelogram blocks poised on alternating sides.
blocks.forEach((block, index) => {
  const side = Number(block.dataset.side);
  gsap.set(block, {
    xPercent: side * START_OFFSET_PCT[index],
    skewX: START_SKEW_DEG,
    scaleX: START_SCALE_X,
    transformOrigin: side < 0 ? '0% 50%' : '100% 50%',
  });
});
gsap.set(manifesto, { opacity: 0.45, y: 14 });

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'power2.out' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      const skew = START_SKEW_DEG + (END_SKEW_DEG - START_SKEW_DEG) * p;
      slantReadout.textContent = `SLANT ${skew.toFixed(1)}°`;
      progressReadout.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
      gsap.set(fillEl, { scaleX: p });
    },
  },
});

blocks.forEach((block, index) => {
  const delay = index * 0.08;
  const span = 1 - delay;
  timeline.to(
    block,
    {
      xPercent: END_OFFSET_PCT[index],
      skewX: END_SKEW_DEG,
      scaleX: 1,
      duration: span,
    },
    delay
  );
});

timeline.to(manifesto, { opacity: 1, y: 0, duration: 0.55 }, 0.45);
