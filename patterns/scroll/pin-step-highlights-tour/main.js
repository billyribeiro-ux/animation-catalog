/**
 * Pinned screenshot tour.
 *
 * A dashboard mock is pinned while the scroll walks through four steps. A spotlight reticle
 * (a rounded box whose huge box-shadow dims everything else) is measured from the real
 * bounding boxes of the four feature elements and tweens between them; a numbered caption
 * card fades in beside each feature and hands off to the next. A step pill tracks the
 * current step from the scrub's progress, so the whole tour is a pure function of scroll.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the tour lags behind the scroll
const STEP_STARTS = [0.08, 0.34, 0.56, 0.8]; // timeline position each caption arrives
const STEP_ENDS = [0.26, 0.48, 0.7, 1.0]; // timeline position each caption hands off
const SPOT_PAD = 8; // breathing room around a highlighted feature
const MOVE_DURATION = 0.08; // duration of the lens travelling between features
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('.tour-track');
const windowEl = document.querySelector('[data-window]');
const spot = document.querySelector('[data-spot]');
const cards = gsap.utils.toArray('[data-card]');
const features = gsap.utils.toArray('[data-feature]');
const pill = document.querySelector('[data-pill]');

function rectOf(el) {
  const feature = el.getBoundingClientRect();
  const frame = windowEl.getBoundingClientRect();
  return {
    left: feature.left - frame.left - SPOT_PAD,
    top: feature.top - frame.top - SPOT_PAD,
    width: feature.width + SPOT_PAD * 2,
    height: feature.height + SPOT_PAD * 2,
  };
}

let rects = features.map(rectOf);
function snapSpot(index) {
  const r = rects[index];
  gsap.set(spot, { left: r.left, top: r.top, width: r.width, height: r.height });
}

gsap.set(spot, { autoAlpha: 0 });
gsap.set(cards, { autoAlpha: 0, y: 10 });
snapSpot(0);

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      const step = STEP_STARTS.reduce((acc, at, i) => (p >= at - 0.02 ? i : acc), 0);
      pill.textContent = `Step ${step + 1} / 4`;
    },
  },
});

timeline.to(spot, { autoAlpha: 1, duration: 0.06, ease: 'power1.out' }, 0.01);

cards.forEach((card, i) => {
  const arrive = STEP_STARTS[i];
  const leave = STEP_ENDS[i];
  timeline.to(card, { autoAlpha: 1, y: 0, duration: 0.07, ease: 'power2.out' }, arrive);
  if (i < cards.length - 1) {
    timeline.to(card, { autoAlpha: 0, y: -6, duration: 0.06, ease: 'power2.in' }, leave);
    timeline.to(spot, {
      ...rects[i + 1],
      duration: MOVE_DURATION,
      ease: 'power2.inOut',
      onStart: () => {
        current = i + 1;
      },
    }, leave);
  }
});

// Rects are captured once; keep the lens honest if the window resizes mid-tour.
let current = 0;
window.addEventListener('resize', () => {
  rects = features.map(rectOf);
  snapSpot(current);
});
