/**
 * Work-light changeover. Two hanging work lamps snap on with a metal-halide blink and a
 * flat amber wash covers the outgoing page while a dark seam network (frame, column rule,
 * plate and copy outlines) snaps in over it — raw crew light where every joint stands out.
 * The rig then kills to black, the views swap under the blackout, and the new page relights
 * in warm show state. A back button replays the changeover in reverse.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RIG_ON = 0.32; // seconds for the lamp blink-in to settle
const KILL_AT = 1.0; // timeline position where the rig kills to black
const KILL_TIME = 0.1; // seconds of the kill to black
const REVEAL_AT = 1.08; // timeline position where the new page starts to relight
// ---------------------------------------------------------------------------------------------

const viewA = document.querySelector('[data-view-a]');
const viewB = document.querySelector('[data-view-b]');
const rigFlat = document.querySelector('[data-rig-flat]');
const rigLines = document.querySelector('[data-rig-lines]');
const lamps = [...document.querySelectorAll('[data-lamp]')];
const blackout = document.querySelector('[data-blackout]');
const goBtn = document.querySelector('.go-btn');
const backBtn = document.querySelector('.back-btn');

let tl = null;
let busy = false;

function openPass() {
  if (busy) return;
  busy = true;

  gsap.set(blackout, { opacity: 0 });

  tl = gsap.timeline();
  tl.eventCallback('onReverseComplete', () => {
    busy = false;
    tl = null;
  });
  tl.to(lamps, { opacity: 1, duration: 0.03, ease: 'none' }, 0)
    .to(rigFlat, {
      keyframes: [
        { opacity: 0.88, duration: 0.06 },
        { opacity: 0.28, duration: 0.07 },
        { opacity: 0.86, duration: 0.05 },
        { opacity: 0.52, duration: 0.06 },
        { opacity: 0.88, duration: RIG_ON - 0.24 },
      ],
      ease: 'power1.in',
    }, 0.02)
    .to(rigLines, { opacity: 1, duration: 0.04, ease: 'none' }, 0.06)
    .to(blackout, { opacity: 1, duration: KILL_TIME, ease: 'power2.in' }, KILL_AT)
    .set(viewA, { autoAlpha: 0 }, KILL_AT + KILL_TIME)
    .set([rigFlat, rigLines, lamps], { opacity: 0 }, KILL_AT + KILL_TIME)
    .set(viewB, { autoAlpha: 1 }, KILL_AT + KILL_TIME)
    .to(blackout, { opacity: 0, duration: 0.22, ease: 'power3.out' }, REVEAL_AT);
}

goBtn.addEventListener('click', openPass);
backBtn.addEventListener('click', () => {
  if (tl && !tl.isActive()) tl.reverse();
});
