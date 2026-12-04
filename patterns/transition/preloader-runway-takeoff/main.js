/**
 * Runway take-off preloader: a cargo plane rolls down a runway progress line — the dashed
 * centreline strobes faster under it and a percentage counter climbs — then it pitches up,
 * lifts off, and the two asphalt lids part to reveal the page. A slow ambient drift, blinking
 * beacon and drifting clouds keep the page alive afterwards.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ROLL_SECONDS = 3.0; // seconds of ground roll from 0 to 100 percent
const LIFT_AT = 2.82; // timeline moment the plane pitches up
const LID_SECONDS = 0.9; // seconds the two lids take to part
const TOP_SPEED_KTS = 142; // readout ceiling in knots
const DASH_TRAVEL = 1400; // px the centreline dashes crawl at 100 percent
// ---------------------------------------------------------------------------------------------

const plane = document.querySelector('[data-plane]');
const lidTop = document.querySelector('[data-lid-top]');
const lidBottom = document.querySelector('[data-lid-bottom]');
const pct = document.querySelector('[data-pct]');
const kt = document.querySelector('[data-kt]');
const centerline = document.querySelector('[data-centerline]');
const replayButton = document.querySelector('[data-replay]');
const readouts = '.readout, .callout, .brandline';

const roll = { p: 0 };
const setPlaneX = gsap.quickSetter(plane, 'x', 'px');
let master = null;
let ambient = null;

function onRoll() {
  const p = roll.p;
  setPlaneX(window.innerWidth * 0.58 * p);
  pct.textContent = String(Math.round(p * 100)).padStart(3, '0');
  kt.textContent = String(Math.round(p * TOP_SPEED_KTS)).padStart(3, '0');
  centerline.style.backgroundPositionX = -(p * p * DASH_TRAVEL) + 'px';
}

function buildMaster() {
  roll.p = 0;
  onRoll();
  const tl = gsap.timeline();
  tl.to(roll, { p: 1, duration: ROLL_SECONDS, ease: 'power1.in', onUpdate: onRoll }, 0)
    .to(plane, { rotation: -13, duration: 0.55, ease: 'power2.out' }, LIFT_AT)
    .to(plane, { y: -window.innerHeight * 0.6, duration: 1.15, ease: 'power2.in' }, LIFT_AT + 0.05)
    .to(lidTop, { yPercent: -101, duration: LID_SECONDS, ease: 'power4.inOut' }, ROLL_SECONDS + 0.35)
    .to(lidBottom, { yPercent: 101, duration: LID_SECONDS, ease: 'power4.inOut' }, ROLL_SECONDS + 0.35)
    .to(readouts, { autoAlpha: 0, duration: 0.35 }, ROLL_SECONDS + 0.3)
    .add(() => {
      ambient = gsap.to(plane, {
        x: '+=170',
        y: '-=120',
        duration: 3.4,
        ease: 'sine.inOut',
        yoyo: true,
        repeat: -1,
      });
    }, ROLL_SECONDS + 1.1);
  return tl;
}

function reset() {
  if (ambient) {
    ambient.kill();
    ambient = null;
  }
  if (master) master.kill();
  gsap.set(plane, { x: 0, y: 0, rotation: 0 });
  gsap.set([lidTop, lidBottom], { yPercent: 0 });
  gsap.set(readouts, { autoAlpha: 1 });
  master = buildMaster();
}

replayButton.addEventListener('click', reset);
master = buildMaster();
