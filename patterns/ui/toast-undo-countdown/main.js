/**
 * Toast undo countdown: a synchronized GSAP timeline drains the bottom bar, sweeps a
 * translucent wash across the toast body, and empties a radial timer ring while updating
 * the remaining-seconds readout. Clicking Undo cancels the countdown and restores the item.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const COUNTDOWN_SEC = 3.6; // seconds before the destructive action commits
const LOOP_HOLD = 0.85; // seconds to hold after expiry before replaying in preview
// ---------------------------------------------------------------------------------------------

const bar = document.querySelector('[data-bar]');
const wash = document.querySelector('[data-wash]');
const ring = document.querySelector('[data-ring]');
const ringSec = document.querySelector('[data-ring-sec]');
const readout = document.querySelector('[data-readout]');
const toastTitle = document.querySelector('[data-toast-title]');
const toastSub = document.querySelector('[data-toast-sub]');
const undoBtn = document.querySelector('[data-undo]');
const replayBtn = document.querySelector('[data-replay]');
const archivedCard = document.querySelector('[data-archived-card]');
const cardPill = document.querySelector('[data-card-pill]');

const clock = { remaining: COUNTDOWN_SEC };
let tl = null;
let restored = false;

function startCountdown() {
  if (tl) tl.kill();
  restored = false;
  clock.remaining = COUNTDOWN_SEC;

  archivedCard.classList.add('is-archived');
  cardPill.classList.add('warn');
  cardPill.textContent = 'Deleting';
  toastTitle.textContent = 'Moved plate-05-dunes.exr to trash';
  toastSub.textContent = 'Permanent deletion runs when the countdown bar empties';
  undoBtn.textContent = 'Undo';

  gsap.set([bar, wash], { scaleX: 1 });
  gsap.set(ring, { drawSVG: '0% 100%' });

  tl = gsap.timeline({
    repeat: -1,
    repeatDelay: LOOP_HOLD,
    onRepeat() {
      clock.remaining = COUNTDOWN_SEC;
      toastTitle.textContent = 'Moved plate-05-dunes.exr to trash';
      toastSub.textContent = 'Permanent deletion runs when the countdown bar empties';
      cardPill.textContent = 'Deleting';
    },
  });

  tl.to([bar, wash], { scaleX: 0, duration: COUNTDOWN_SEC, ease: 'none' }, 0)
    .to(ring, { drawSVG: '0% 0%', duration: COUNTDOWN_SEC, ease: 'none' }, 0)
    .to(
      clock,
      {
        remaining: 0,
        duration: COUNTDOWN_SEC,
        ease: 'none',
        onUpdate() {
          const val = Math.max(0, clock.remaining).toFixed(1);
          ringSec.textContent = val;
          readout.textContent = `${val}s left`;
        },
        onComplete() {
          toastTitle.textContent = 'Deleted plate-05-dunes.exr';
          toastSub.textContent = 'Grace window expired · resetting preview';
          cardPill.textContent = 'Removed';
        },
      },
      0
    );
}

undoBtn.addEventListener('click', () => {
  if (restored) {
    startCountdown();
    return;
  }
  restored = true;
  if (tl) tl.kill();
  archivedCard.classList.remove('is-archived');
  cardPill.classList.remove('warn');
  cardPill.textContent = 'Restored';
  toastTitle.textContent = 'Restored plate-05-dunes.exr';
  toastSub.textContent = 'Asset returned to Nordic Archive intact';
  ringSec.textContent = 'OK';
  readout.textContent = 'Cancelled';
  undoBtn.textContent = 'Archive again';
  gsap.to([bar, wash], { scaleX: 0, duration: 0.35, ease: 'power2.out' });
  gsap.to(ring, { drawSVG: '0% 100%', duration: 0.35, ease: 'power2.out' });
});

replayBtn.addEventListener('click', startCountdown);

startCountdown();
