/**
 * Pay-and-display kiosk. Pressing the amber button confirms the tariff, the thermal printer
 * feeds a paper strip up out of the serrated slot in stepped burps (one burp per printed
 * line), then the strip tears off the edge, tips forward and settles in the collection tray
 * while the LCD flips to its expiry readout. One GSAP timeline, replayed on every press.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FEED_AT = 0.3; // seconds after the press when the feed starts
const FEED_MS = 1200; // duration of the stepped paper feed
const FEED_STEPS = 9; // burps the printer makes while feeding the strip
const TEAR_AT = 1.5; // seconds after the press when the strip tears off
const FALL_MS = 430; // milliseconds the torn ticket takes to settle in the tray
const LIE_ANGLE = 62; // degrees the ticket tips back as it lands in the tray
// ---------------------------------------------------------------------------------------------

const machine = document.querySelector('.machine');
const paper = document.querySelector('[data-paper]');
const tray = document.querySelector('.tray');
const led = document.querySelector('[data-led]');
const btn = document.querySelector('.print-btn');
const btnLabel = document.querySelector('[data-btn-label]');
const stateA = document.querySelector('.lcd.state-a');
const stateB = document.querySelector('.lcd.state-b');
const stateC = document.querySelector('.lcd.state-c');
const barFill = document.querySelector('[data-bar]');

let timeline = null;

function build() {
  if (timeline) return;
  // Measure the strip at its natural height, then park it collapsed inside the slot.
  paper.style.height = 'auto';
  const paperH = paper.offsetHeight;
  paper.style.height = '0px';
  // How far the torn ticket travels to land base-down inside the tray.
  const machineBox = machine.getBoundingClientRect();
  const restBottom = machineBox.bottom - machineBox.height * 0.556;
  const trayBox = tray.getBoundingClientRect();
  const drop = trayBox.top + trayBox.height * 0.82 - restBottom + paperH * 0.04;

  timeline = gsap.timeline({
    paused: true,
    onComplete() {
      btn.disabled = false;
      btn.classList.remove('is-busy');
      btnLabel.textContent = 'PRINT';
    },
  });

  timeline
    // The press.
    .to(btn, { scale: 0.93, duration: 0.1, ease: 'power2.out' }, 0)
    .to(btn, { scale: 1, duration: 0.42, ease: 'elastic.out(1.1, 0.55)' }, 0.12)
    .add(() => {
      btnLabel.textContent = 'PRINTING';
    }, 0)
    .add(() => led.classList.add('is-amber'), 0.2)
    .to(stateA, { autoAlpha: 0, duration: 0.16 }, 0.02)
    .to(stateB, { autoAlpha: 1, duration: 0.16 }, 0.12)
    // The feed: stepped ease gives one visible burp per printed line.
    .fromTo(paper, { height: 0 }, { height: paperH, duration: FEED_MS / 1000, ease: `steps(${FEED_STEPS})` }, FEED_AT)
    .fromTo(barFill, { scaleX: 0 }, { scaleX: 1, duration: FEED_MS / 1000, ease: `steps(${FEED_STEPS})` }, FEED_AT)
    .to(paper, { rotation: -1.5, duration: 0.55, ease: 'sine.inOut' }, FEED_AT)
    .to(paper, { rotation: 0.7, duration: 0.62, ease: 'sine.inOut' }, FEED_AT + 0.55)
    // The tear off the serrated edge.
    .to(paper, { rotation: -5, duration: 0.09, ease: 'power3.out' }, TEAR_AT)
    .to(stateB, { autoAlpha: 0, duration: 0.14 }, TEAR_AT + 0.02)
    .to(stateC, { autoAlpha: 1, duration: 0.14 }, TEAR_AT + 0.1)
    .add(() => {
      led.classList.remove('is-amber');
      led.classList.add('is-green');
    }, TEAR_AT + 0.15)
    .add(() => {
      btnLabel.textContent = 'PRINT';
    }, TEAR_AT + 0.55)
    // The fall into the tray, tipped back as it lies down, with one small bounce.
    .to(paper, { y: drop, rotation: 2.4, rotationX: LIE_ANGLE, duration: FALL_MS / 1000, ease: 'power2.in' }, TEAR_AT + 0.09)
    .to(paper, { y: drop - 12, rotationX: LIE_ANGLE - 7, duration: 0.1, ease: 'power2.out' }, TEAR_AT + 0.09 + FALL_MS / 1000)
    .to(paper, { y: drop, rotationX: LIE_ANGLE, duration: 0.13, ease: 'power2.in' }, TEAR_AT + 0.09 + FALL_MS / 1000 + 0.1);
}

btn.addEventListener('click', () => {
  if (!timeline || btn.disabled) return;
  btn.disabled = true;
  btn.classList.add('is-busy');
  timeline.restart();
});

build();
document.fonts.ready.then(build);
