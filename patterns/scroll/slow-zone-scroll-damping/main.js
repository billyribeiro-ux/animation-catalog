/**
 * Slow zone scroll damping.
 *
 * A 340vh zone is pinned with a sticky layer. Inside it, an input ruler pans at native
 * scroll pace while the plate row beneath pans at exactly half that distance, so equal
 * scroll buys half the movement. Hatched rails fade in to mark the region, a readout logs
 * input versus output distance, and a one-shot elastic spring greets the exit.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const ZONE_VH = 340; // height of the damped zone in viewport heights
const RULER_MULTIPLIER = 2; // the input ruler travels this times the plate distance
const SCRUB = 1.1; // seconds of lag between scroll and the pinned scene
const TICK_GAP = 25; // pixels between ruler ticks
const TICK_COUNT = 320; // generous tick budget so the ruler outlives its travel
const SPRING_DURATION = 1.15; // seconds for the exit badge spring
const SPRING_EASE = 'elastic.out(1, 0.45)';
// ---------------------------------------------------------------------------------------------

const rulerStrip = document.querySelector('[data-ruler]');
const cards = document.querySelector('[data-cards]');
const lane = document.querySelector('.lane');
const readout = document.querySelector('[data-readout]');
const rails = gsap.utils.toArray('[data-rail]');
const spring = document.querySelector('[data-spring]');

for (let index = 0; index < TICK_COUNT; index++) {
  const tick = document.createElement('div');
  const major = index % 10 === 0;
  const mid = !major && index % 5 === 0;
  tick.className = `tick ${major ? 'major' : mid ? 'mid' : 'minor'}`;
  if (major) tick.dataset.n = String(index);
  tick.style.marginRight = `${TICK_GAP}px`;
  rulerStrip.appendChild(tick);
}

// How far the plates must travel to cross the viewport with a little breathing room.
const travel = () => cards.scrollWidth + 8 * (window.innerWidth / 100) - window.innerWidth + 120;

const pad3 = (value) => String(Math.max(0, Math.round(value))).padStart(3, '0');

gsap.set(rails, { autoAlpha: 0 });

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '.zone',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    invalidateOnRefresh: true,
    onUpdate(self) {
      readout.textContent = `input ${pad3(self.progress * 100 * RULER_MULTIPLIER)}u · output ${pad3(self.progress * 100)}u`;
    },
  },
});

timeline.to(rails, { autoAlpha: 1, duration: 0.05, ease: 'none' }, 0);
timeline.to(rulerStrip, { x: () => -travel() * RULER_MULTIPLIER, ease: 'none' }, 0);
timeline.to(cards, { x: () => -travel(), ease: 'none' }, 0);
timeline.to(rails, { autoAlpha: 0, duration: 0.05, ease: 'none' }, 0.95);

// Resumption spring: a one-shot elastic arrival when the page leaves the zone for good.
const playSpring = () => {
  gsap.fromTo(
    spring,
    { autoAlpha: 0, scale: 0.55, rotation: -8 },
    { autoAlpha: 1, scale: 1, rotation: 0, duration: SPRING_DURATION, ease: SPRING_EASE, overwrite: true }
  );
};
const hideSpring = () => {
  gsap.to(spring, { autoAlpha: 0, scale: 0.55, duration: 0.25, ease: 'power2.in', overwrite: true });
};

ScrollTrigger.create({
  trigger: '.outro',
  start: 'top 62%',
  onEnter: playSpring,
  onEnterBack: playSpring,
  onLeaveBack: hideSpring,
});
