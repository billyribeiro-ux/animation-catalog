/**
 * Mobile-style bottom sheet. The sheet snaps up past its resting point on a soft overshoot
 * while the scrim fades, and the grab handle gives it back: dragging the handle follows the
 * pointer one-to-one and the release snaps either shut or back open, whichever is closer.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SNAP = 2.1; // seconds for the opening snap (kept long so the overshoot reads on video)
const EASE = 'back.out(1.4)'; // the soft overshoot that makes the snap feel physical
const SCRIM = 1.3; // seconds the scrim takes to fade in
const CLOSE = 0.6; // seconds the dismissal takes
const DRAG_CLOSE = 110; // px of downward drag past which the release snaps shut
// ---------------------------------------------------------------------------------------------

const sheet = document.querySelector('[data-panel]');
const scrim = document.querySelector('[data-scrim]');
const openBtn = document.querySelector('[data-sheet]');
const handle = document.querySelector('[data-handle]');
const cta = document.querySelector('[data-cta]');
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// The stylesheet parks the sheet below the viewport with a percentage translate; re-declare
// it on GSAP's own terms (y zeroed, yPercent carrying the offset) so the snap lands at 0.
gsap.set(sheet, { y: 0, yPercent: 108 });

let flow = null;
let isOpen = false;

function open() {
  if (isOpen) return;
  isOpen = true;
  flow?.kill();
  flow = gsap
    .timeline()
    .to(scrim, { autoAlpha: 1, duration: REDUCED ? 0 : SCRIM, ease: 'power1.inOut' }, 0)
    .to(sheet, { yPercent: 0, duration: REDUCED ? 0 : SNAP, ease: EASE }, 0);
}

function close() {
  if (!isOpen) return;
  isOpen = false;
  flow?.kill();
  flow = gsap
    .timeline()
    .to(sheet, { yPercent: 108, duration: CLOSE, ease: 'power3.in' }, 0)
    .to(scrim, { autoAlpha: 0, duration: CLOSE * 0.8 }, 0.1);
}

openBtn.addEventListener('click', open);
scrim.addEventListener('click', close);
cta.addEventListener('click', close);

// The handle drags the sheet with the pointer; the release snaps to the nearest state.
let dragging = false;
let startY = 0;
let dy = 0;

handle.addEventListener('pointerdown', (event) => {
  if (!isOpen) return;
  dragging = true;
  startY = event.clientY;
  dy = 0;
  flow?.kill();
  handle.setPointerCapture(event.pointerId);
});

handle.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  dy = Math.max(0, event.clientY - startY);
  gsap.set(sheet, { y: dy });
});

const release = () => {
  if (!dragging) return;
  dragging = false;
  if (dy > DRAG_CLOSE) close();
  else flow = gsap.to(sheet, { y: 0, duration: 0.7, ease: 'back.out(1.6)' });
};

handle.addEventListener('pointerup', release);
handle.addEventListener('pointercancel', release);
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') close();
});
