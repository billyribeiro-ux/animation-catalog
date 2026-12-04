/**
 * Typewriter carriage return. Clicking the carriage slams it back to the left margin with a
 * bell flash and a desk shake, the platen knobs spin and roll the finished page up out of
 * the feed, a fresh sheet settles, and the carriage glides home. The next click feeds the
 * first page back.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLAM = 0.42; // seconds for the carriage to slam the margin
const ROLL = 1.15; // seconds the platen takes to feed a full sheet
const RETURN_T = 0.75; // seconds for the carriage to glide back after the slam
const PARK = 0.62; // carriage rest position, as a share of the rail width
const SLIP = 1.6; // percent of a sheet the fresh page slips back as it settles
// ---------------------------------------------------------------------------------------------

const rail = document.querySelector('[data-rail]');
const carriage = document.querySelector('[data-carriage]');
const bell = document.querySelector('[data-bell]');
const knobs = [...document.querySelectorAll('[data-knob]')];
const stack = document.querySelector('[data-stack]');
const machine = document.querySelector('[data-machine]');
const sheetNo = document.querySelector('[data-sheetno]');

const NUMBERS = ['p. 214 · draft C', 'p. 215 · draft C'];

let parkX = 0;
let busy = false;
let rolled = false; // false: sheet one is at the platen

function park() {
  parkX = rail.clientWidth * PARK;
  if (!busy) gsap.set(carriage, { x: parkX });
}
park();
window.addEventListener('resize', park);

function cycle() {
  if (busy) return;
  busy = true;
  const dir = rolled ? -1 : 1; // 1 feeds sheet two up, -1 feeds sheet one back
  const target = rolled ? 0 : -50; // yPercent of the two-sheet stack

  const tl = gsap.timeline({
    onComplete() {
      busy = false;
    },
  });

  // Slam to the margin, ring the bell, shake the desk.
  tl.to(carriage, { x: 0, duration: SLAM, ease: 'power4.in' }, 0);
  tl.fromTo(
    bell,
    { opacity: 0.95, scale: 0.6 },
    { opacity: 0, scale: 2.4, duration: 0.4, ease: 'power1.out' },
    SLAM
  );
  tl.to(machine, { x: 5, duration: 0.05, ease: 'none' }, SLAM)
    .to(machine, { x: -4, duration: 0.05, ease: 'none' }, SLAM + 0.05)
    .to(machine, { x: 2, duration: 0.05, ease: 'none' }, SLAM + 0.1)
    .to(machine, { x: 0, duration: 0.06, ease: 'none' }, SLAM + 0.15);

  // Roll the platen: knobs turn, the finished page leaves, the fresh sheet arrives.
  tl.to(knobs, { rotation: dir * 360, duration: ROLL, ease: 'power2.inOut' }, SLAM + 0.12);
  tl.to(stack, { yPercent: target, duration: ROLL, ease: 'power2.inOut' }, SLAM + 0.12);
  tl.to(stack, { yPercent: target - dir * SLIP, duration: 0.16, ease: 'power1.inOut' }, SLAM + 0.12 + ROLL)
    .to(stack, { yPercent: target, duration: 0.22, ease: 'power1.out' }, SLAM + 0.12 + ROLL + 0.16);

  // The carriage glides home while the page settles.
  tl.to(carriage, { x: parkX, duration: RETURN_T, ease: 'power2.inOut' }, SLAM + 0.4);

  tl.call(
    () => {
      rolled = !rolled;
      sheetNo.textContent = rolled ? NUMBERS[1] : NUMBERS[0];
    },
    null,
    SLAM + 0.2
  );
}

rail.addEventListener('click', cycle);
