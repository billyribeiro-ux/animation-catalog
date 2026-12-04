/**
 * Corner notification stack: collapsed, the older toasts peek out from under the newest one;
 * hovering the stack fans it into a spaced column (and leaving folds it back neatly) while
 * the front toast keeps a live health-check bar draining and a rotating status line.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TOAST_H = 84;          // px height of one toast
const PEEK = 30;             // px of each older toast peeking out when collapsed
const GAP = 12;              // px between toasts when fanned out
const FAN_DURATION = 1.6;    // seconds the fan-out takes
const FAN_STAGGER = 0.1;     // seconds between toasts starting to move
const FAN_EASE = 'power2.inOut';
const COLLAPSE_DURATION = 0.7; // seconds the stack takes to fold back on leave
const TIMER_LOOP = 5.5;      // seconds the front health-check bar takes to drain
// ---------------------------------------------------------------------------------------------

const stack = document.querySelector('[data-stack]');
const toasts = [...stack.querySelectorAll('[data-toast]')];
const statusEl = stack.querySelector('[data-status]');
const bar = stack.querySelector('[data-bar]');

const dim = (i) => 1 - i * 0.2;
const squish = (i) => 1 - i * 0.045;
const collapsedH = TOAST_H + (toasts.length - 1) * PEEK + 14;
const expandedH = toasts.length * TOAST_H + (toasts.length - 1) * GAP + 14;

toasts.forEach((toast, i) => {
  toast.style.zIndex = String(30 - i);
  gsap.set(toast, { y: -i * PEEK, scale: squish(i), opacity: dim(i), transformOrigin: '50% 100%' });
});
gsap.set(stack, { height: collapsedH });

// Live deploy log: the front toast's status line keeps rotating while the bar drains.
const LINES = ['Running health checks…', '12 / 12 checks healthy', 'Promoted to production'];
let line = 0;
gsap.timeline({ repeat: -1 })
  .to(statusEl, { autoAlpha: 0, y: -6, duration: 0.2, ease: 'power2.in' })
  .add(() => {
    line = (line + 1) % LINES.length;
    statusEl.textContent = LINES[line];
  })
  .fromTo(statusEl, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.25, ease: 'power2.out' })
  .to(statusEl, { duration: 0.35 });
gsap.fromTo(bar, { scaleX: 1 }, { scaleX: 0, duration: TIMER_LOOP, ease: 'none', repeat: -1 });

let fanned = false;

stack.addEventListener('mouseenter', () => {
  if (fanned) return;
  fanned = true;
  gsap.killTweensOf(toasts);
  gsap.killTweensOf(stack);
  gsap.to(stack, { height: expandedH, duration: FAN_DURATION, ease: FAN_EASE, overwrite: 'auto' });
  gsap.to(toasts, {
    y: (i) => -i * (TOAST_H + GAP),
    scale: 1,
    opacity: 1,
    duration: FAN_DURATION,
    ease: FAN_EASE,
    stagger: FAN_STAGGER,
    overwrite: 'auto',
  });
});

stack.addEventListener('mouseleave', () => {
  if (!fanned) return;
  fanned = false;
  gsap.killTweensOf(toasts);
  gsap.killTweensOf(stack);
  gsap.to(stack, { height: collapsedH, duration: COLLAPSE_DURATION, ease: 'power3.inOut', overwrite: 'auto' });
  gsap.to(toasts, {
    y: (i) => -i * PEEK,
    scale: squish,
    opacity: dim,
    duration: COLLAPSE_DURATION,
    ease: 'power3.inOut',
    stagger: 0.05,
    overwrite: 'auto',
  });
});

gsap.from('.topbar', { y: -14, autoAlpha: 0, duration: 0.6, ease: 'power3.out' });
gsap.from('.wrap > *', { y: 20, autoAlpha: 0, duration: 0.65, ease: 'power3.out', stagger: 0.1, delay: 0.1 });
gsap.from(toasts, { x: 90, autoAlpha: 0, duration: 0.6, ease: 'power3.out', stagger: 0.1, delay: 0.25 });
