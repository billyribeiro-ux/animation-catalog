/**
 * Glass blur bloom. A frosted-glass dialog blooms softly from 0.92 scale while the scrim
 * behind it ramps its backdrop blur from 0 to BLUR pixels, so the page dissolves into
 * frosted depth as the glass arrives. The blur is driven by a proxy object and applied in
 * onUpdate, which keeps the ramp smooth and independent of CSS transition quirks.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BLUR = 13; // px of backdrop blur at full bloom
const DURATION = 2.2; // seconds for the bloom; an in-out curve stays readable mid-flight
const EASE = 'power2.inOut';
const START_SCALE = 0.92; // dialog scale when it starts
const START_Y = 12; // px it drifts up from
const SCRIM_TIME = 0.6; // seconds for the scrim tint to appear
const CLOSE_TIME = 0.6; // seconds for the close
// ---------------------------------------------------------------------------------------------

const layer = document.querySelector('[data-layer]');
const scrim = document.querySelector('[data-scrim]');
const dialog = document.querySelector('[data-dialog]');

const blurNow = { v: 0 };
const applyBlur = () => {
  scrim.style.backdropFilter = `blur(${blurNow.v.toFixed(2)}px)`;
};
applyBlur();

let current = null;

function openDialog() {
  if (current) current.kill();
  gsap.set(layer, { visibility: 'visible' });
  current = gsap
    .timeline()
    .fromTo(scrim, { opacity: 0 }, { opacity: 1, duration: SCRIM_TIME, ease: 'power1.out' }, 0)
    .to(blurNow, { v: BLUR, duration: DURATION, ease: EASE, onUpdate: applyBlur }, 0)
    .fromTo(
      dialog,
      { scale: START_SCALE, y: START_Y, autoAlpha: 0 },
      { scale: 1, y: 0, autoAlpha: 1, duration: DURATION, ease: EASE },
      0
    );
}

function closeDialog() {
  if (current) current.kill();
  current = gsap
    .timeline({
      onComplete() {
        gsap.set(layer, { visibility: 'hidden' });
      },
    })
    .to(scrim, { opacity: 0, duration: CLOSE_TIME, ease: 'power1.in' }, 0)
    .to(blurNow, { v: 0, duration: CLOSE_TIME, ease: 'power2.in', onUpdate: applyBlur }, 0)
    .to(
      dialog,
      { scale: START_SCALE, y: START_Y, autoAlpha: 0, duration: CLOSE_TIME, ease: 'power2.in' },
      0
    );
}

document.querySelectorAll('[data-open]').forEach((el) => el.addEventListener('click', openDialog));
document.querySelectorAll('[data-close]').forEach((el) => el.addEventListener('click', closeDialog));
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeDialog();
});
