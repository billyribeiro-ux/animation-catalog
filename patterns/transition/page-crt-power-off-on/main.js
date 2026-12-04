/**
 * CRT power cycle. The whole screen squashes vertically into a bright horizontal line,
 * snaps shut horizontally into a dot, goes dark for a beat — then a new line strikes
 * open horizontally and blooms vertically into the next view. The squash runs on the
 * wrapper that holds both views, so the swap happens invisibly while the screen is a dot.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLLAPSE_Y = 0.6; // seconds to squash the picture into a line
const COLLAPSE_X = 0.22; // seconds to snap the line shut into a dot
const DARK_BEAT = 0.16; // seconds of darkness between off and on
const OPEN_X = 0.26; // seconds for the new line to strike open
const OPEN_Y = 0.62; // seconds for the picture to bloom back vertically
const GLOW = 0.75; // brightness of the white boost as the picture collapses
// ---------------------------------------------------------------------------------------------

const tube = document.querySelector('[data-tube]');
const viewA = document.querySelector('[data-view-a]');
const viewB = document.querySelector('[data-view-b]');
const beam = document.querySelector('[data-beam]');
const boost = document.querySelector('[data-boost]');
const nextBtn = document.querySelector('[data-next]');
const backBtn = document.querySelector('[data-back]');

let busy = false;

function go(dir) {
  if (busy) return;
  busy = true;
  const out = dir > 0 ? viewA : viewB;
  const inn = dir > 0 ? viewB : viewA;
  const swapAt = COLLAPSE_Y + COLLAPSE_X + DARK_BEAT * 0.5;
  const onAt = COLLAPSE_Y + COLLAPSE_X + DARK_BEAT;
  gsap.set(out, { pointerEvents: 'none' });
  gsap
    .timeline({
      onComplete: () => {
        busy = false;
        gsap.set(inn, { pointerEvents: 'auto' });
      },
    })
    // Power off: squash to a line, then snap to a dot.
    .to(tube, { scaleY: 0.006, duration: COLLAPSE_Y, ease: 'power3.in' }, 0)
    .to(boost, { opacity: GLOW, duration: COLLAPSE_Y * 0.75, ease: 'power1.in' }, 0)
    .to(beam, { opacity: 1, duration: 0.2, ease: 'power1.in' }, COLLAPSE_Y - 0.22)
    .to(tube, { scaleX: 0.004, duration: COLLAPSE_X, ease: 'power2.in' }, COLLAPSE_Y)
    .to(beam, { scaleX: 0.05, duration: COLLAPSE_X, ease: 'power2.in' }, COLLAPSE_Y)
    .to(boost, { opacity: 0, duration: DARK_BEAT, ease: 'power1.out' }, COLLAPSE_Y + COLLAPSE_X)
    .to(beam, { opacity: 0, duration: DARK_BEAT * 0.6, ease: 'power1.out' }, COLLAPSE_Y + COLLAPSE_X)
    // Swap the channels while the screen is a dot.
    .set(out, { visibility: 'hidden' }, swapAt)
    .set(inn, { visibility: 'visible' }, swapAt)
    // Power on: strike a new line open, then bloom the picture back.
    .to(beam, { opacity: 1, duration: 0.1, ease: 'power1.out' }, onAt)
    .to(beam, { scaleX: 1, duration: OPEN_X, ease: 'power2.out' }, onAt + 0.08)
    .to(tube, { scaleX: 1, duration: OPEN_X, ease: 'power2.out' }, onAt + 0.08)
    .to(tube, { scaleY: 1, duration: OPEN_Y, ease: 'power3.out' }, onAt + 0.08 + OPEN_X)
    .to(beam, { opacity: 0, duration: 0.35, ease: 'power1.out' }, onAt + 0.08 + OPEN_X + OPEN_Y * 0.4);
}

nextBtn.addEventListener('click', () => go(1));
backBtn.addEventListener('click', () => go(-1));
