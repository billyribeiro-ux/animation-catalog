/**
 * Toast stack. Each toast springs up from the bottom-right corner with an overshoot and lands at
 * the front of a stack; the toasts already there lift and shrink a step to make room. After a
 * lifetime each one drops away and the stack closes up. One press on the deploy button reports
 * a pipeline as three toasts in sequence.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ENTER = 0.7; // seconds for a toast to spring in
const ENTER_EASE = 'back.out(1.8)'; // overshoots past its place, then settles
const TRAVEL = 90; // px a toast rises from below as it enters
const SPAWN_EVERY = 0.5; // seconds between the toasts one press spawns
const SPACING = 12; // px between stacked toasts
const SHRINK = 0.045; // scale a toast loses for each step back in the stack
const RESTACK = 0.5; // seconds for the stack to make room or close a gap
const LIFETIME = 4.6; // seconds a toast stays before it leaves on its own
const LEAVE = 0.35; // seconds for a toast to leave
// ---------------------------------------------------------------------------------------------

const STEPS = [
  { type: 'info', title: 'Build started', meta: 'v4.2.0 · main · 12 commits' },
  { type: 'success', title: 'Tests passed', meta: '214 passed · 0 failed · 48s' },
  { type: 'success', title: 'Deployed to production', meta: 'edge-eu-1 · live in 2.1s' },
];

const toaster = document.querySelector('[data-toaster]');
const template = document.querySelector('[data-toast-template]');
const button = document.querySelector('[data-spawn]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const time = (seconds) => (reduced ? 0 : seconds);
const live = []; // toasts on screen, oldest first

/** Newest at the front (the bottom); each one behind lifts by the height of those in front and shrinks a step. */
function restack() {
  let lift = 0;
  for (let index = live.length - 1; index >= 0; index--) {
    const toast = live[index];
    if (live.length - 1 - index > 0) {
      gsap.to(toast, { y: -lift, scale: 1 - (live.length - 1 - index) * SHRINK, duration: time(RESTACK), ease: 'power3.out', overwrite: 'auto' });
    }
    lift += toast.offsetHeight + SPACING;
  }
}

function spawn({ type, title, meta }) {
  const toast = template.content.firstElementChild.cloneNode(true);
  toast.dataset.type = type;
  toast.querySelector('[data-title]').textContent = title;
  toast.querySelector('[data-meta]').textContent = meta;
  toaster.append(toast);
  live.push(toast);

  gsap.set(toast, { y: TRAVEL, scale: 0.92, autoAlpha: 0, zIndex: 10 + live.length, transformOrigin: '50% 100%' });
  restack();
  gsap.to(toast, { y: 0, duration: time(ENTER), ease: ENTER_EASE });
  gsap.to(toast, { scale: 1, autoAlpha: 1, duration: time(0.3), ease: 'power2.out' });

  const timeout = window.setTimeout(() => dismiss(toast), LIFETIME * 1000);
  toast.querySelector('[data-close]').addEventListener('click', () => {
    window.clearTimeout(timeout);
    dismiss(toast);
  });
}

function dismiss(toast) {
  const index = live.indexOf(toast);
  if (index === -1) return; // already leaving
  live.splice(index, 1);
  restack();
  gsap.to(toast, { y: '+=24', scale: '-=0.05', autoAlpha: 0, duration: time(LEAVE), ease: 'power2.in', onComplete: () => toast.remove() });
}

let running = false;
button.addEventListener('click', () => {
  if (running) return;
  running = true;
  STEPS.forEach((step, index) => gsap.delayedCall(index * SPAWN_EVERY, () => spawn(step)));
  gsap.delayedCall(STEPS.length * SPAWN_EVERY, () => {
    running = false;
  });
});
