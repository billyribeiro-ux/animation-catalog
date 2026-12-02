/**
 * Toast stack cascade: notifications slide in from the bottom-right corner, stack upward with
 * progressive scale and depth opacity, and dismiss cleanly in sequence on an automated showcase
 * cycle while supporting manual pushes and dismissals.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_VISIBLE = 4; // maximum stacked toasts kept on screen simultaneously
const OFFSET_Y = 82; // vertical px spacing between stacked cards
const SCALE_STEP = 0.055; // scale reduction per level of depth in the stack
const ENTER_DURATION = 0.62; // seconds for a new toast to slide and spring into place
const PUSH_INTERVAL = 1.05; // seconds between automatic cascade events
const LIFETIME = 3.8; // seconds a toast remains before auto-dismissing
// ---------------------------------------------------------------------------------------------

const FEED = [
  { tone: 'ok', icon: '✓', title: 'Production build live', body: 'v4.12.0 promoted to 14 edge regions in 3.4s.' },
  { tone: 'info', icon: '↓', title: 'Cache warmed across APAC', body: 'Hit rate climbed to 98.2% on Tokyo and Sydney POPs.' },
  { tone: 'warn', icon: '!', title: 'P95 latency spike noted', body: 'Worker pool auto-scaled +6 instances in us-east.' },
  { tone: 'accent', icon: '★', title: 'Canary checks passed', body: 'All 128 integration specs green with 0 regressions.' },
  { tone: 'ok', icon: '✓', title: 'SSL certificate renewed', body: 'Wildcard edge cert rotated with zero dropped TLS handshakes.' },
];

const dock = document.querySelector('[data-dock]');
const pushButtons = [...document.querySelectorAll('[data-push]')];

const stack = [];
let feedIndex = 0;

function layoutStack() {
  stack.forEach((item, depth) => {
    const scale = Math.max(0.82, 1 - depth * SCALE_STEP);
    const y = -depth * OFFSET_Y;
    const opacity = Math.max(0.42, 1 - depth * 0.14);
    item.el.style.zIndex = String(100 - depth);
    gsap.to(item.el, {
      y,
      scale,
      opacity,
      duration: 0.52,
      ease: 'power3.out',
      overwrite: 'auto',
    });
  });
}

function dismissToast(item) {
  const index = stack.indexOf(item);
  if (index === -1) return;
  stack.splice(index, 1);
  if (item.timer) item.timer.kill();
  layoutStack();

  gsap.to(item.el, {
    x: 90,
    opacity: 0,
    scale: 0.9,
    duration: 0.42,
    ease: 'power2.in',
    onComplete: () => item.el.remove(),
  });
}

function pushToast(preset, instant = false) {
  const data = preset || FEED[feedIndex++ % FEED.length];
  const el = document.createElement('article');
  el.className = 'toast';
  el.dataset.tone = data.tone;
  el.innerHTML = `
    <div class="toast-inner">
      <div class="toast-icon" aria-hidden="true">${data.icon}</div>
      <div>
        <div class="toast-title">${data.title}</div>
        <div class="toast-body">${data.body}</div>
      </div>
      <button class="toast-close" aria-label="Dismiss notification">×</button>
    </div>
    <div class="toast-bar"></div>
  `;
  dock.appendChild(el);

  const bar = el.querySelector('.toast-bar');
  const item = { el, timer: null };
  el.querySelector('.toast-close').addEventListener('click', () => dismissToast(item));

  stack.unshift(item);
  while (stack.length > MAX_VISIBLE) {
    dismissToast(stack[stack.length - 1]);
  }

  if (instant) {
    gsap.set(el, { x: 0, y: 0, scale: 1, opacity: 1 });
  } else {
    gsap.fromTo(
      el,
      { x: 110, y: 24, scale: 0.92, opacity: 0 },
      { x: 0, y: 0, scale: 1, opacity: 1, duration: ENTER_DURATION, ease: 'back.out(1.25)' }
    );
  }

  gsap.fromTo(bar, { scaleX: 1 }, { scaleX: 0, duration: LIFETIME, ease: 'none' });
  item.timer = gsap.delayedCall(LIFETIME, () => dismissToast(item));

  layoutStack();
}

pushButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const tone = button.dataset.push;
    const match = FEED.find((entry) => entry.tone === tone) || FEED[0];
    pushToast(match);
  });
});

// Start warm with one toast visible so the first frame already shows the stack anchor.
pushToast(FEED[0], true);
feedIndex = 1;

function scheduleNext() {
  gsap.delayedCall(PUSH_INTERVAL, () => {
    pushToast();
    scheduleNext();
  });
}
scheduleNext();
