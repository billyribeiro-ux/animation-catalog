/**
 * Destructive action with a safety net: archiving collapses the selected rows, a toast slides
 * up with an amber hairline draining toward auto-dismiss, and Undo instantly swaps the toast
 * into a green restored state while the rows spring back. The demo presses Undo itself a
 * moment after archiving so the swap plays on its own; a person can also click Undo.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COUNTDOWN = 4.2;    // seconds the hairline takes to drain
const AUTO_UNDO_AT = 1.4; // seconds after archiving when the demo presses Undo
const SLIDE_UP = 0.65;    // seconds the toast takes to arrive
const RESTORE_HOLD = 2.6; // seconds the restored toast stays before it dismisses
// ---------------------------------------------------------------------------------------------

const archiveBtn = document.querySelector('[data-archive]');
const sel = document.querySelector('[data-sel]');
const rows = [...document.querySelectorAll('[data-row]')];
const toast = document.querySelector('[data-toast]');
const bar = toast.querySelector('[data-bar]');
const boxIc = toast.querySelector('.box-ic');
const okIc = toast.querySelector('.ok-ic');
const toastTitle = toast.querySelector('[data-toast-title]');
const toastSub = toast.querySelector('[data-toast-sub]');
const chip = toast.querySelector('[data-chip]');
const undoBtn = toast.querySelector('[data-undo]');

const ROW_H = rows[0].offsetHeight;
const ARCHIVED_TITLE = '2 conversations archived';
const ARCHIVED_SUB = "They'll slip out of the inbox until you act.";
const RESTORED_TITLE = 'Conversations restored';
const RESTORED_SUB = 'Right back where they were.';

let phase = 'idle'; // idle | counting | restored
let autoUndo = null;
const drainTweens = [];
const clock = { v: COUNTDOWN };

gsap.set(toast, { xPercent: -50, y: 90, autoAlpha: 0 });

function swapLabel(title, sub) {
  gsap.to([toastTitle, toastSub], {
    autoAlpha: 0, y: -6, duration: 0.18, ease: 'power2.in',
    onComplete() {
      toastTitle.textContent = title;
      toastSub.textContent = sub;
      gsap.fromTo([toastTitle, toastSub], { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power2.out', stagger: 0.05 });
    },
  });
}

function archive() {
  if (phase !== 'idle') return;
  phase = 'counting';
  archiveBtn.disabled = true;
  sel.textContent = '2 archived';

  const selectedRows = rows.filter((row) => row.classList.contains('selected'));
  gsap.timeline()
    .to(selectedRows, { height: 0, opacity: 0, duration: 0.45, ease: 'power2.in', stagger: 0.07 })
    .fromTo(toast, { y: 90, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: SLIDE_UP, ease: 'expo.out' }, 0.15);

  clock.v = COUNTDOWN;
  chip.textContent = `${Math.ceil(COUNTDOWN)}s`;
  drainTweens.push(
    gsap.to(bar, { scaleX: 0, duration: COUNTDOWN, ease: 'none', delay: 0.15 }),
    gsap.to(clock, {
      v: 0, duration: COUNTDOWN, ease: 'none', delay: 0.15,
      onUpdate() { chip.textContent = `${Math.max(0, Math.ceil(clock.v))}s`; },
    })
  );
  autoUndo = gsap.delayedCall(AUTO_UNDO_AT, undo);
}

function undo() {
  if (phase !== 'counting') return;
  phase = 'restored';
  drainTweens.forEach((tween) => tween.kill());
  if (autoUndo) autoUndo.kill();

  toast.classList.add('done');
  gsap.to(chip, { autoAlpha: 0, scale: 0.6, duration: 0.2, ease: 'power2.in' });
  gsap.to(boxIc, { autoAlpha: 0, rotation: 30, scale: 0.6, duration: 0.22, ease: 'power2.in' });
  gsap.fromTo(okIc, { autoAlpha: 0, rotation: -30, scale: 0.6 }, { autoAlpha: 1, rotation: 0, scale: 1, duration: 0.4, ease: 'back.out(2)', delay: 0.15 });
  swapLabel(RESTORED_TITLE, RESTORED_SUB);
  gsap.set(bar, { scaleX: 0, backgroundColor: '#5eea7a' });
  gsap.to(bar, { scaleX: 1, duration: 0.5, ease: 'power2.out' });

  rows.filter((row) => row.classList.contains('selected')).forEach((row, i) => {
    gsap.to(row, { height: ROW_H, opacity: 1, duration: 0.55, ease: 'power3.out', delay: 0.08 + i * 0.07 });
  });
  sel.textContent = '2 selected';
  archiveBtn.disabled = false;

  gsap.to(toast, { y: 90, autoAlpha: 0, duration: 0.5, ease: 'power2.in', delay: RESTORE_HOLD, onComplete: resetToast });
}

function resetToast() {
  phase = 'idle';
  toast.classList.remove('done');
  gsap.set(boxIc, { autoAlpha: 1, rotation: 0, scale: 1 });
  gsap.set(okIc, { autoAlpha: 0, rotation: -30, scale: 0.6 });
  gsap.set(chip, { autoAlpha: 1, scale: 1 });
  chip.textContent = `${Math.ceil(COUNTDOWN)}s`;
  toastTitle.textContent = ARCHIVED_TITLE;
  toastSub.textContent = ARCHIVED_SUB;
  gsap.set(bar, { scaleX: 1, backgroundColor: '#ffb454' });
  gsap.set(toast, { y: 90, autoAlpha: 0 });
}

archiveBtn.addEventListener('click', archive);
undoBtn.addEventListener('click', undo);

gsap.from('.app', { y: 28, autoAlpha: 0, duration: 0.8, ease: 'power3.out' });
