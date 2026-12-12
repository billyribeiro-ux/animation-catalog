/**
 * Tournament chess clock. Pressing Black's die-cast plunger sinks it, tips the walnut rocker
 * and starts White's split-flap digits counting down in real time; when White's time runs
 * out the tiny red pennant snaps flat on the spent clock and its lamp lights. One GSAP
 * timeline, replayed on every press.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PRESS_MS = 800; // milliseconds the plunger takes to sink
const PRESS_SINK = 24; // px the pressed plunger sinks into its well
const ROCKER_DEG = 5.5; // degrees the rocker tips when a plunger is pressed
const PRESS_END = 0.8; // seconds — the rocker has tipped and White's clock starts
const START_SECS = 1.1; // seconds left on White's clock when it starts running
const FLAG_MS = 130; // milliseconds the pennant snap takes
// ---------------------------------------------------------------------------------------------

const plR = document.querySelector('.plunger-right');
const plL = document.querySelector('.plunger-left');
const rocker = document.querySelector('[data-rocker]');
const leftDigits = document.querySelector('[data-left-digits]');
const leftWindow = document.querySelector('.window-left');
const pennant = document.querySelector('[data-pennant]');
const clock = document.querySelector('.clock');

const writeLeft = (remaining) => {
  const whole = Math.floor(remaining);
  const tenth = Math.floor((remaining * 10) % 10);
  leftDigits.textContent = `0:0${whole}.${tenth}`;
};

let busy = false;
const FLAG_AT = PRESS_END + START_SECS;

const timeline = gsap.timeline({
  paused: true,
  onComplete() {
    busy = false;
  },
});
timeline
  .add(() => leftWindow.classList.remove('is-spent'), 0)
  // The press: plunger sinks, its partner rises, the rocker tips.
  .to(plR, { y: PRESS_SINK, duration: PRESS_MS / 1000, ease: 'power2.inOut' }, 0)
  .to(plL, { y: -PRESS_SINK, duration: PRESS_MS / 1000, ease: 'power2.inOut' }, 0)
  .to(rocker, { rotation: ROCKER_DEG, duration: PRESS_MS / 1000, ease: 'power2.inOut' }, 0)
  // The clunk as the press bottoms out.
  .to(clock, { y: 3, duration: 0.06, ease: 'power2.out', yoyo: true, repeat: 1 }, PRESS_END - 0.05)
  // White's digits count down in real time from the moment the rocker tips.
  .eventCallback('onUpdate', () => {
    const elapsed = Math.max(0, timeline.time() - PRESS_END);
    writeLeft(Math.max(0, START_SECS - elapsed));
  })
  // Flagfall: the pennant snaps flat on the spent clock with a tiny bounce.
  .to(pennant, { rotation: -4, duration: FLAG_MS / 1000, ease: 'power3.in' }, FLAG_AT)
  .add(() => leftWindow.classList.add('is-spent'), FLAG_AT + FLAG_MS / 1000 * 0.4)
  .to(pennant, { rotation: 6, duration: (FLAG_MS * 0.6) / 1000, ease: 'power2.out' }, FLAG_AT + FLAG_MS / 1000)
  .to(pennant, { rotation: 0, duration: (FLAG_MS * 0.5) / 1000, ease: 'power2.in' }, FLAG_AT + (FLAG_MS * 1.6) / 1000);

plR.addEventListener('click', () => {
  if (busy) return;
  busy = true;
  timeline.restart();
});
