/**
 * Clapperboard slate.
 *
 * A click lifts the striped stick on its left hinge, snaps it shut, and lands
 * the impact as three simultaneous beats: the whole board shakes on decaying
 * keyframes, a one-frame flash washes the slate, and the title stamps into
 * focus from an oversized blur while the take counter advances. Re-clicking
 * kills the previous take's timeline, so the clap always starts from wherever
 * the board actually is.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OPEN_ANGLE = -24;  // degrees the stick lifts before the clap
const OPEN_TIME = 0.38;  // seconds to lift the stick
const SNAP_TIME = 0.12;  // seconds for the snap itself
const SHAKE_TIME = 0.5;  // seconds of impact shake
const STAMP_TIME = 0.5;  // seconds for the title to stamp into focus
// ---------------------------------------------------------------------------------------------

const scene = document.querySelector('[data-scene]');
const board = document.querySelector('[data-board]');
const stick = document.querySelector('[data-stick]');
const flash = document.querySelector('[data-flash]');
const title = document.querySelector('[data-title]');
const takeEl = document.querySelector('[data-take]');

let take = 3;
let current = null;

gsap.set(board, { rotation: -1.2 });

function mark() {
  if (current) current.kill();
  take += 1;
  takeEl.textContent = String(take);

  const tl = gsap.timeline();
  current = tl;
  tl.to(stick, { rotation: OPEN_ANGLE, duration: OPEN_TIME, ease: 'power2.out' })
    .to(stick, { rotation: 0, duration: SNAP_TIME, ease: 'power4.in' })
    .to(board, {
      keyframes: {
        x: [13, -9, 5, -2, 0],
        rotation: [-0.3, -1.8, -0.9, -1.2, -1.2],
      },
      duration: SHAKE_TIME,
      ease: 'power1.out',
    })
    .fromTo(flash, { autoAlpha: 0.42 }, { autoAlpha: 0, duration: 0.32, ease: 'power1.out', immediateRender: false }, '<')
    .fromTo(
      title,
      { scale: 2.05, autoAlpha: 0, filter: 'blur(12px)' },
      { scale: 1, autoAlpha: 1, filter: 'blur(0px)', duration: STAMP_TIME, ease: 'power4.out', immediateRender: false },
      '<0.04'
    )
    .fromTo(takeEl, { scale: 1.5, autoAlpha: 0.4 }, { scale: 1, autoAlpha: 1, duration: 0.35, ease: 'back.out(2)', immediateRender: false }, '<');
}

scene.addEventListener('pointerdown', mark);
