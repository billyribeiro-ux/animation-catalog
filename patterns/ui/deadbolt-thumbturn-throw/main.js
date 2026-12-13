/**
 * Deadbolt thumbturn throw. Clicking the thumbturn plays a short mechanical sequence: a
 * quarter turn of the knob (and the cam in the cutaway) drags the brass bolt out of the
 * mortice, the bolt overshoots and seats hard in the strike plate with a thunk — a quick
 * jolt of the whole door and a flash on the strike plate — and the LEDs flip to red.
 * Clicking again reverses the move for another take.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TURN_TIME = 0.9;   // seconds for the quarter turn of the knob and cam
const THROW_START = 0.25; // seconds in before the bolt starts to move
const THROW_TIME = 0.9;  // seconds of bolt travel into the strike plate
const OVERSHOOT = 5;     // px the bolt overshoots before it seats
// -----------------------------------------------------------------------------------------------

const button = document.querySelector('.thumbturn');
const knob = document.querySelector('[data-knob]');
const cam = document.querySelector('[data-cam]');
const bolt = document.querySelector('[data-bolt]');
const rack = document.querySelector('[data-rack]');
const doorway = document.querySelector('.doorway');
const strike = document.querySelector('.strike');
const plaqueLed = document.querySelector('[data-led]');
const chipLed = document.querySelector('[data-chip-led]');
const chip = document.querySelector('[data-state]');

const RETRACT = 88; // px: bolt hidden in the mortice
const THROWN = 2;   // px: bolt seated in the strike plate

gsap.set(bolt, { x: RETRACT });
gsap.set(rack, { x: RETRACT - 2 });

function setChip(text, red) {
  chip.textContent = text;
  plaqueLed.classList.toggle('is-red', red);
  chipLed.classList.toggle('is-red', red);
}

const tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.inOut' } });
const IMPACT = THROW_START + THROW_TIME;
tl.to([knob, cam], { rotation: 90, duration: TURN_TIME, ease: 'power3.inOut' }, 0.3)
  .to([bolt, rack], { x: THROWN, duration: THROW_TIME, ease: 'power1.in' }, THROW_START)
  .to([bolt, rack], { x: THROWN - OVERSHOOT, duration: 0.07, ease: 'power1.out' }, IMPACT)
  .to([bolt, rack], { x: THROWN, duration: 0.1, ease: 'power2.in' }, IMPACT + 0.07)
  .fromTo(strike, { filter: 'brightness(1.7)' }, { filter: 'brightness(1)', duration: 0.24, ease: 'power1.out' }, IMPACT)
  .to(doorway, { x: -3, duration: 0.05, ease: 'power1.out' }, IMPACT)
  .to(doorway, { x: 2, duration: 0.05, ease: 'power1.inOut' }, IMPACT + 0.05)
  .to(doorway, { x: 0, duration: 0.07, ease: 'power1.out' }, IMPACT + 0.1)
  .call(() => setChip('LOCKED · GOODNIGHT', true), null, IMPACT + 0.15);

tl.eventCallback('onReverseComplete', () => setChip('UNLOCKED · CLICK TO LOCK', false));

let locked = false;
button.addEventListener('click', () => {
  locked = !locked;
  if (locked) {
    setChip('THROWING THE BOLT…', false);
    tl.timeScale(1);
    tl.play();
  } else {
    setChip('UNLOCKING…', false);
    tl.timeScale(1.5);
    tl.reverse();
  }
});
