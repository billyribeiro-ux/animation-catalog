/**
 * Sliding toast notifications that push the existing stack downward via GSAP Flip.
 *
 * Before prepending a new toast, Flip.getState records every existing card's vertical position.
 * Once the new node is inserted, Flip.from smoothly pushes the stack down while the incoming
 * card glides in from the right edge.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE_DURATION = 0.82; // seconds for an incoming toast to slide into place
const PUSH_DURATION = 0.82; // seconds for older stacked toasts to shift downward
const SLIDE_OFFSET = 320; // px horizontal entry travel from the right
const SEQUENCE_GAP = 0.92; // seconds before the paired follow-up event arrives
const MAX_TOASTS = 5; // maximum visible items kept in the stack
const EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const SEED_EVENTS = [
  {
    tone: 'violet',
    icon: '◈',
    title: 'Asset manifest synced',
    meta: '42 immutable bundles verified in Frankfurt',
    stamp: '00:14 ago · eu-central-1',
  },
  {
    tone: 'sky',
    icon: '✓',
    title: 'Release #418 live',
    meta: 'Edge cache warmed across 14 global regions',
    stamp: '02:08 ago · global',
  },
];

const QUEUE_EVENTS = [
  {
    tone: 'amber',
    icon: '▸',
    title: 'Pipeline #419 verifying',
    meta: 'Integrity checksums passed · 214 modules compiled',
    stamp: 'Just now · build-worker-04',
    build: '#419',
  },
  {
    tone: 'mint',
    icon: '✓',
    title: 'Release #419 promoted',
    meta: 'Zero-downtime swap complete across 14 edge nodes',
    stamp: 'Just now · edge-router',
    build: '#419',
  },
  {
    tone: 'violet',
    icon: '◈',
    title: 'TLS certificates rotated',
    meta: 'Wildcard edge certificates renewed for 90 days',
    stamp: 'Just now · security',
    build: '#420',
  },
  {
    tone: 'sky',
    icon: '⚡',
    title: 'Canary latency improved',
    meta: 'Median cold start reduced from 212 ms to 146 ms',
    stamp: 'Just now · telemetry',
    build: '#420',
  },
];

const stack = document.querySelector('[data-toast-stack]');
const pushBtn = document.querySelector('[data-push-toast]');
const clearBtn = document.querySelector('[data-clear-toasts]');
const countEl = document.querySelector('[data-stack-count]');
const buildEl = document.querySelector('[data-build-num]');

let queueIndex = 0;
let pendingTimer = null;

function updateCount() {
  const count = stack.children.length;
  countEl.textContent = `${count} active`;
}

function buildToast(item) {
  const el = document.createElement('article');
  el.className = 'toast';
  el.dataset.tone = item.tone;
  el.innerHTML = `
    <div class="toast-badge" aria-hidden="true">${item.icon}</div>
    <div>
      <div class="toast-title">${item.title}</div>
      <div class="toast-meta">${item.meta}</div>
      <div class="toast-time">${item.stamp}</div>
    </div>
    <button class="toast-close" type="button" aria-label="Dismiss notification">×</button>
    <div class="toast-bar"></div>
  `;
  el.querySelector('.toast-close').addEventListener('click', () => removeToast(el));
  return el;
}

function pushToast(item, animate = true) {
  const existing = [...stack.children];
  const state = animate && existing.length ? Flip.getState(existing) : null;

  const toast = buildToast(item);
  stack.prepend(toast);

  if (item.build) {
    buildEl.textContent = item.build;
  }

  while (stack.children.length > MAX_TOASTS) {
    stack.lastElementChild.remove();
  }

  updateCount();

  if (!animate) return;

  if (state) {
    Flip.from(state, {
      duration: PUSH_DURATION,
      ease: EASE,
      prune: true,
    });
  }

  gsap.fromTo(
    toast,
    { x: SLIDE_OFFSET, opacity: 0, scale: 0.95 },
    { x: 0, opacity: 1, scale: 1, duration: SLIDE_DURATION, ease: EASE }
  );

  const bar = toast.querySelector('.toast-bar');
  gsap.fromTo(bar, { scaleX: 1 }, { scaleX: 0, duration: 5.5, ease: 'none' });
}

function removeToast(toast) {
  const siblings = [...stack.children].filter((node) => node !== toast);
  const state = Flip.getState(siblings);

  gsap.to(toast, {
    x: SLIDE_OFFSET * 0.6,
    opacity: 0,
    duration: 0.32,
    ease: 'power2.in',
    onComplete() {
      toast.remove();
      updateCount();
      Flip.from(state, { duration: PUSH_DURATION * 0.7, ease: EASE, prune: true });
    },
  });
}

function resetStack() {
  if (pendingTimer) {
    clearTimeout(pendingTimer);
    pendingTimer = null;
  }
  stack.innerHTML = '';
  queueIndex = 0;
  buildEl.textContent = '#418';
  [...SEED_EVENTS].reverse().forEach((item) => pushToast(item, false));
}

function dispatchEventPair() {
  const first = QUEUE_EVENTS[queueIndex % QUEUE_EVENTS.length];
  queueIndex++;
  pushToast(first, true);

  if (pendingTimer) clearTimeout(pendingTimer);
  pendingTimer = setTimeout(() => {
    const second = QUEUE_EVENTS[queueIndex % QUEUE_EVENTS.length];
    queueIndex++;
    pushToast(second, true);
    pendingTimer = null;
  }, SEQUENCE_GAP * 1000);
}

resetStack();
pushBtn.addEventListener('click', dispatchEventPair);
clearBtn.addEventListener('click', resetStack);
