/**
 * Hold-to-confirm. The fill is the gesture's progress: it sweeps across the button while the
 * pointer is down (wherever the pointer goes) and drains when it is released early. A release
 * that lands almost immediately — a plain click — plays a slower teaching sweep with a hint
 * label, so the gesture demonstrates itself to anyone who taps instead of holding.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const HOLD = 2.0; // seconds the button must be held to confirm
const REWIND = 0.35; // seconds the bar takes to drain after an early release
const SWEEP = 1.9; // seconds the teaching sweep takes after a quick tap
const RESET_AFTER = 2.6; // seconds the confirmed state holds before resetting
// ---------------------------------------------------------------------------------------------

const btn = document.querySelector('[data-hold]');
const fill = btn.querySelector('[data-fill]');
const sweep = btn.querySelector('[data-sweep]');
const label = btn.querySelector('[data-label]');
const trash = btn.querySelector('[data-icon-trash]');
const check = btn.querySelector('[data-icon-check]');

const COLORS = { rest: '#b23a1e', held: '#fff4ea' };
const TEXT = {
  rest: 'Hold to delete',
  holding: 'Keep holding…',
  soon: 'Too soon — hold for two seconds',
  done: 'Workspace deleted',
};

let fillTween = null;
let teachTimeline = null;
let confirmed = false;

function swapLabel(text, color) {
  gsap.killTweensOf(label);
  gsap.to(label, {
    duration: 0.16,
    opacity: 0,
    y: -5,
    ease: 'power2.in',
    onComplete() {
      label.textContent = text;
      if (color) gsap.set(label, { color });
      gsap.fromTo(label, { opacity: 0, y: 6 }, { duration: 0.26, opacity: 1, y: 0, ease: 'power2.out' });
    },
  });
}

function arm() {
  if (confirmed) return;
  if (teachTimeline) {
    teachTimeline.kill();
    teachTimeline = null;
    gsap.set(sweep, { scaleX: 0, opacity: 1 });
  }
  swapLabel(TEXT.holding, COLORS.held);
  fillTween = gsap.fromTo(fill, { scaleX: 0 }, { scaleX: 1, duration: HOLD, ease: 'none', onComplete: confirm });
  gsap.to(btn, { scale: 0.985, duration: 0.16, ease: 'power2.out' });
}

function release() {
  gsap.to(btn, { scale: 1, duration: 0.35, ease: 'power2.out' });
  if (confirmed || !fillTween) return;
  const reached = fillTween.progress();
  fillTween.kill();
  fillTween = null;
  gsap.to(fill, { scaleX: 0, duration: REWIND, ease: 'power2.out' });
  if (reached < 0.05) teach();
  else swapLabel(TEXT.rest, COLORS.rest);
}

function teach() {
  swapLabel(TEXT.soon);
  gsap.set(sweep, { scaleX: 0, opacity: 1 });
  teachTimeline = gsap.timeline({
    onComplete() {
      teachTimeline = null;
      swapLabel(TEXT.rest, COLORS.rest);
    },
  });
  teachTimeline
    .to(sweep, { scaleX: 1, duration: SWEEP, ease: 'power1.inOut' })
    .to(sweep, { opacity: 0, duration: 0.35 }, '-=0.05');
}

function confirm() {
  confirmed = true;
  fillTween = null;
  gsap.set(fill, { scaleX: 1 });
  swapLabel(TEXT.done, COLORS.held);
  gsap.to(trash, { autoAlpha: 0, duration: 0.2 });
  gsap.to(check, { autoAlpha: 1, duration: 0.3, delay: 0.1 });
  gsap.fromTo(btn, { scale: 0.985 }, { scale: 1, duration: 0.8, ease: 'elastic.out(1, 0.45)' });
  gsap.delayedCall(RESET_AFTER, reset);
}

function reset() {
  confirmed = false;
  gsap.set(fill, { scaleX: 0 });
  label.textContent = TEXT.rest;
  gsap.set(label, { color: COLORS.rest, opacity: 1, y: 0 });
  gsap.set(trash, { autoAlpha: 1 });
  gsap.set(check, { autoAlpha: 0 });
}

btn.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  arm();
});
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);
btn.addEventListener('contextmenu', (event) => event.preventDefault());
