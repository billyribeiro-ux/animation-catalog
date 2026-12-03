/**
 * Kinetic number cascade. Three oversized chapter numerals (01, 02, 03) sit in a vertical
 * stack inside a clipped aperture window. A single scrubbed timeline glides the numeral
 * stack, headline stack and description stack together using yPercent scaled to the stack's
 * own height (-(N - 1) / N * 100), so each chapter rolls cleanly through its mask on scroll.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the cascade lags behind the scroll
const CHAPTER_COUNT = 3; // number of stacked chapters inside each clip window
const TITLE_LAG = 0; // phase offset between numeral roll and copy roll
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const numStack = document.querySelector('[data-num-stack]');
const titleStack = document.querySelector('[data-title-stack]');
const descStack = document.querySelector('[data-desc-stack]');
const pills = [...document.querySelectorAll('[data-pill]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const endYPercent = -((CHAPTER_COUNT - 1) / CHAPTER_COUNT) * 100;

gsap.set([numStack, titleStack, descStack], { yPercent: 0 });

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const active = Math.min(CHAPTER_COUNT - 1, Math.round(self.progress * (CHAPTER_COUNT - 1)));
      readout.textContent = `${String(active + 1).padStart(2, '0')} / ${String(CHAPTER_COUNT).padStart(2, '0')}`;
      gsap.set(fill, { scaleX: self.progress });
      pills.forEach((pill, i) => pill.classList.toggle('is-active', i === active));
    },
  },
});

timeline
  .to(numStack, { yPercent: endYPercent, duration: 1 - TITLE_LAG }, 0)
  .to(titleStack, { yPercent: endYPercent, duration: 1 - TITLE_LAG }, TITLE_LAG)
  .to(descStack, { yPercent: endYPercent, duration: 1 - TITLE_LAG }, TITLE_LAG);
