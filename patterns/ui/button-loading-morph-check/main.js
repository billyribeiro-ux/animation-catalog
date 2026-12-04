/**
 * Async-action button. On click the pill folds into a compact spinner, spins while the
 * (simulated) request runs, then resolves: the arc hands over to a checkmark that draws
 * itself, the pill expands back and confirms with a new label before it resets for replay.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MORPH = 0.55; // seconds to fold the pill into the spinner
const SPIN = 1.2; // seconds the spinner runs for the request
const DRAW = 0.7; // seconds the checkmark takes to draw
const EXPAND = 0.65; // seconds to grow back into a pill
const RESET_AFTER = 2.6; // seconds the resolved state holds before resetting
// ---------------------------------------------------------------------------------------------

const btn = document.querySelector('[data-publish]');
const labelEl = btn.querySelector('[data-label]');
const spinner = btn.querySelector('[data-spinner]');
const check = btn.querySelector('[data-check]');
const checkPath = btn.querySelector('[data-checkpath]');

const REST_LABEL = 'Publish release';
const DONE_LABEL = 'Published';
const GREEN = '#46c07f';
const GREEN_DEEP = '#2e9e66';

const dashLen = checkPath.getTotalLength();
gsap.set(checkPath, { strokeDasharray: dashLen, strokeDashoffset: dashLen });

let busy = false;
let restWidth = 0;

btn.addEventListener('click', () => {
  if (busy) return;
  busy = true;
  restWidth = btn.offsetWidth;
  run();
});

function run() {
  const spinTween = gsap.to(spinner, { rotation: 360, duration: 0.9, ease: 'none', repeat: -1 });
  const finish = MORPH + SPIN;
  gsap
    .timeline({ onComplete() { gsap.delayedCall(RESET_AFTER, reset); } })
    .to(labelEl, { opacity: 0, y: -8, duration: 0.22, ease: 'power2.in' }, 0)
    .to(btn, { width: 54, padding: 0, duration: MORPH, ease: 'power3.inOut' }, 0.05)
    .to(spinner, { autoAlpha: 1, duration: 0.25 }, MORPH * 0.6)
    .add(() => spinTween.kill(), finish)
    .to(spinner, { autoAlpha: 0, scale: 0.6, duration: 0.3, ease: 'power2.in' }, finish)
    .to(btn, { backgroundColor: GREEN_DEEP, duration: 0.35 }, finish)
    .to(check, { autoAlpha: 1, duration: 0.2 }, finish + 0.1)
    .to(checkPath, { strokeDashoffset: 0, duration: DRAW, ease: 'power2.out' }, finish + 0.15)
    .add(() => { labelEl.textContent = DONE_LABEL; }, finish + DRAW + 0.35)
    .to(btn, { width: restWidth, padding: '0px 26px', duration: EXPAND, ease: 'back.out(1.3)' }, finish + DRAW + 0.3)
    .fromTo(labelEl, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' }, finish + DRAW + 0.5);
}

function reset() {
  labelEl.textContent = REST_LABEL;
  gsap.set(checkPath, { strokeDashoffset: dashLen });
  gsap.set(spinner, { scale: 1 });
  gsap.to(btn, { backgroundColor: GREEN, duration: 0.45 });
  gsap.to(check, {
    autoAlpha: 0,
    duration: 0.25,
    onComplete() {
      busy = false;
    },
  });
}
