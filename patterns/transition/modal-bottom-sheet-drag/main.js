/**
 * Draggable bottom sheet with live threshold feedback and velocity-aware dismissal.
 *
 * The sheet follows downward pointer movement 1:1 while rubber-banding upward pulls, clearing
 * the scrim and scaling the background page back to full size. Crossing DISMISS_THRESHOLD or
 * flicking past VELOCITY_THRESHOLD dismisses the sheet on release; otherwise it springs back.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DISMISS_THRESHOLD = 170; // px downward drag required to dismiss on release
const VELOCITY_THRESHOLD = 0.65; // px/ms flick speed that dismisses even short drags
const RUBBER_BAND = 0.2; // resistance multiplier when dragging above resting position
const SNAP_DURATION = 0.52; // seconds to spring back if released below threshold
const DISMISS_DURATION = 0.42; // seconds to exit when dismissed
// ---------------------------------------------------------------------------------------------

const page = document.querySelector('[data-backdrop-page]');
const scrim = document.querySelector('[data-sheet-scrim]');
const sheet = document.querySelector('[data-bottom-sheet]');
const handle = document.querySelector('[data-sheet-handle]');
const dragLabel = document.querySelector('[data-drag-label]');
const dragMetric = document.querySelector('[data-drag-metric]');
const thresholdFill = document.querySelector('[data-threshold-fill]');
const openBtn = document.querySelector('[data-open-sheet]');
const closeBtn = document.querySelector('[data-close-btn]');
const reserveBtn = document.querySelector('[data-dismiss-btn]');

let isOpen = true;
let dragging = false;
let startY = 0;
let currentY = 0;
let lastY = 0;
let lastTime = 0;
let velocity = 0;

function applyDragVisuals(offsetY) {
  const height = sheet.offsetHeight || 468;
  const clamped = Math.max(0, offsetY);
  const ratio = Math.min(1, clamped / height);
  const threshProgress = Math.min(1, clamped / DISMISS_THRESHOLD);
  const past = clamped >= DISMISS_THRESHOLD;

  gsap.set(sheet, { xPercent: -50, y: offsetY });
  gsap.set(scrim, { opacity: 1 - ratio * 0.92 });
  gsap.set(page, { scale: 0.96 + ratio * 0.04 });
  gsap.set(thresholdFill, { scaleX: threshProgress });

  handle.classList.toggle('past-threshold', past);
  dragMetric.textContent = `${Math.round(clamped)} / ${DISMISS_THRESHOLD} px`;
  if (!dragging && clamped < 2) {
    dragLabel.textContent = 'Drag handle down to dismiss';
  } else if (past) {
    dragLabel.textContent = 'Threshold passed — release to dismiss';
  } else {
    dragLabel.textContent = 'Pull further to dismiss';
  }
}

function openSheet() {
  isOpen = true;
  gsap.killTweensOf([sheet, scrim, page, thresholdFill]);
  scrim.style.pointerEvents = 'auto';
  sheet.style.pointerEvents = 'auto';

  const proxy = { y: currentY };
  gsap.to(proxy, {
    y: 0,
    duration: 0.56,
    ease: 'power3.out',
    onUpdate() {
      currentY = proxy.y;
      applyDragVisuals(currentY);
    },
  });
}

function dismissSheet() {
  isOpen = false;
  dragging = false;
  handle.classList.remove('is-dragging', 'past-threshold');
  scrim.style.pointerEvents = 'none';
  sheet.style.pointerEvents = 'none';

  const targetY = (sheet.offsetHeight || 468) + 48;
  const proxy = { y: currentY };
  gsap.to(proxy, {
    y: targetY,
    duration: DISMISS_DURATION,
    ease: 'power3.in',
    onUpdate() {
      currentY = proxy.y;
      applyDragVisuals(currentY);
    },
  });
}

function snapBack() {
  dragging = false;
  handle.classList.remove('is-dragging', 'past-threshold');
  const proxy = { y: currentY };
  gsap.to(proxy, {
    y: 0,
    duration: SNAP_DURATION,
    ease: 'back.out(1.25)',
    onUpdate() {
      currentY = proxy.y;
      applyDragVisuals(currentY);
    },
  });
}

// Park initial open state cleanly through GSAP so xPercent stays unified.
applyDragVisuals(0);

handle.addEventListener('pointerdown', (event) => {
  if (!isOpen) return;
  event.preventDefault();
  gsap.killTweensOf([sheet, scrim, page, thresholdFill]);
  dragging = true;
  startY = event.clientY - currentY;
  lastY = event.clientY;
  lastTime = performance.now();
  velocity = 0;
  handle.classList.add('is-dragging');
});

window.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  const raw = event.clientY - startY;
  const now = performance.now();
  const dt = Math.max(1, now - lastTime);
  velocity = (event.clientY - lastY) / dt;
  lastY = event.clientY;
  lastTime = now;

  currentY = raw < 0 ? raw * RUBBER_BAND : raw;
  applyDragVisuals(currentY);
});

function finishDrag() {
  if (!dragging) return;
  if (currentY >= DISMISS_THRESHOLD || velocity > VELOCITY_THRESHOLD) {
    dismissSheet();
  } else {
    snapBack();
  }
}

window.addEventListener('pointerup', finishDrag);
window.addEventListener('pointercancel', finishDrag);

openBtn.addEventListener('click', () => {
  currentY = (sheet.offsetHeight || 468) + 48;
  openSheet();
});
scrim.addEventListener('click', dismissSheet);
closeBtn.addEventListener('click', dismissSheet);
reserveBtn.addEventListener('click', dismissSheet);
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && isOpen) dismissSheet();
});
