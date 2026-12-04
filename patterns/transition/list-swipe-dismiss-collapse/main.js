/**
 * Notification tray with swipe-to-dismiss. Dragging a row right slides it out under the
 * tray's edge and then folds its height away so the rows below close the gap; a toast with
 * an Undo control puts the row back with the same expand. Rows keep their padding inside
 * their own box, so the collapse leaves no gap behind. The × button runs the same dismissal.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE = 0.78;      // seconds for a row to slide out of the tray
const COLLAPSE = 0.85;   // seconds for the gap to close
const EASE = 'power2.inOut';
const SWIPE_ON = 130;    // px of rightward drag past which a release dismisses
const TOAST_HOLD = 4200; // ms the undo toast stays up
// ---------------------------------------------------------------------------------------------

const tray = document.querySelector('[data-tray]');
const toast = document.querySelector('[data-toast]');
const toastText = document.querySelector('[data-toast-text]');
const unreadEl = document.querySelector('[data-unread]');
let unread = Number(unreadEl.textContent.split(' ')[0]);
let dismissed = null;
let toastTimer = null;

const setUnread = (n) => {
  unread = n;
  unreadEl.textContent = `${n} unread`;
};

function dismiss(row) {
  if (!row || row.dataset.dying) return;
  row.dataset.dying = 'true';
  const index = [...tray.children].indexOf(row);
  const label = row.querySelector('.what strong').textContent;
  const inner = row.querySelector('.notif-in');
  gsap.killTweensOf(row);
  const timeline = gsap.timeline({
    onComplete: () => {
      row.remove();
      dismissed = { row, index };
      setUnread(unread - 1);
      showToast(`Dismissed “${label}”`);
    },
  });
  timeline.to(row, { x: row.offsetWidth + 90, duration: SLIDE, ease: 'power3.in' });
  timeline.to(row, { height: 0, duration: COLLAPSE, ease: EASE }, '+=0.02');
  gsap.to(inner, { opacity: 0, duration: 0.3, ease: 'power2.in', delay: 0.42 });
}

function showToast(text) {
  toastText.textContent = text;
  gsap.killTweensOf(toast);
  gsap.fromTo(toast, { y: 90, opacity: 0, visibility: 'visible' }, { y: 0, opacity: 1, duration: 0.55, ease: 'back.out(1.6)' });
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, TOAST_HOLD);
}

function hideToast() {
  clearTimeout(toastTimer);
  gsap.to(toast, { y: 90, opacity: 0, duration: 0.4, ease: 'power2.in', onComplete: () => gsap.set(toast, { visibility: 'hidden' }) });
}

document.querySelector('[data-undo]').addEventListener('click', () => {
  if (!dismissed) return;
  const { row, index } = dismissed;
  dismissed = null;
  hideToast();
  const inner = row.querySelector('.notif-in');
  row.removeAttribute('data-dying');
  tray.insertBefore(row, tray.children[index] || null);
  gsap.set(row, { x: 0, height: 'auto' });
  const full = row.offsetHeight;
  gsap.fromTo(row, { height: 0 }, { height: full, duration: 0.7, ease: EASE, clearProps: 'height' });
  gsap.fromTo(inner, { opacity: 0, x: -14 }, { opacity: 1, x: 0, duration: 0.6, ease: 'power2.out', delay: 0.15 });
  setUnread(unread + 1);
});

// Drag to dismiss: press anywhere on a row, move right, release past the threshold.
let drag = null;
tray.addEventListener('pointerdown', (event) => {
  if (event.target.closest('.dismiss')) return;
  const row = event.target.closest('.notif');
  if (!row || row.dataset.dying) return;
  drag = { row, startX: event.clientX, moved: false };
  row.setPointerCapture(event.pointerId);
  gsap.killTweensOf(row);
});
tray.addEventListener('pointermove', (event) => {
  if (!drag) return;
  const dx = event.clientX - drag.startX;
  if (Math.abs(dx) > 6) drag.moved = true;
  gsap.set(drag.row, { x: dx > 0 ? dx : dx * 0.25 });
});
function endDrag(event) {
  if (!drag) return;
  const { row, startX, moved } = drag;
  drag = null;
  const dx = event.clientX - startX;
  if (moved && dx > SWIPE_ON) dismiss(row);
  else if (moved) gsap.to(row, { x: 0, duration: 0.5, ease: 'elastic.out(1, 0.6)' });
}
tray.addEventListener('pointerup', endDrag);
tray.addEventListener('pointercancel', endDrag);
tray.addEventListener('click', (event) => {
  const del = event.target.closest('.dismiss');
  if (del) dismiss(del.closest('.notif'));
});
