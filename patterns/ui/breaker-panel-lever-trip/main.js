/**
 * Consumer unit trip. A clock-driven fault sequence: the row of breaker levers stands up
 * under cold fluorescent light, one circuit overloads and its lever snaps down with a red
 * flag, the tube stutters twice, and the room beyond the panel goes black — leaving the unit
 * lit only by its pilot lamp, the red trip glow and the inspection lamp over the log.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TRIP_AT = 2.1;  // seconds in when the lever snaps down
const FLICK_AT = 2.5; // seconds in when the fluorescent starts to stutter
const BLACK_AT = 3.55; // seconds in when the room goes black
const TRIP_INDEX = 6; // which breaker trips (GARAGE S)
// -----------------------------------------------------------------------------------------------

const scene = document.querySelector('.scene');
const breakers = [...document.querySelectorAll('.mcb')];
const lever = breakers[TRIP_INDEX].querySelector('.lever');
const flag = breakers[TRIP_INDEX].querySelector('.flag');
const tripglow = document.querySelector('[data-tripglow]');
const blackout = document.querySelector('[data-blackout]');
const tube = document.querySelector('.tube');
const fluoro = document.querySelector('.fluoro');
const stateChip = document.querySelector('[data-state]');
const loadChip = document.querySelector('[data-load]');
const logLine = document.querySelector('[data-log]');

gsap.set('.flag', { opacity: 0, y: 5 });

// put the red trip glow over the tripped breaker
function placeTripGlow() {
  const box = breakers[TRIP_INDEX].getBoundingClientRect();
  const host = scene.getBoundingClientRect();
  tripglow.style.left = `${box.left - host.left + box.width / 2 - 100}px`;
  tripglow.style.top = `${box.top - host.top - 40}px`;
}
placeTripGlow();
window.addEventListener('resize', placeTripGlow);

// idle fluorescent breath, on its own layer so it never fights the flicker tween
gsap.to('.tube-wrap', { opacity: 0.84, duration: 1.5, yoyo: true, repeat: -1, ease: 'sine.inOut' });

const load = { amps: 11.6 };
const writeLoad = () => {
  loadChip.textContent = `${load.amps.toFixed(1)} A`;
};

function tripState() {
  stateChip.textContent = 'TRIP · GARAGE S';
  stateChip.classList.remove('ok');
  stateChip.classList.add('bad');
  logLine.textContent = '21:04:12 — MCB 7 GARAGE S · overload trip, load 11.6 A';
  document.querySelectorAll('.labels span')[TRIP_INDEX + 1].classList.add('tripped');
}

const tl = gsap.timeline();
tl.to(lever, { rotation: 180, duration: 0.11, ease: 'power4.in' }, TRIP_AT)
  .to(lever, { rotation: 174, duration: 0.05, ease: 'power2.out' }, TRIP_AT + 0.11)
  .to(lever, { rotation: 180, duration: 0.06, ease: 'power2.in' }, TRIP_AT + 0.16)
  .to(flag, { opacity: 1, y: 0, duration: 0.12 }, TRIP_AT + 0.04)
  .call(tripState, null, TRIP_AT + 0.02)
  .to(tripglow, { opacity: 1, duration: 0.3 }, TRIP_AT + 0.1)
  .to([tube, fluoro], {
    keyframes: [
      { opacity: 0.12, duration: 0.09 },
      { opacity: 0.95, duration: 0.14 },
      { opacity: 0.25, duration: 0.07 },
      { opacity: 0.9, duration: 0.18 },
      { opacity: 0.06, duration: 0.09 },
      { opacity: 0.5, duration: 0.16 },
      { opacity: 0.05, duration: 0.1 },
    ],
  }, FLICK_AT)
  .to(blackout, { opacity: 0.82, duration: 0.16, ease: 'power1.in' }, BLACK_AT)
  .to([tube, fluoro], { opacity: 0.02, duration: 0.1 }, BLACK_AT)
  .to(['[data-pilot]', '[data-moon]', '[data-lamp]'], { opacity: 1, duration: 0.5 }, BLACK_AT + 0.05)
  .to(load, { amps: 3.4, duration: 0.5, onUpdate: writeLoad }, BLACK_AT)
  .to(tripglow, { opacity: 1, duration: 0.25 }, BLACK_AT + 0.1)
  .to(tripglow, { opacity: 0.45, duration: 0.6, yoyo: true, repeat: -1, ease: 'sine.inOut' }, BLACK_AT + 0.5)
  .to(stateChip, { opacity: 0.55, duration: 0.55, yoyo: true, repeat: -1, ease: 'sine.inOut' }, BLACK_AT + 0.8);
