/**
 * Curtain part editorial plate: left and right pleated velvet curtains draw apart from the
 * center on scroll while gathering gently into compressed drapery folds along the frame rim.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const START_GAP = 4; // initial center slit percentage so warm spotlight glints at scroll 0
const OPEN_TRAVEL = 84; // outward xPercent travel of each curtain panel
const GATHER_SCALE = 0.62; // horizontal fabric compression when gathered at full open
const SCRUB = 0.9; // seconds the draw lags smoothly behind scroll
// ---------------------------------------------------------------------------------------------

const leftCurtain = document.querySelector('[data-left]');
const rightCurtain = document.querySelector('[data-right]');
const photo = document.querySelector('[data-photo]');
const openEl = document.querySelector('[data-open]');

// Establish starting state outside the scrubbed timeline so scroll 0 paints cleanly.
gsap.set(leftCurtain, { xPercent: -START_GAP, scaleX: 1 });
gsap.set(rightCurtain, { xPercent: START_GAP, scaleX: 1 });
gsap.set(photo, { scale: 1.09, filter: 'brightness(0.76) contrast(1.06)' });

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const pct = Math.round(START_GAP + self.progress * (100 - START_GAP));
      openEl.textContent = `${String(pct).padStart(2, '0')}%`;
    },
  },
});

timeline.to(leftCurtain, { xPercent: -OPEN_TRAVEL, scaleX: GATHER_SCALE, duration: 1, ease: 'power2.inOut' }, 0);
timeline.to(rightCurtain, { xPercent: OPEN_TRAVEL, scaleX: GATHER_SCALE, duration: 1, ease: 'power2.inOut' }, 0);
timeline.to(photo, { scale: 1, filter: 'brightness(1.04) contrast(1.04)', duration: 1, ease: 'power2.out' }, 0);
