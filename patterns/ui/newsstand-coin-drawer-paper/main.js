/**
 * Newsstand coin drawer. A click on the brass slot plays one GSAP timeline: the coin
 * drops and the counter gives a small jolt, the oak drawer springs open, the red band
 * snaps off the paper roll and flies apart, and the day's edition unrolls upward out of
 * the drawer until the masthead stands clear of the counter.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COIN_DROP = 0.032; // viewport heights the coin falls into the slot
const DRAWER_TRAVEL = 0.185; // viewport heights the drawer front slides down-out
const PAPER_HEIGHT = 0.52; // viewport heights of unrolled paper above the roll
const SNAP_UP = 0.085; // viewport heights a band half flies upward off the roll
const SNAP_OUT = 0.075; // viewport widths a band half travels sideways
// ---------------------------------------------------------------------------------------------

import gsap from 'gsap';

const slot = document.querySelector('[data-slot]');
const coin = document.querySelector('[data-coin]');
const counter = document.querySelector('.counter');
const drawer = document.querySelector('[data-drawer]');
const wrap = document.querySelector('[data-wrap]');
const bandL = document.querySelector('[data-band-l]');
const bandR = document.querySelector('[data-band-r]');
const plaque = document.querySelector('[data-plaque]');

let spent = false;

function run() {
  const vh = window.innerHeight;
  const vw = window.innerWidth;

  const tl = gsap.timeline();
  tl.to(coin, { y: vh * COIN_DROP, duration: 0.16, ease: 'power2.in' }, 0)
    .to(coin, { scaleY: 0.55, duration: 0.05, ease: 'power3.in' }, 0.13)
    .to(coin, { autoAlpha: 0, duration: 0.06 }, 0.17)
    .fromTo(counter, { y: 0 }, { y: 4, duration: 0.06, ease: 'power1.out' }, 0.18)
    .to(counter, { y: 0, duration: 0.14, ease: 'power1.in' }, 0.24)
    .add(() => {
      plaque.textContent = 'RINGING UP …';
    }, 0.22)
    .to(drawer, { y: vh * DRAWER_TRAVEL, scaleY: 1.04, duration: 0.45, ease: 'back.out(1.4)' }, 0.25)
    .to(
      bandL,
      {
        keyframes: [
          { y: -vh * SNAP_UP, x: -vw * SNAP_OUT * 0.45, rotation: -32, duration: 0.16, ease: 'power1.out' },
          { y: vh * 0.085, x: -vw * SNAP_OUT, rotation: -80, duration: 0.19, ease: 'power1.in' },
        ],
      },
      0.68
    )
    .to(
      bandR,
      {
        keyframes: [
          { y: -vh * 0.06, x: vw * SNAP_OUT * 0.3, rotation: 26, duration: 0.14, ease: 'power1.out' },
          { y: vh * 0.105, x: vw * SNAP_OUT * 0.7, rotation: 78, duration: 0.2, ease: 'power1.in' },
        ],
      },
      0.7
    )
    .to(wrap, { height: vh * PAPER_HEIGHT, duration: 0.52, ease: 'power3.out' }, 0.85)
    .add(() => {
      plaque.textContent = 'SOLD — ONE COPY · DEC 19';
    }, 1.05);
}

slot.addEventListener('click', () => {
  if (spent) return;
  spent = true;
  run();
});
