/**
 * Snackbar status morph.
 *
 * One snackbar carries both states of a save. The saving state — an arc spinner, a progress
 * hairline and a "Saving…" label — morphs into the saved state: the chip turns green while
 * the spinner collapses and a check draws itself in its place, and the label rolls up like a
 * split-flap. One timeline runs the whole hand-off so replaying never leaves a half-morphed
 * state behind.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE_DURATION = 0.7; // seconds the snackbar takes to slide up
const SAVE_PHASE = 1.25; // seconds the saving state holds before the morph
const MORPH_DURATION = 0.7; // seconds the chip colour hand-off takes
const ROLL_DURATION = 0.6; // seconds the label roll takes
const HOLD = 4.6; // seconds the saved state stays before auto-dismiss
const CHIP_SAVING = '#2a3630';
const CHIP_SAVED = '#1d9d61';
// ---------------------------------------------------------------------------------------------

const snack = document.querySelector('[data-snack]');
const chip = document.querySelector('[data-chip]');
const spinScale = document.querySelector('[data-spin-scale]');
const check = document.querySelector('[data-check]');
const stack = document.querySelector('[data-roll-stack]');
const progress = document.querySelector('[data-progress]');
const save = document.querySelector('[data-save]');
const dismiss = document.querySelector('[data-snack-close]');

const CHECK_LEN = check.getTotalLength();
let flow = null;

function play() {
  if (flow) flow.kill();
  flow = gsap.timeline({
    onComplete() {
      gsap.set(snack, { autoAlpha: 0, yPercent: 135 });
    },
  });
  flow
    .set(chip, { backgroundColor: CHIP_SAVING })
    .set(spinScale, { scale: 1, autoAlpha: 1, transformOrigin: '50% 50%' })
    .set(check, { strokeDasharray: CHECK_LEN, strokeDashoffset: CHECK_LEN })
    .set(stack, { yPercent: 0 })
    .set(progress, { scaleX: 0, autoAlpha: 1 })
    .fromTo(snack, { autoAlpha: 0, yPercent: 135 }, { autoAlpha: 1, yPercent: 0, duration: SLIDE_DURATION, ease: 'power3.out' }, 0)
    .to(progress, { scaleX: 1, duration: SAVE_PHASE, ease: 'power1.inOut' }, 0)
    // The morph: chip colour, spinner out, check drawn in, label rolls.
    .to(chip, { backgroundColor: CHIP_SAVED, duration: MORPH_DURATION, ease: 'power2.inOut' }, SAVE_PHASE)
    .to(spinScale, { scale: 0.3, autoAlpha: 0, duration: 0.38, ease: 'power2.in' }, SAVE_PHASE)
    .to(check, { strokeDashoffset: 0, duration: MORPH_DURATION * 0.8, ease: 'power2.out' }, SAVE_PHASE + 0.14)
    .to(stack, { yPercent: -50, duration: ROLL_DURATION, ease: 'power3.inOut' }, SAVE_PHASE + 0.08)
    .to(progress, { autoAlpha: 0, duration: 0.35, ease: 'power1.out' }, SAVE_PHASE + 0.4)
    .to(snack, { autoAlpha: 0, yPercent: 135, duration: 0.5, ease: 'power2.in' }, SAVE_PHASE + MORPH_DURATION + HOLD);
}

function stop() {
  if (flow) flow.kill();
  gsap.to(snack, { autoAlpha: 0, yPercent: 135, duration: 0.4, ease: 'power2.in' });
}

save.addEventListener('click', play);
dismiss.addEventListener('click', stop);
