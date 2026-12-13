/**
 * Vacuum feeder sheet lift. On the pressroom bench the suction head drops onto the paper
 * pile, the vacuum gauge swings and the top sheet lifts with a flex; the gripper bar races
 * out of the press mouth and carries the sheet into the throat while the old proof flutters
 * off the delivery pile; the fresh sheet slaps down square over the whole bench as the new
 * page. One paused timeline plays on the trigger; the reset button on the new page re-arms it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SUCTION_DROP = 0.34; // seconds for the suction head to reach the pile
const SHEET_LIFT = 0.6; // seconds the top sheet takes to flex up off the pile
const GRAB_AT = 1.3; // seconds after the click the gripper seizes the sheet
const SLAP_AT = 1.64; // seconds after the click the new sheet starts slapping down
// ---------------------------------------------------------------------------------------------

const head = document.querySelector('[data-head]');
const needle = document.querySelector('[data-needle]');
const pileTop = document.querySelector('[data-pile-top]');
const pileShadow = document.querySelector('[data-pile-shadow]');
const gripper = document.querySelector('[data-gripper]');
const streaks = document.querySelector('[data-streaks]');
const sheetOld = document.querySelector('[data-sheet-old]');
const sheetNew = document.querySelector('[data-sheet-new]');
const impact = document.querySelector('[data-impact]');
const panelLamp = document.querySelector('[data-panel-lamp]');
const panelCount = document.querySelector('[data-panel-count]');
const resetBtn = document.querySelector('[data-reset]');

const count = { n: 208 };
const writeCount = () => {
  panelCount.textContent = `sheet ${Math.round(count.n)} / 260`;
};

const startState = () => {
  count.n = 208;
  writeCount();
  gsap.set(head, { y: '0vh' });
  gsap.set(needle, { rotation: -58, transformOrigin: '50% 100%' });
  gsap.set(pileTop, { x: '0vw', y: '0vh', rotation: 0, skewY: 0, autoAlpha: 1 });
  gsap.set(pileShadow, { autoAlpha: 0.55, scaleX: 1 });
  gsap.set(gripper, { x: '0vw', autoAlpha: 1 });
  gsap.set(streaks, { autoAlpha: 0 });
  gsap.set(sheetOld, { x: '0vw', y: '0vh', rotation: -0.6, autoAlpha: 1 });
  gsap.set(sheetNew, { clipPath: 'inset(0% 100% 0% 52%)', scale: 1.05, rotation: -1.2 });
  gsap.set(impact, { autoAlpha: 0 });
  gsap.set(resetBtn, { autoAlpha: 0, y: 12 });
  panelLamp.classList.remove('is-run');
};

let timeline = null;
const buildTimeline = () => {
  timeline = gsap.timeline({ paused: true });
  timeline
    .to(head, { y: '5vh', duration: SUCTION_DROP, ease: 'power2.in' }, 0.04)
    .to(needle, { rotation: 42, duration: 0.3, ease: 'power2.out' }, 0.38)
    .add(() => panelLamp.classList.add('is-run'), 0.4)
    .to(pileTop, { y: '-15vh', rotation: -2.6, skewY: -1.6, duration: SHEET_LIFT, ease: 'power2.out' }, 0.42)
    .to(head, { y: '-15vh', duration: SHEET_LIFT, ease: 'power2.out' }, 0.42)
    .to(pileShadow, { autoAlpha: 0, scaleX: 0.6, duration: 0.5, ease: 'power1.out' }, 0.42)
    .to(gripper, { x: '17vw', duration: 0.42, ease: 'power2.inOut' }, 0.72)
    .to(streaks, { autoAlpha: 0.9, duration: 0.12, ease: 'none' }, 0.74)
    .to(streaks, { autoAlpha: 0, duration: 0.18, ease: 'none' }, 1.14)
    .to(pileTop, { x: '-34vw', y: '6vh', rotation: 1.8, skewY: 0, duration: 0.34, ease: 'power2.in' }, GRAB_AT)
    .to(gripper, { x: '-6vw', duration: 0.34, ease: 'power2.in' }, GRAB_AT)
    .to(pileTop, { autoAlpha: 0, duration: 0.14, ease: 'none' }, 1.52)
    .to(gripper, { autoAlpha: 0, duration: 0.14, ease: 'none' }, 1.56)
    .to(head, { y: '6vh', duration: 0.26, ease: 'power2.out' }, 1.3)
    .to(needle, { rotation: -20, duration: 0.4, ease: 'power2.inOut' }, 1.34)
    .to(sheetOld, { y: '-38vh', x: '-7vw', duration: 0.42, ease: 'power1.in' }, 1.38)
    .to(sheetOld, { rotation: -8, duration: 0.42, ease: 'none' }, 1.38)
    .to(sheetOld, { autoAlpha: 0, duration: 0.14, ease: 'none' }, 1.66)
    .to(count, { n: 209, duration: 0.28, ease: 'power1.inOut', onUpdate: writeCount }, 1.56)
    .to(sheetNew, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.34, ease: 'power2.out' }, SLAP_AT)
    .to(sheetNew, { scale: 1, rotation: 0, duration: 0.3, ease: 'power3.out' }, SLAP_AT)
    .fromTo(impact, { autoAlpha: 0 }, { autoAlpha: 0.55, duration: 0.08, ease: 'none' }, 1.7)
    .to(impact, { autoAlpha: 0, duration: 0.26, ease: 'none' }, 1.78)
    .to(resetBtn, { autoAlpha: 1, y: 0, duration: 0.14, ease: 'power1.out' }, 1.86);
};

document.querySelector('.feeder-trigger').addEventListener('click', () => {
  if (!timeline.isActive()) timeline.play(0);
});
resetBtn.addEventListener('click', () => {
  startState();
  buildTimeline();
});

startState();
buildTimeline();
