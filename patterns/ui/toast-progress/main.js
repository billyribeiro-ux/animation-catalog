/**
 * Toast with a draining progress line: notifications enter cleanly into a corner stack,
 * drain a linear progress bar and live countdown over their lifetime, pause smoothly on
 * pointer hover, and exit once empty.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TOAST_DURATION = 3.2; // seconds before the progress bar empties and dismisses the toast
const ENTER_DURATION = 0.36; // seconds for the toast to slide into the stack
const EXIT_DURATION = 0.32; // seconds for the toast to fold out when dismissed
const PAUSE_ON_HOVER = true; // freeze the draining progress bar while the pointer rests on it
const TONES = {
  success: { color: '#2dd4bf', soft: 'rgba(45, 212, 191, 0.16)', icon: '✓' },
  warn: { color: '#f59e0b', soft: 'rgba(245, 158, 11, 0.16)', icon: '!' },
  info: { color: '#60a5fa', soft: 'rgba(96, 165, 250, 0.16)', icon: 'i' },
};
// ---------------------------------------------------------------------------------------------

const stack = document.querySelector('[data-toast-stack]');
const triggers = [...document.querySelectorAll('[data-trigger]')];

function spawnToast({ title, msg, tone = 'success' }) {
  const palette = TONES[tone] || TONES.success;

  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.style.setProperty('--tone', palette.color);
  toast.style.setProperty('--tone-soft', palette.soft);

  toast.innerHTML = `
    <div class="toast-wash" data-wash></div>
    <div class="toast-body">
      <span class="toast-icon" aria-hidden="true">${palette.icon}</span>
      <div class="toast-copy">
        <div class="toast-title-row">
          <span class="toast-title"></span>
          <span class="toast-timer" data-timer>${TOAST_DURATION.toFixed(1)}s</span>
        </div>
        <p class="toast-msg"></p>
      </div>
      <button class="toast-close" type="button" aria-label="Dismiss notification">×</button>
    </div>
    <div class="toast-track"><div class="toast-bar" data-bar></div></div>
  `;

  toast.querySelector('.toast-title').textContent = title;
  toast.querySelector('.toast-msg').textContent = msg;

  const bar = toast.querySelector('[data-bar]');
  const wash = toast.querySelector('[data-wash]');
  const timerEl = toast.querySelector('[data-timer]');
  const closeBtn = toast.querySelector('.toast-close');

  stack.prepend(toast);

  gsap.fromTo(
    toast,
    { x: 48, opacity: 0, scale: 0.96 },
    { x: 0, opacity: 1, scale: 1, duration: ENTER_DURATION, ease: 'power3.out' }
  );

  let dismissed = false;
  const drain = gsap.to([bar, wash], {
    scaleX: 0,
    duration: TOAST_DURATION,
    ease: 'none',
    onUpdate() {
      const remaining = Math.max(0, TOAST_DURATION * (1 - drain.progress()));
      timerEl.textContent = `${remaining.toFixed(1)}s`;
    },
    onComplete: dismiss,
  });

  function dismiss() {
    if (dismissed) return;
    dismissed = true;
    drain.kill();
    gsap.to(toast, {
      x: 42,
      opacity: 0,
      height: 0,
      marginTop: 0,
      marginBottom: 0,
      duration: EXIT_DURATION,
      ease: 'power2.in',
      onComplete: () => toast.remove(),
    });
  }

  closeBtn.addEventListener('click', dismiss);

  if (PAUSE_ON_HOVER) {
    toast.addEventListener('pointerenter', () => drain.pause());
    toast.addEventListener('pointerleave', () => drain.resume());
  }
}

triggers.forEach((button) => {
  button.addEventListener('click', () => {
    gsap.fromTo(button, { scale: 0.97 }, { scale: 1, duration: 0.28, ease: 'power2.out' });
    spawnToast({
      title: button.dataset.title,
      msg: button.dataset.msg,
      tone: button.dataset.tone,
    });
  });
});
