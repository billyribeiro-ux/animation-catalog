/**
 * Sheet drag with velocity dismiss. The sheet tracks the pointer one-to-one while it is
 * dragged down (with rubber resistance past a soft limit and a faint give if pulled up),
 * samples recent pointer motion, and on release reads a velocity off those samples: a fast
 * fling throws the sheet away, a slow drag loses the argument and the sheet springs back
 * open on an elastic ease.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLING = 640; // px/s downward release velocity that dismisses
const DISMISS_AT = 0.38; // fraction of sheet height past which a release dismisses
const SOFT = 0.6; // fraction of height where downward resistance starts
const RESIST = 0.35; // drag multiplier past the soft limit
const SPRING = 'elastic.out(1, 0.62)'; // ease for the spring back open
// ---------------------------------------------------------------------------------------------

const sheet = document.querySelector('[data-sheet]');
const scrim = document.querySelector('[data-scrim]');
const reopen = document.querySelector('[data-reopen]');

let dragging = false;
let startY = 0;
let y = 0;
let samples = [];

gsap.set(reopen, { xPercent: -50 });

const height = () => sheet.getBoundingClientRect().height;

const paint = (value) => {
  gsap.set(sheet, { y: value });
  const show = Math.max(0, Math.min(1, 1 - value / (height() * 0.9)));
  gsap.set(scrim, { opacity: 0.55 * show });
};

const velocity = () => {
  const last = samples[samples.length - 1];
  const first = samples.find((s) => last.t - s.t <= 120) || samples[0];
  const dt = (last.t - first.t) / 1000;
  return dt > 0.016 ? (last.y - first.y) / dt : 0;
};

sheet.addEventListener('pointerdown', (event) => {
  dragging = true;
  startY = event.clientY;
  y = 0;
  samples = [{ y: event.clientY, t: event.timeStamp }];
  gsap.killTweensOf([sheet, scrim, reopen]);
  sheet.setPointerCapture(event.pointerId);
});

sheet.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  const dy = event.clientY - startY;
  const h = height();
  const soft = h * SOFT;
  y = dy <= 0 ? dy * 0.15 : dy <= soft ? dy : soft + (dy - soft) * RESIST;
  paint(y);
  samples.push({ y: event.clientY, t: event.timeStamp });
  if (samples.length > 10) samples.shift();
});

const endDrag = (event) => {
  if (!dragging) return;
  dragging = false;
  if (sheet.hasPointerCapture(event.pointerId)) sheet.releasePointerCapture(event.pointerId);
  const h = height();
  const dismiss = y > h * DISMISS_AT || velocity() > FLING;
  if (dismiss) {
    gsap.to(sheet, { y: h + 90, duration: 0.55, ease: 'power2.in' });
    gsap.to(scrim, { opacity: 0, duration: 0.45, ease: 'power1.out' });
    gsap.fromTo(reopen, { autoAlpha: 0, y: 26 }, { autoAlpha: 1, y: 0, duration: 0.6, ease: 'back.out(1.7)', delay: 0.25 });
  } else {
    gsap.to(sheet, { y: 0, duration: 1.15, ease: SPRING });
    gsap.to(scrim, { opacity: 0.55, duration: 0.5, ease: 'power1.out' });
  }
};

sheet.addEventListener('pointerup', endDrag);
sheet.addEventListener('pointercancel', endDrag);

reopen.addEventListener('click', () => {
  gsap.to(reopen, { autoAlpha: 0, y: 20, duration: 0.3, ease: 'power1.in' });
  gsap.to(sheet, { y: 0, duration: 1.15, ease: SPRING });
  gsap.to(scrim, { opacity: 0.55, duration: 0.5, ease: 'power1.out' });
});
