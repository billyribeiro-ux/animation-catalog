/**
 * Stacked modals. Two native <dialog>s. Opening the second on top of the first pushes the
 * first back: it scales down, lifts a little and softens out of focus while the browser's own
 * backdrop dims it. Closing the front dialog springs the one behind forward again. Focus
 * returns to whichever control opened a dialog, and Escape or a press on the backdrop closes
 * the top one with the same motion.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ENTER = 0.5; // seconds for a dialog to arrive
const ENTER_EASE = 'power3.out';
const EXIT = 0.26; // seconds for a dialog to leave
const EXIT_EASE = 'power2.in';
const PUSH = 0.6; // seconds the back dialog takes to recede
const PUSH_SCALE = 0.92; // scale it recedes to
const PUSH_LIFT = 14; // px it rises as it recedes
const PUSH_BLUR = 6; // px of blur it softens to
const RETURN = 0.45; // seconds it takes to come forward again
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const secs = (value) => (reduced ? 0 : value);
const invite = document.querySelector('[data-modal="invite"]');
const role = document.querySelector('[data-modal="role"]');
const picks = gsap.utils.toArray('[data-pick]');
const roleName = document.querySelector('[data-role-name]');
let chosen = 'Editor';
let run = null; // the animation in flight; the next action replaces it

// A dialog arrives from slightly below while its backdrop fades in.
function arrive(dialog) {
  return gsap.fromTo(
    dialog,
    { opacity: 0, scale: 0.94, y: 16, '--backdrop': 0 },
    { opacity: 1, scale: 1, y: 0, '--backdrop': 1, duration: secs(ENTER), ease: ENTER_EASE },
  );
}

// It leaves by falling back a little as the backdrop clears; the browser hides it at the end.
function leave(dialog) {
  return gsap
    .timeline({ onComplete: () => dialog.close() })
    .to(dialog, { opacity: 0, scale: 0.96, y: 10, duration: secs(EXIT), ease: EXIT_EASE }, 0)
    .to(dialog, { '--backdrop': 0, duration: secs(EXIT) }, 0);
}

function openInvite() {
  if (invite.open) return;
  run?.kill();
  gsap.set(invite, { filter: 'blur(0px)' });
  invite.showModal();
  run = arrive(invite);
}

function closeInvite() {
  if (!invite.open || role.open) return;
  run?.kill();
  run = leave(invite);
}

function openRole() {
  if (role.open) return;
  run?.kill();
  role.showModal();
  run = gsap
    .timeline()
    .fromTo(role, { opacity: 0, scale: 0.9, y: 22, '--backdrop': 0 }, { opacity: 1, scale: 1, y: 0, '--backdrop': 1, duration: secs(ENTER), ease: ENTER_EASE }, 0)
    .fromTo(picks, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: secs(0.4), stagger: 0.05, ease: 'power2.out' }, 0.08)
    // The push: the dialog behind recedes.
    .to(invite, { scale: PUSH_SCALE, y: -PUSH_LIFT, filter: `blur(${PUSH_BLUR}px)`, duration: secs(PUSH), ease: 'power3.inOut' }, 0);
}

function closeRole() {
  if (!role.open) return;
  run?.kill();
  run = gsap
    .timeline()
    .to(role, { opacity: 0, scale: 0.96, y: 14, duration: secs(EXIT), ease: EXIT_EASE }, 0)
    .to(role, { '--backdrop': 0, duration: secs(EXIT) }, 0)
    .add(() => role.close(), secs(EXIT))
    // The dialog behind comes forward again.
    .to(invite, { scale: 1, y: 0, filter: 'blur(0px)', duration: secs(RETURN), ease: 'power3.out' }, 0.04);
}

function select(pick) {
  chosen = pick.dataset.pick;
  picks.forEach((option) => option.setAttribute('aria-checked', String(option === pick)));
}

document.querySelector('[data-open-invite]').addEventListener('click', openInvite);
document.querySelector('[data-open-role]').addEventListener('click', openRole);
document.querySelector('[data-send]').addEventListener('click', closeInvite);
document.querySelector('[data-apply]').addEventListener('click', () => {
  roleName.textContent = chosen;
  gsap.fromTo(roleName, { yPercent: 50, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.35, ease: 'power3.out', delay: 0.25 });
  closeRole();
});
invite.querySelectorAll('[data-close]').forEach((button) => button.addEventListener('click', closeInvite));
role.querySelectorAll('[data-close]').forEach((button) => button.addEventListener('click', closeRole));
picks.forEach((pick) => pick.addEventListener('click', () => select(pick)));

[invite, role].forEach((dialog) => {
  // Escape asks to close the top dialog; answer it with the same motion.
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    (dialog === role ? closeRole : closeInvite)();
  });
  // A press on the backdrop is reported as a click on the <dialog> itself, outside its box.
  dialog.addEventListener('click', (event) => {
    const box = dialog.getBoundingClientRect();
    const outside = event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
    if (event.target === dialog && outside) (dialog === role ? closeRole : closeInvite)();
  });
  // Whatever closed it, the dialog starts clean next time.
  dialog.addEventListener('close', () => {
    gsap.set(dialog, { clearProps: 'opacity,transform,translate,filter' });
    dialog.style.removeProperty('--backdrop');
  });
});

// The page opens in the middle of the flow: the first dialog is already up.
openInvite();
