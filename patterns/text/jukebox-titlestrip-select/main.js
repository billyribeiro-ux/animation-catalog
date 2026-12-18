/**
 * Jukebox titlestrip select.
 *
 * One credit button runs the whole choreography on a GSAP timeline: the credited
 * chrome strip flips flat and bright while the selection arm swings across the grid,
 * then the record slides out from behind the stack face, lands on the platter and
 * spins — groove sheen and streak ring rotate, the printed label word stays upright,
 * and the tone arm swings down as the button readout changes to NOW PLAYING.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SELECT_INDEX = 5; // strip that answers the credit (B2, Midnight Flyer)
const FLIP_TIME = 0.45; // seconds for the selected strip to flip bright
const SWING_TIME = 0.5; // seconds for the selection arm to reach the strip
const DROP_AT = 0.62; // timeline moment when the record starts leaving the stack
const DROP_TIME = 0.4; // seconds of the drop onto the platter
const SPIN_TURN = 1.9; // seconds per revolution of the groove sheen
// ---------------------------------------------------------------------------------------------

import gsap from 'gsap';

const button = document.querySelector('[data-play]');
const lamp = document.querySelector('[data-lamp]');
const arm = document.querySelector('[data-arm]');
const strips = [...document.querySelectorAll('.strip')];
const selected = strips[SELECT_INDEX];
const record = document.querySelector('[data-record]');
const spin = document.querySelector('[data-spin]');
const tone = document.querySelector('[data-tone]');

let tl = null;

function aimAngle() {
  const pivot = arm.getBoundingClientRect();
  const target = selected.getBoundingClientRect();
  const px = pivot.right;
  const py = pivot.top + pivot.height / 2;
  const tx = target.left + target.width / 2;
  const ty = target.top + target.height / 2;
  return (Math.atan2(ty - py, tx - px) * 180) / Math.PI;
}

function play() {
  if (tl) tl.kill();
  selected.classList.add('sel');
  const aim = aimAngle();

  tl = gsap.timeline({ defaults: { ease: 'power2.inOut' } });
  tl.call(() => {
    button.textContent = 'CUEING · SIDE B2';
  }, null, 0);
  tl.call(() => lamp.classList.add('on'), null, 0.05);

  // The strip flips bright; the arm swings onto it.
  tl.fromTo(
    selected,
    { rotationX: 24, y: 0, scale: 1 },
    { rotationX: 0, y: -8, scale: 1.06, duration: FLIP_TIME, ease: 'back.out(1.7)' },
    0
  );
  tl.fromTo(arm, { rotation: 192 }, { rotation: aim, duration: SWING_TIME, ease: 'power3.inOut' }, 0);

  // The record slides out of the stack, lands, settles.
  tl.fromTo(record, { y: 0 }, { y: 145, duration: DROP_TIME, ease: 'power2.in' }, DROP_AT);
  tl.to(record, { y: 141, duration: 0.14, ease: 'power2.out' }, DROP_AT + DROP_TIME);

  // Playing: grooves and sheen spin, the label word stays upright.
  tl.fromTo(spin, { rotation: 0 }, { rotation: 360, duration: SPIN_TURN, ease: 'none', repeat: -1 }, DROP_AT + DROP_TIME);
  tl.fromTo(tone, { rotation: -18 }, { rotation: 6, duration: 0.28, ease: 'power2.inOut' }, DROP_AT + DROP_TIME + 0.2);
  tl.call(() => {
    button.textContent = 'NOW PLAYING · MIDNIGHT FLYER';
  }, null, DROP_AT + DROP_TIME + 0.25);
}

button.addEventListener('click', play);
