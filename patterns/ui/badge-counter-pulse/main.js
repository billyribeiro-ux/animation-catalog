/**
 * Badge Counter Pulse.
 * Incoming workspace events increment a notification bell badge and matching category pill
 * with an elastic scale pop, damped bell chime swing, and expanding radar ping ring.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PULSE_INTERVAL = 0.85; // seconds between automatic incoming notifications
const POP_SCALE = 1.42; // peak badge scale during elastic pop
const RING_SCALE = 2.65; // final radar ring expansion multiplier
const RING_DURATION = 0.88; // seconds for the radar ping ring to expand and fade
const EVENTS = [
  { pill: 0, msg: 'Production build #842 verified across all edge workers' },
  { pill: 1, msg: 'Memory threshold reached 84% on worker-pool-b' },
  { pill: 2, msg: 'T. Lee requested your review on PR #431 · token sync' },
  { pill: 0, msg: 'Zero-downtime migration completed for billing-eu' },
  { pill: 2, msg: 'M. Reid replied in #design-systems · popover springs' },
];
// ---------------------------------------------------------------------------------------------

const bellIcon = document.querySelector('[data-bell-icon]');
const bellCountEl = document.querySelector('[data-bell-count]');
const bellRing = document.querySelector('[data-bell-ring]');
const pills = [...document.querySelectorAll('[data-pill]')];
const feed = document.querySelector('[data-feed]');
const simulateBtn = document.querySelector('[data-simulate]');
const bellBtn = document.querySelector('[data-bell-btn]');

let totalCount = 12;
const pillCounts = [4, 3, 5];
let eventCursor = 0;

function pulseBadge(el, ring) {
  gsap.fromTo(
    el,
    { scale: POP_SCALE },
    { scale: 1, duration: 0.62, ease: 'elastic.out(1.2, 0.45)', overwrite: true }
  );
  gsap.fromTo(
    ring,
    { scale: 0.85, opacity: 0.9 },
    { scale: RING_SCALE, opacity: 0, duration: RING_DURATION, ease: 'power2.out', overwrite: true }
  );
}

function ringBell() {
  gsap.killTweensOf(bellIcon);
  const tl = gsap.timeline();
  tl.to(bellIcon, { rotation: 18, duration: 0.1, ease: 'power2.out' })
    .to(bellIcon, { rotation: -14, duration: 0.14, ease: 'power2.inOut' })
    .to(bellIcon, { rotation: 8, duration: 0.14, ease: 'power2.inOut' })
    .to(bellIcon, { rotation: 0, duration: 0.22, ease: 'power2.out' });
}

function emitNotification() {
  const item = EVENTS[eventCursor % EVENTS.length];
  eventCursor++;

  totalCount++;
  pillCounts[item.pill]++;
  bellCountEl.textContent = String(totalCount);

  const pillEl = pills[item.pill];
  const pillNum = pillEl.querySelector('[data-pill-num]');
  const pillRing = pillEl.querySelector('[data-pill-ring]');
  pillNum.textContent = String(pillCounts[item.pill]);

  ringBell();
  pulseBadge(bellCountEl, bellRing);
  pulseBadge(pillNum, pillRing);

  const rows = [...feed.querySelectorAll('.feed-row')];
  rows.forEach((row) => row.classList.remove('is-fresh'));

  const row = document.createElement('div');
  row.className = 'feed-row is-fresh';
  row.innerHTML = `<span class="feed-msg">${item.msg}</span><span class="feed-time">just now</span>`;
  feed.prepend(row);
  if (feed.children.length > 3) feed.lastElementChild.remove();

  gsap.fromTo(
    row,
    { y: -12, opacity: 0 },
    { y: 0, opacity: 1, duration: 0.42, ease: 'power3.out' }
  );
}

simulateBtn.addEventListener('click', emitNotification);
bellBtn.addEventListener('click', emitNotification);

// Fire quickly after load, then loop cleanly so every captured frame shows active motion.
gsap.delayedCall(0.18, () => {
  emitNotification();
  gsap.timeline({ repeat: -1 }).call(emitNotification, null, PULSE_INTERVAL);
});
