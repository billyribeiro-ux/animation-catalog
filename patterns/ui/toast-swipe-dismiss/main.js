/**
 * Toast swipe dismiss: horizontal dragging via GSAP Draggable translates, tilts, and fades
 * the toast while exposing a dismiss rail underneath and lifting the queued toast below.
 * Releasing past the threshold flings the toast away and collapses its slot; otherwise it springs back.
 */
import gsap from 'gsap';
import { Draggable } from 'gsap/Draggable';

gsap.registerPlugin(Draggable);

// --- Tunables ---------------------------------------------------------------------------------
const DISMISS_THRESHOLD = 140; // px drag required to dismiss on release
const MAX_TILT = 6.5; // degrees of rotation at full swipe travel
const SPRING_DURATION = 0.55; // seconds for snap-back when released early
const EXIT_DURATION = 0.42; // seconds to fling off and collapse slot
// ---------------------------------------------------------------------------------------------

const primaryToast = document.querySelector('[data-toast-primary]');
const primarySlot = document.querySelector('[data-slot-primary]');
const secondaryToast = document.querySelector('[data-toast-secondary]');
const rail = document.querySelector('[data-rail]');
const railLabel = document.querySelector('[data-rail-label]');
const railPct = document.querySelector('[data-rail-pct]');
const queueCount = document.querySelector('[data-queue-count]');
const resetBtn = document.querySelector('[data-reset]');

let dismissed = false;

function updateSwipeVisuals(x) {
  const travel = Math.max(0, x);
  const ratio = Math.min(1, travel / DISMISS_THRESHOLD);
  const rotation = (travel / 220) * MAX_TILT;
  const opacity = Math.max(0.22, 1 - ratio * 0.72);

  gsap.set(primaryToast, { rotation, opacity });
  gsap.set(rail, {
    opacity: Math.min(1, ratio * 1.15),
    backgroundColor: ratio >= 0.85 ? 'rgba(232, 107, 74, 0.24)' : 'rgba(232, 107, 74, 0.1)',
    borderColor: ratio >= 0.85 ? 'rgba(232, 107, 74, 0.85)' : 'rgba(232, 107, 74, 0.4)',
  });
  gsap.set(secondaryToast, {
    y: -ratio * 14,
    scale: 1 + ratio * 0.015,
  });

  railPct.textContent = `${Math.round(ratio * 100)}%`;
  railLabel.textContent = ratio >= 0.85 ? 'Release to dismiss' : 'Swipe right to dismiss';
}

const dragInstance = Draggable.create(primaryToast, {
  type: 'x',
  bounds: { minX: -24, maxX: 340 },
  edgeResistance: 0.75,
  onDrag() {
    updateSwipeVisuals(this.x);
  },
  onRelease() {
    if (this.x >= DISMISS_THRESHOLD) {
      dismissed = true;
      queueCount.textContent = '1 active toast';
      gsap.to(primaryToast, {
        x: 420,
        rotation: MAX_TILT * 1.4,
        opacity: 0,
        duration: EXIT_DURATION,
        ease: 'power3.in',
      });
      gsap.to(rail, { opacity: 0, duration: 0.25 });
      gsap.to(primarySlot, {
        height: 0,
        marginBottom: -14,
        duration: EXIT_DURATION,
        delay: 0.08,
        ease: 'power2.inOut',
      });
      gsap.to(secondaryToast, {
        y: 0,
        scale: 1,
        backgroundColor: '#272320',
        borderColor: 'rgba(244, 239, 232, 0.16)',
        duration: EXIT_DURATION,
        delay: 0.08,
        ease: 'power2.out',
      });
    } else {
      gsap.to(primaryToast, {
        x: 0,
        rotation: 0,
        opacity: 1,
        duration: SPRING_DURATION,
        ease: 'elastic.out(1, 0.72)',
      });
      gsap.to(rail, { opacity: 0, duration: 0.28 });
      gsap.to(secondaryToast, { y: 0, scale: 1, duration: 0.35, ease: 'power2.out' });
      railPct.textContent = '0%';
      railLabel.textContent = 'Swipe right to dismiss';
    }
  },
})[0];

resetBtn.addEventListener('click', () => {
  dismissed = false;
  queueCount.textContent = '2 active toasts';
  gsap.killTweensOf([primaryToast, primarySlot, secondaryToast, rail]);
  gsap.to(primarySlot, { height: 92, marginBottom: 0, duration: 0.35, ease: 'power2.out' });
  gsap.set(primaryToast, { x: -40, rotation: 0, opacity: 0 });
  gsap.to(primaryToast, { x: 0, opacity: 1, duration: 0.45, ease: 'power3.out' });
  gsap.set(rail, { opacity: 0 });
  gsap.to(secondaryToast, {
    y: 0,
    scale: 1,
    backgroundColor: '#211e1b',
    borderColor: 'rgba(244, 239, 232, 0.09)',
    duration: 0.35,
  });
  railPct.textContent = '0%';
  railLabel.textContent = 'Swipe right to dismiss';
  dragInstance.update();
});
