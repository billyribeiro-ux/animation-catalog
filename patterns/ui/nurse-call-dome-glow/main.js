/**
 * Nurse-call dome glow.
 *
 * A ward corridor at night. One repeating GSAP timeline plays the shift on the page clock:
 * a bedside call wakes the dome light above room 306 in white, the call escalates and the
 * light deepens to red, and the nurses' desk panel restacks the room to the top of its list
 * in amber with a reset chip until a nurse clears it. The timeline stays paused until the
 * fonts are ready and a frame has painted, which is the same mark the gate's capture clock
 * uses, so every still lands on its planned stage.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const CALL_AT = 1.6; // seconds on the page clock when the bedside call is placed
const WAKE_TIME = 0.45; // seconds the dome takes to wake to full white
const URGENT_AT = 2.85; // seconds when the call escalates and the dome deepens to red
const DEEPEN_TIME = 0.45; // seconds the white light takes to deepen to red
const STACK_TIME = 0.38; // seconds the desk row takes to restack to the top
const RESET_AT = 8.6; // seconds when the auto-demo reset plays
const RESET_FADE = 0.55; // seconds the red light takes to clear
const LOOP_HOLD = 1.8; // quiet seconds held before the next call
const CLOCK_BASE = 2 * 3600 + 14 * 60; // the shift clock starts at 02:14:00
// ---------------------------------------------------------------------------------------------

const PERIOD = RESET_AT + RESET_FADE + LOOP_HOLD;

const stage = document.querySelector('.stage');
const rowEls = [...document.querySelectorAll('.row')];
const heroRow = document.querySelector('.row[data-room="306"]');
const heroDot = heroRow.querySelector('.dot');
const heroState = heroRow.querySelector('.state');
const heroElapsed = heroRow.querySelector('.elapsed');
const heroChip = heroRow.querySelector('.chip');
const clockEl = document.querySelector('[data-clock]');
const lightWhite = document.querySelector('[data-light-white]');
const lightRed = document.querySelector('[data-light-red]');
const lensWhite = document.querySelector('[data-lens-white]');
const lensRed = document.querySelector('[data-lens-red]');

// Fit the 1280x720 stage into whatever window it is given.
const fit = () => {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  stage.style.setProperty('--fit', scale.toFixed(4));
};
fit();
window.addEventListener('resize', fit);

const ROW_LOOK = {
  quiet: { row: 'rgba(255,255,255,0)', dot: '#2e3c4d', state: '#8fa0b2' },
  call: { row: 'rgba(235,243,255,0.08)', dot: '#f2f7ff', state: '#f2f7ff' },
  urgent: { row: 'rgba(255,176,32,0.11)', dot: '#ffb020', state: '#ffc25e' },
};

const setRowLook = (look) => {
  gsap.to(heroRow, { backgroundColor: look.row, duration: 0.3, ease: 'power1.out' });
  gsap.to(heroDot, { backgroundColor: look.dot, duration: 0.3 });
  gsap.to(heroState, { color: look.state, duration: 0.3 });
};

const swapWord = (text, delay) => {
  gsap.delayedCall(delay, () => {
    heroState.textContent = text;
    gsap.fromTo(
      heroState,
      { autoAlpha: 0, y: 7 },
      { autoAlpha: 1, y: 0, duration: 0.24, ease: 'power2.out' }
    );
  });
};

const restack = (toTop) => {
  const state = Flip.getState(rowEls);
  heroRow.style.order = toTop ? '-1' : '';
  Flip.from(state, { duration: STACK_TIME, ease: 'power2.inOut' });
};

let pulse = null;

const tl = gsap.timeline({ paused: true, repeat: -1 });

// A call is placed: the dome wakes in white and the desk marks the room.
tl.to(lightWhite, { opacity: 1, duration: WAKE_TIME, ease: 'power2.out' }, CALL_AT)
  .to(lensWhite, { opacity: 1, duration: WAKE_TIME, ease: 'power2.out' }, CALL_AT)
  .call(() => {
    setRowLook(ROW_LOOK.call);
    swapWord('Call', 0.05);
  }, null, CALL_AT + 0.05)

  // The call escalates: the dome deepens to red and the desk stacks the room in amber.
  .to(lightRed, { opacity: 1, duration: DEEPEN_TIME, ease: 'power1.out' }, URGENT_AT)
  .to(lightWhite, { opacity: 0, duration: DEEPEN_TIME, ease: 'power1.out' }, URGENT_AT)
  .to(lensRed, { opacity: 1, duration: DEEPEN_TIME }, URGENT_AT)
  .to(lensWhite, { opacity: 0, duration: DEEPEN_TIME }, URGENT_AT)
  .call(() => {
    restack(true);
    setRowLook(ROW_LOOK.urgent);
    swapWord('Urgent', 0.12);
    gsap.fromTo(
      heroChip,
      { autoAlpha: 0, y: 5 },
      { autoAlpha: 1, y: 0, duration: 0.28, delay: 0.16, ease: 'power2.out' }
    );
    pulse = gsap.to(heroDot, {
      scale: 1.45,
      opacity: 0.5,
      duration: 0.7,
      yoyo: true,
      repeat: -1,
      ease: 'sine.inOut',
      delay: DEEPEN_TIME,
    });
  }, null, URGENT_AT)

  // A nurse presses reset: the light clears and the desk returns to quiet.
  .call(() => {
    gsap.fromTo(
      heroChip,
      { scale: 1 },
      { scale: 0.9, duration: 0.09, yoyo: true, repeat: 1, ease: 'power1.inOut' }
    );
  }, null, RESET_AT)
  .call(() => {
    if (pulse) {
      pulse.kill();
      pulse = null;
    }
    gsap.to(heroDot, { scale: 1, opacity: 1, duration: 0.2 });
    gsap.to([lightWhite, lightRed, lensWhite, lensRed], {
      opacity: 0,
      duration: RESET_FADE,
      ease: 'power2.in',
    });
    gsap.to(heroChip, { autoAlpha: 0, duration: 0.25 });
    heroElapsed.textContent = '';
    setRowLook(ROW_LOOK.quiet);
    swapWord('Quiet', 0.1);
    restack(false);
  }, null, RESET_AT + 0.15);

// The desk clock and the call's elapsed time read off the same timeline.
const pad = (value) => String(value).padStart(2, '0');
let lastClock = '';
let lastElapsed = '';

gsap.ticker.add(() => {
  const total = tl.totalTime();
  const wall = CLOCK_BASE + total;
  const clock = `${pad(Math.floor(wall / 3600) % 24)}:${pad(Math.floor(wall / 60) % 60)}:${pad(
    Math.floor(wall) % 60
  )}`;
  if (clock !== lastClock) {
    clockEl.textContent = clock;
    lastClock = clock;
  }
  const phase = total % PERIOD;
  const elapsed = phase - CALL_AT;
  const text = elapsed >= 0 && phase < RESET_AT ? `00:${pad(Math.floor(elapsed))}` : '';
  if (text !== lastElapsed) {
    heroElapsed.textContent = text;
    lastElapsed = text;
  }
});

// Latch the timeline to the fonts-ready mark, where the gate's capture clock starts.
document.fonts.ready.then(() => {
  requestAnimationFrame(() => tl.play(0));
});
