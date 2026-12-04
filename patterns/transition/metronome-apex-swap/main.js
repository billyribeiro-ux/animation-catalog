/**
 * Metronome apex swap: clicking the metronome starts a four-beat count, each swing reaching
 * a wider apex. On the fourth apex the pendulum throws a full-height accent blade that
 * sweeps back across the viewport; the practice-room copy swaps behind it, then the
 * pendulum settles into an endless steady tick.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWING_SECONDS = 0.38; // duration of one buildup swing
const APEX_ANGLES = [-24, 36, -50, 68]; // one apex per beat, wider each time
const STRIKE_AT = 1.52; // timeline moment of the fourth apex (SWING_SECONDS * 4)
const STRIKE_TO = -84; // angle the blade sweeps back to
const STRIKE_SECONDS = 0.85; // duration of the blade sweep
const LOOP_ANGLE = 26; // steady amplitude after the swap
const LOOP_SECONDS = 0.58; // half period of the steady tick
// ---------------------------------------------------------------------------------------------

const device = document.querySelector('[data-device]');
const pendulum = document.querySelector('[data-pendulum]');
const blade = document.querySelector('[data-blade]');
const ring = document.querySelector('[data-ring]');
const beats = [...document.querySelectorAll('[data-beat]')];
const copies = {
  a: document.querySelector('[data-copy="a"]'),
  b: document.querySelector('[data-copy="b"]'),
};
const plate = document.querySelector('[data-plate]');
const resetButton = document.querySelector('[data-reset]');
let busy = false;
let loop = null;
let beat = 0;

gsap.set(pendulum, { transformOrigin: '0px 0px' });
gsap.set(blade, { scaleY: 0 });
gsap.set(resetButton, { autoAlpha: 0 });

function tick() {
  beat = (beat % 4) + 1;
  beats.forEach((el, i) => el.classList.toggle('is-on', i === beat - 1));
  gsap.fromTo(ring, { scale: 0.35, opacity: 0.6 }, { scale: 1.6, opacity: 0, duration: 0.5, ease: 'power2.out' });
}

function swap() {
  gsap.to(copies.a, { autoAlpha: 0, y: -16, duration: 0.3, ease: 'power2.in' });
  gsap.fromTo(copies.b, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out', delay: 0.18 });
  plate.textContent = 'Tempo House · Room II';
  gsap.set(resetButton, { autoAlpha: 1 });
}

function settle() {
  loop = gsap.timeline({ repeat: -1 });
  loop
    .to(pendulum, { rotation: LOOP_ANGLE, duration: LOOP_SECONDS, ease: 'power1.inOut' })
    .add(tick)
    .to(pendulum, { rotation: -LOOP_ANGLE, duration: LOOP_SECONDS, ease: 'power1.inOut' })
    .add(tick);
}

function strike() {
  if (busy) return;
  busy = true;
  beat = 0;
  const tl = gsap.timeline();
  APEX_ANGLES.forEach((angle, i) => {
    tl.to(pendulum, { rotation: angle, duration: SWING_SECONDS, ease: 'power1.inOut' }, i * SWING_SECONDS).add(tick, (i + 1) * SWING_SECONDS);
  });
  tl.fromTo(blade, { scaleY: 0 }, { scaleY: 1, duration: 0.15, ease: 'power2.out' }, STRIKE_AT)
    .to(pendulum, { rotation: STRIKE_TO, duration: STRIKE_SECONDS, ease: 'power3.inOut' }, STRIKE_AT)
    .add(swap, STRIKE_AT + STRIKE_SECONDS * 0.45)
    .to(blade, { scaleY: 0, duration: 0.16, ease: 'power2.in' }, STRIKE_AT + STRIKE_SECONDS - 0.1)
    .add(settle, STRIKE_AT + STRIKE_SECONDS + 0.05);
}

resetButton.addEventListener('click', () => {
  if (loop) {
    loop.kill();
    loop = null;
  }
  busy = false;
  beat = 0;
  beats.forEach((el) => el.classList.remove('is-on'));
  gsap.to(pendulum, { rotation: 0, duration: 0.7, ease: 'power2.out' });
  gsap.to(copies.b, { autoAlpha: 0, y: 12, duration: 0.3, ease: 'power2.in' });
  gsap.fromTo(copies.a, { autoAlpha: 0, y: -14 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power2.out', delay: 0.15 });
  gsap.set(resetButton, { autoAlpha: 0 });
  plate.textContent = 'Tempo House · Room I';
});

device.addEventListener('click', strike);
