/**
 * Modal dialog. Opening scales the panel up from a smaller size while it fades in, and the
 * page behind it dims and blurs. Closing is spring-like: the panel swells for a beat, then
 * collapses away as the blur clears. Built on the native <dialog>, so focus trapping, Escape
 * and focus return come for free.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SCALE_FROM = 0.92; // scale the panel opens from
const RISE = 16; // px the panel rises as it opens
const ENTER = 0.5; // seconds for the entrance
const ENTER_EASE = 'power3.out';
const EXIT_SCALE = 0.86; // scale the panel collapses to
const EXIT_DROP = 8; // px the panel falls as it leaves
const EXIT = 0.32; // seconds for the exit
const EXIT_EASE = 'back.in(1.8)'; // overshoots past full size first: the spring-like swell
// ---------------------------------------------------------------------------------------------

const dialog = document.querySelector('[data-dialog]');
const total = document.querySelector('[data-total]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let run = null; // the timeline in flight; the next action replaces it

function openDialog() {
  if (dialog.open) return;
  run?.kill();
  dialog.showModal();
  run = gsap.timeline();
  if (reduced) return run.set(dialog, { opacity: 1, scale: 1, y: 0, '--backdrop': 1 });
  run
    // `--backdrop` lives on the <dialog>; its ::backdrop inherits it, so GSAP can fade the dim and blur.
    .fromTo(dialog, { opacity: 0, scale: SCALE_FROM, y: RISE, '--backdrop': 0 }, { opacity: 1, scale: 1, y: 0, duration: ENTER, ease: ENTER_EASE }, 0)
    .to(dialog, { '--backdrop': 1, duration: ENTER, ease: 'power2.out' }, 0);
}

function closeDialog() {
  if (!dialog.open) return;
  run?.kill();
  const finish = () => {
    if (dialog.open) dialog.close();
  };
  if (reduced) {
    run = null;
    return finish();
  }
  run = gsap
    .timeline({ onComplete: finish })
    .to(dialog, { scale: EXIT_SCALE, y: EXIT_DROP, duration: EXIT, ease: EXIT_EASE }, 0)
    .to(dialog, { opacity: 0, duration: EXIT, ease: 'power2.in' }, 0)
    .to(dialog, { '--backdrop': 0, duration: EXIT + 0.06, ease: 'power2.in' }, 0);
}

document.querySelector('[data-open]').addEventListener('click', openDialog);
document.querySelectorAll('[data-close]').forEach((button) => button.addEventListener('click', closeDialog));

// A click that lands on the backdrop is retargeted to the <dialog> element itself.
dialog.addEventListener('click', (event) => {
  if (event.target === dialog) closeDialog();
});

// Escape asks to close; answer it with the animated exit.
dialog.addEventListener('cancel', (event) => {
  if (!event.cancelable) return;
  event.preventDefault();
  closeDialog();
});

// Whatever closed it, the panel starts clean next time.
dialog.addEventListener('close', () => {
  run?.kill();
  run = null;
  gsap.set(dialog, { clearProps: 'opacity,transform,translate' });
  dialog.style.removeProperty('--backdrop');
});

// The order total follows the frame choice.
dialog.querySelectorAll('input[name="frame"]').forEach((input) => {
  input.addEventListener('change', () => {
    total.textContent = `$${180 + Number(input.value)}`;
  });
});
