/**
 * Card flip catalog row: four side-by-side 3D cards rotate 180 degrees from front icon
 * cards to dark detail summaries in a staggered scroll-scrubbed wave.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the flip wave lags behind the scroll
const FLIP_DURATION = 0.28; // share of total scroll range each card spends rotating
const CARD_STARTS = [0.04, 0.2, 0.42, 0.64]; // start offset (0-1) per card so mid-scroll stays readable
const LIFT_Z = 36; // px of forward lift at the peak of each card's turn
const TILT_X = 6; // subtle vertical pitch in degrees during mid-flip
// ---------------------------------------------------------------------------------------------

const cards = gsap.utils.toArray('[data-card]');
const fill = document.querySelector('[data-fill]');
const stateEl = document.querySelector('[data-state]');

// Set resting state outside the scrubbed timeline so scroll 0 renders cleanly immediately.
gsap.set(cards, { rotateY: 0, rotateX: 0, z: 0, transformOrigin: '50% 50%' });

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
      const revealed = CARD_STARTS.filter((start) => self.progress >= start + FLIP_DURATION * 0.5).length;
      stateEl.textContent = `${revealed} / ${cards.length} REVEALED`;
    },
  },
});

const track = { value: 0 };
timeline.to(track, { value: 1, duration: 1 }, 0);

cards.forEach((card, index) => {
  const start = CARD_STARTS[index] ?? index * 0.2;
  const half = FLIP_DURATION * 0.5;
  timeline.to(card, { rotateY: 180, duration: FLIP_DURATION, ease: 'power1.inOut' }, start);
  timeline.to(card, { z: LIFT_Z, rotateX: TILT_X, duration: half, ease: 'power1.out' }, start);
  timeline.to(card, { z: 0, rotateX: 0, duration: half, ease: 'power1.in' }, start + half);
});
