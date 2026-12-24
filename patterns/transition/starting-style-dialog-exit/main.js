/**
 * Pure-CSS @starting-style + transition-behavior: allow-discrete confirmation dialog.
 *
 * The script only measures the trigger button's offset from the viewport center (so the
 * CSS transform rises from and shrinks back toward the button) and calls showModal() /
 * close(). Every frame of the enter, backdrop fade, actions-first exit, and display/overlay
 * deferral is handled natively by CSS.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ENTER_MS = 460; // pure-CSS enter duration in milliseconds
const EXIT_MS = 1240; // pure-CSS exit duration in milliseconds
const ACTIONS_EXIT_MS = 280; // actions row fades out first before the card finishes shrinking
const AUTO_DISMISS_MS = 1680; // ms after opening before the first preview cycle begins its exit
// ---------------------------------------------------------------------------------------------

const trigger = document.querySelector('[data-trigger]');
const dialog = document.querySelector('[data-dialog]');
const cancelBtn = document.querySelector('[data-cancel]');
const confirmBtn = document.querySelector('[data-confirm]');
const statusEl = document.querySelector('[data-status]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const root = document.documentElement.style;
if (!reduced) {
  root.setProperty('--enter-ms', `${ENTER_MS}ms`);
  root.setProperty('--exit-ms', `${EXIT_MS}ms`);
  root.setProperty('--actions-exit-ms', `${ACTIONS_EXIT_MS}ms`);
}

let dismissTimer = 0;
let hasAutoDismissed = false;

function syncOriginFromTrigger() {
  const rect = trigger.getBoundingClientRect();
  const btnCenterX = rect.left + rect.width * 0.5;
  const btnCenterY = rect.top + rect.height * 0.5;
  const dx = Math.round(btnCenterX - window.innerWidth * 0.5);
  const dy = Math.round(btnCenterY - window.innerHeight * 0.5);
  dialog.style.setProperty('--dx', `${dx}px`);
  dialog.style.setProperty('--dy', `${dy}px`);
}

function openDialog() {
  if (dialog.open) return;
  clearTimeout(dismissTimer);
  syncOriginFromTrigger();
  dialog.showModal();
  statusEl.textContent = 'Awaiting confirmation';

  // On the first open, automatically initiate the exit after the dialog has been open long
  // enough to inspect, so a single click demonstrates both the enter and the allow-discrete exit.
  if (!hasAutoDismissed) {
    hasAutoDismissed = true;
    dismissTimer = window.setTimeout(() => {
      if (dialog.open) closeDialog('Dismissed to draft');
    }, AUTO_DISMISS_MS);
  }
}

function closeDialog(nextStatus) {
  clearTimeout(dismissTimer);
  if (!dialog.open) return;
  dialog.close();
  statusEl.textContent = nextStatus;
}

trigger.addEventListener('click', openDialog);
cancelBtn.addEventListener('click', () => closeDialog('Kept in draft'));
confirmBtn.addEventListener('click', () => closeDialog('Dispatched to bindery'));

dialog.addEventListener('click', (event) => {
  if (event.target === dialog) closeDialog('Dismissed to draft');
});

window.addEventListener('resize', () => {
  if (dialog.open) syncOriginFromTrigger();
});
