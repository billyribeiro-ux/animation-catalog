/**
 * Pinned steps. The section pins while a single scrubbed tween advances a step counter with a
 * `steps()` ease, so progress snaps between whole states instead of gliding. Each snap triggers
 * one short, non-scrubbed change: the numeral rolls, the picture wipes in, the list and the
 * segmented bar switch.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the counter lags behind the scroll
const PIN_LENGTH = 3; // viewports of scroll the section stays pinned
const ROLL = 0.5; // seconds for the numeral to roll to the next step
const WIPE = 0.55; // seconds for the next picture to wipe across the frame
// ---------------------------------------------------------------------------------------------

const rows = [...document.querySelectorAll('.row')];
const shots = [...document.querySelectorAll('.shot')];
const segments = [...document.querySelectorAll('.segs i')];
const roll = document.querySelector('[data-roll]');
const N = rows.length;
const state = { step: 0 };
let shown = 0;
let zIndex = 1;

// One function owns the whole look of a step, so a snap can land anywhere without drift.
const show = (k, instant = false) => {
  shown = k;
  rows.forEach((row, i) => row.classList.toggle('is-on', i === k));
  segments.forEach((segment, i) => segment.classList.toggle('is-on', i <= k));
  gsap.to(roll, { yPercent: (-k * 100) / N, duration: instant ? 0 : ROLL, ease: 'power4.out' });
  gsap.set(shots[k], { zIndex: ++zIndex, autoAlpha: 1 });
  gsap.fromTo(
    shots[k],
    { clipPath: 'inset(0 100% 0 0)' },
    {
      clipPath: 'inset(0 0% 0 0)',
      duration: instant ? 0 : WIPE,
      ease: 'power3.inOut',
      onComplete: () => shots.forEach((shot, i) => i !== shown && gsap.set(shot, { autoAlpha: 0 })),
    },
  );
};
show(0, true);

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-scene]',
    start: 'top top',
    end: () => `+=${window.innerHeight * PIN_LENGTH}`,
    pin: true,
    scrub: SCRUB,
    anticipatePin: 1,
    invalidateOnRefresh: true,
  },
});
// steps(N - 1) snaps to each whole number at equal intervals: step i owns the ith slice of the pin.
timeline.to(state, {
  step: N - 1,
  duration: 1,
  ease: `steps(${N - 1})`,
  onUpdate: () => {
    const k = Math.round(state.step);
    if (k !== shown) show(k);
  },
});
