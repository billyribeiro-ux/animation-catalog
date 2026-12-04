/**
 * Polaroid drop-in: prints fall onto a desk stack one at a time, each landing with its own
 * slight rotation, a small bounce, and a lazy sway while it sits on top; older prints sink
 * into the pile and fade. The archive panel's plate captions swap in step with the drops.
 * One repeating master timeline runs the whole deal.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PERIOD = 3.75; // seconds between drops
const FIRST = 0.35; // seconds before the first drop
const FALL = 0.62; // seconds the print takes to fall
const TILT = 5; // degrees of extra tilt the print carries while falling
const SWAY = 1.2; // degrees of idle sway on the top print
const ROTATIONS = [-2.6, 2.1, -1.4, 3.0, -2.2]; // per-print resting tilt, degrees
const N = ROTATIONS.length;
const MASTER = FIRST + N * PERIOD;
// drop = moment print k starts falling
const dropOf = (k) => FIRST + k * PERIOD;
// ---------------------------------------------------------------------------------------------

const prints = [...document.querySelectorAll('[data-polaroid]')];
const entries = [...document.querySelectorAll('[data-entry]')];
const counter = document.querySelector('[data-count]');

// each print starts its fall fully above the viewport, relative to where it will land
const startAt = prints.map((print) => -(print.getBoundingClientRect().bottom + 60));

const tl = gsap.timeline({ repeat: -1 });

for (let k = 0; k < N; k++) {
  const d = dropOf(k);
  const print = prints[k];
  const prev = prints[(k - 1 + N) % N];
  const sinking = prints[(k - 2 + N) % N];
  const rest = ROTATIONS[k];

  tl.set(print, { zIndex: 50 }, d - 0.01);
  tl.set(prev, { zIndex: 40 }, d - 0.01);
  tl.fromTo(
    print,
    { autoAlpha: 1, y: startAt[k] },
    { y: 0, duration: FALL, ease: 'power3.in', immediateRender: false },
    d
  );
  tl.fromTo(print, { rotation: rest - TILT }, { rotation: rest, duration: 0.9, ease: 'power2.out', immediateRender: false }, d);
  tl.to(print, { y: -13, duration: 0.16, ease: 'power2.out' }, d + FALL);
  tl.to(print, { y: 0, duration: 0.28, ease: 'power1.in' }, d + FALL + 0.16);
  tl.to(print, { rotation: rest + SWAY, duration: 1.3, ease: 'sine.inOut' }, d + 1.15);
  tl.to(print, { rotation: rest - 0.9, duration: 1.3, ease: 'sine.inOut' }, d + 2.45);
  tl.to(sinking, { autoAlpha: 0, duration: 0.35 }, d + 0.35);
  tl.set(sinking, { zIndex: 20 }, d + 0.35);

  // the panel caption for this plate arrives as the print settles, leaves before the next drop
  tl.fromTo(
    entries[k],
    { autoAlpha: 0, y: 16 },
    { autoAlpha: 1, y: 0, duration: 0.55, ease: 'power2.out', immediateRender: false },
    d + 0.95
  );
  tl.to(entries[k], { autoAlpha: 0, y: -12, duration: 0.4, ease: 'power2.in' }, d + 3.2);
  tl.call(() => {
    counter.textContent = String(k + 1).padStart(2, '0');
  }, undefined, d + 1.0);
}
