/**
 * Submit button state machine: idle label, processing spinner, success checkmark.
 *
 * The pill button collapses to a circle while an SVG ring spins, then springs back to
 * full width in green as the checkmark path draws itself in. After a hold it resets, so
 * the same button can be played again. One timeline owns the whole sequence with every
 * step placed at an explicit time.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPIN_TIME = 0.75; // seconds the spinner runs while the charge is processed
const MORPH_TIME = 0.4; // seconds the width and colour morphs take
const HOLD_TIME = 2.0;  // seconds the success state holds before the button resets
const CIRCLE = 58;      // px width of the collapsed, circular state (matches the height)
// ---------------------------------------------------------------------------------------------

const btn = document.querySelector('[data-pay]');
const label = btn.querySelector('.label');
const spinner = btn.querySelector('.spinner');
const checkPath = btn.querySelector('.check-path');
const done = btn.querySelector('.done');

const FULL_WIDTH = btn.offsetWidth;
const CHECK_LEN = checkPath.getTotalLength();

// The checkmark starts fully drawn but pushed outside its dash window, so it is invisible
// without touching the stylesheet.
gsap.set(checkPath, { strokeDasharray: CHECK_LEN, strokeDashoffset: CHECK_LEN });

let busy = false;

function play() {
  const spinStart = 0.25;
  const spinEnd = spinStart + SPIN_TIME;
  const holdStart = spinEnd + 0.7;
  const timeline = gsap.timeline({ onComplete: () => { busy = false; } });
  timeline
    .to(label, { autoAlpha: 0, y: -8, duration: 0.2, ease: 'power2.in' }, 0)
    .to(btn, { width: CIRCLE, duration: MORPH_TIME, ease: 'power3.inOut' }, 0.06)
    .to(spinner, { autoAlpha: 1, duration: 0.22 }, spinStart)
    .fromTo(spinner, { rotation: 0 }, { rotation: 450, duration: SPIN_TIME, ease: 'none' }, spinStart)
    .to(spinner, { autoAlpha: 0, duration: 0.16 }, spinEnd)
    .to(btn, { backgroundColor: '#15803d', width: FULL_WIDTH, duration: MORPH_TIME + 0.1, ease: 'power3.inOut' }, spinEnd)
    .to(checkPath, { strokeDashoffset: 0, duration: 0.5, ease: 'power2.out' }, spinEnd + 0.2)
    .fromTo(done, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.35, ease: 'power2.out' }, spinEnd + 0.35)
    .to(done, { autoAlpha: 0, duration: 0.25, ease: 'power2.in' }, holdStart + HOLD_TIME)
    .to(checkPath, { strokeDashoffset: CHECK_LEN, duration: 0.3, ease: 'power2.in' }, holdStart + HOLD_TIME)
    .to(btn, { backgroundColor: '#182234', duration: 0.5, ease: 'power2.inOut' }, holdStart + HOLD_TIME + 0.15)
    .fromTo(label, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.35, ease: 'power2.out' }, holdStart + HOLD_TIME + 0.25);
}

btn.addEventListener('click', () => {
  if (busy) return;
  busy = true;
  play();
});
