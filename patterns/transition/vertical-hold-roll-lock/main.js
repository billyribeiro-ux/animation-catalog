/**
 * Vertical hold roll-lock. The page lives on a 400vh drum strip ordered [A, A, B, B]: a click
 * releases the vertical hold, the picture slips, rolls upward through wrapped duplicate frames
 * of itself so old and new half-frames interleave mid-roll, brakes hard just past the seam
 * between the two broadcasts and locks onto the new one with a sync flicker.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIP_END = 0.3; // seconds of slow upward slip before the roll catches
const ROLL_END = 0.75; // when the fast roll reaches the seam between the feeds
const BRAKE_END = 0.95; // when the hard brake lands just past the seam
const OVERSHOOT = 0.07; // fraction of a screen the drum overshoots before settling back
const SLIP = 0.06; // fraction of a screen lost during the slip
const PASS_END = 1.15; // the whole pass is over by here
// ---------------------------------------------------------------------------------------------

const strip = document.querySelector('[data-strip]');
const flash = document.querySelector('[data-flash]');
const trigger = document.querySelector('[data-trigger]');

const viewA = document.querySelector('.view--a');
const viewB = document.querySelector('.view--b');
const bar = document.createElement('div');
bar.className = 'syncbar';
const aClone = viewA.cloneNode(true);
const bClone = viewB.cloneNode(true);
strip.prepend(aClone);
strip.append(bClone);
for (const slot of strip.children) slot.appendChild(bar.cloneNode());

gsap.set(strip, { y: () => -window.innerHeight });

let rolling = false;
let onB = false;

function roll(up) {
  const H = () => window.innerHeight;
  const from = up ? -1 : -2; // resting offset, in screens
  const dir = up ? 1 : -1;
  const at = (screens) => () => screens * H();
  const tl = gsap.timeline({ paused: true });
  tl.fromTo(strip, { y: at(from) }, { y: at(from - dir * SLIP), duration: SLIP_END, ease: 'power1.in' }, 0)
    .to(strip, { y: at(from - dir * 0.5), duration: ROLL_END - SLIP_END, ease: 'power1.in' }, SLIP_END)
    .to(strip, { y: at(from - dir * 0.97), duration: BRAKE_END - ROLL_END, ease: 'power2.out' }, ROLL_END)
    .to(strip, { y: at(from - dir * (1 + OVERSHOOT)), duration: 0.07, ease: 'power1.in' }, BRAKE_END)
    .to(strip, { y: at(from - dir), duration: PASS_END - BRAKE_END - 0.07, ease: 'power2.out' }, BRAKE_END + 0.07)
    .to(strip, { keyframes: { x: [0, 4, -3, 3, -2, 1, 0] }, duration: ROLL_END - 0.25, ease: 'none' }, 0.25)
    // sync flicker as the hold catches
    .fromTo(flash, { opacity: 0 }, { opacity: 0.42, duration: 0.05, ease: 'none' }, 0.88)
    .to(flash, { opacity: 0.05, duration: 0.09, ease: 'power1.out' }, 0.93)
    .to(flash, { opacity: 0.28, duration: 0.05, ease: 'none' }, 1.02)
    .to(flash, { opacity: 0, duration: 0.12, ease: 'power2.out' }, 1.07);
  return tl;
}

trigger.addEventListener('click', () => {
  if (rolling) return;
  rolling = true;
  const up = !onB;
  const tl = roll(up);
  tl.eventCallback('onComplete', () => {
    rolling = false;
    onB = up;
    trigger.textContent = onB ? 'Back to CH 04 — live' : 'Switch feed → CH 07';
  });
  tl.play(0);
});

window.addEventListener('resize', () => {
  if (!rolling) gsap.set(strip, { y: () => -(onB ? 2 : 1) * window.innerHeight });
});
