/**
 * Masquerade mask lift-off. A giant golden mask (with its red hanging ribbon) covers the
 * ballroom page. On click it pulls down for a beat, then lifts off the top of the frame on
 * its ribbon, a torn slice of the old scene clinging and stretching beneath it, revealing
 * the light atelier page underneath. One paused timeline plays on the trigger; the reset
 * button on the new page re-arms it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ANTICIPATION = 0.3; // seconds the mask pulls down before rising
const LIFT_START = 0.32; // seconds after the click when the lift begins
const LIFT_DURATION = 1.42; // seconds the mask takes to leave the frame
const LIFT_TRAVEL = -126; // vh the mask travels upward
const LIFT_DRIFT = 9; // vw of sideways drift on the way out
const SLICE_STRETCH = 1.32; // how far the clinging slice stretches
// ---------------------------------------------------------------------------------------------

const group = document.querySelector('[data-mask-group]');
const slice = document.querySelector('[data-slice]');
const threads = document.querySelector('[data-threads]');
const oldScene = document.querySelector('[data-scene-old]');
const trigger = document.querySelector('[data-trigger]');
const resetBtn = document.querySelector('[data-reset]');
const plateNew = document.querySelector('[data-plate-new]');
const titleLines = gsap.utils.toArray('[data-title-line]');
const ledeNew = document.querySelector('[data-lede-new]');
const kickerNew = document.querySelector('[data-kicker-new]');
const plateCap = document.querySelector('[data-plate-cap]');

const startState = () => {
  gsap.set(group, { x: '0vw', y: '0vh', rotation: 0 });
  gsap.set([slice, threads], { autoAlpha: 0, scaleY: 1, skewX: 0, transformOrigin: 'top left' });
  gsap.set(oldScene, { autoAlpha: 1 });
  gsap.set(trigger, { autoAlpha: 1 });
  gsap.set(plateNew, { clipPath: 'inset(0% 100% 0% 0%)' });
  gsap.set(titleLines, { yPercent: 120 });
  gsap.set([ledeNew, kickerNew, plateCap, resetBtn], { autoAlpha: 0, y: 16 });
};

let timeline = null;
const buildTimeline = () => {
  timeline = gsap.timeline({ paused: true });
  timeline
    .to(group, { y: '2.4vh', rotation: 1.8, duration: ANTICIPATION, ease: 'power2.out' }, 0)
    .to([slice, threads], { autoAlpha: 1, duration: 0.16, ease: 'none' }, LIFT_START - 0.02)
    .to(oldScene, { autoAlpha: 0, duration: 0.5, ease: 'power1.in' }, LIFT_START)
    .to(trigger, { autoAlpha: 0, duration: 0.3, ease: 'power1.in' }, LIFT_START)
    .to(
      group,
      {
        y: `${LIFT_TRAVEL}vh`,
        x: `${LIFT_DRIFT}vw`,
        rotation: -9,
        duration: LIFT_DURATION,
        ease: 'power2.in',
      },
      LIFT_START
    )
    .to(slice, { scaleY: SLICE_STRETCH, skewX: 2, duration: 0.8, ease: 'power1.out' }, LIFT_START + 0.02)
    .to(plateNew, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.55, ease: 'power3.out' }, 1.15)
    .to(titleLines, { yPercent: 0, duration: 0.5, ease: 'power4.out', stagger: 0.09 }, 1.35)
    .to(ledeNew, { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power2.out' }, 1.45)
    .to(kickerNew, { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power2.out' }, 1.58)
    .to(plateCap, { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power2.out' }, 1.62)
    .to(resetBtn, { autoAlpha: 1, y: 0, duration: 0.25, ease: 'power2.out' }, 1.7);
};

trigger.addEventListener('click', () => {
  if (!timeline.isActive()) timeline.play(0);
});
resetBtn.addEventListener('click', () => {
  startState();
  buildTimeline();
});

startState();
buildTimeline();
