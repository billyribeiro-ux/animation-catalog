/**
 * Billboard hinge drop. Each headline line hangs from the top edge of the board: it starts
 * folded up past vertical (rotateX 88deg around a top origin), swings down flat and
 * overshoots on a damped elastic spring — the classic dropped-flap bounce — then the whole
 * board folds back up and the sequence replays. A ticker strip keeps the board alive during
 * the hold.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DROP_FROM = 88; // degrees of fold the lines start from (top hinge)
const DROP_DUR = 1.8; // seconds for one line to drop and settle
const STAGGER = 0.55; // seconds between line drops
const HOLD = 1.6; // seconds the finished headline holds before folding away
const EXIT = 0.7; // seconds the fold-up takes
const REPEAT_DELAY = 0.45; // seconds of empty board before the drop replays
const EASE = 'elastic.out(1.1, 0.42)'; // damped spring: overshoot then oscillate to rest
// ---------------------------------------------------------------------------------------------

const lines = [...document.querySelectorAll('[data-line]')];
const cycleReadout = document.querySelector('[data-cycle]');

// Starting state: every line folded up and hidden, set before the timeline is built.
gsap.set(lines, { rotationX: DROP_FROM, autoAlpha: 0, transformOrigin: '50% 0%' });

const timeline = gsap.timeline({ repeat: -1, repeatDelay: REPEAT_DELAY });

lines.forEach((line, i) => {
  timeline.fromTo(
    line,
    { rotationX: DROP_FROM, autoAlpha: 0 },
    { rotationX: 0, autoAlpha: 1, duration: DROP_DUR, ease: EASE, immediateRender: false },
    0.1 + i * STAGGER
  );
});

// After the last line settles, fold everything back up and let the loop restart.
const exitAt = 0.1 + (lines.length - 1) * STAGGER + DROP_DUR + HOLD;
timeline.to(
  lines,
  { rotationX: DROP_FROM, autoAlpha: 0, duration: EXIT, ease: 'power2.in', stagger: 0.06 },
  exitAt
);

gsap.ticker.add(() => {
  cycleReadout.textContent = `hinge cycle ${timeline.time().toFixed(1)}s`;
});
