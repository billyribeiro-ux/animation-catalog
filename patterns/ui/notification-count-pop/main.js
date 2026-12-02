/**
 * Notification count pop: increments a badge counter with an elastic scale overshoot,
 * vertical digit roll inside a clipped window, expanding halo rings, and a damped bell swing.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const POP_SCALE = 1.44; // peak badge scale during the elastic pop
const POP_DURATION = 0.88; // seconds for the elastic scale settle
const ROLL_DURATION = 0.38; // seconds for the digit roll inside its clip window
const RING_SCALE = 2.55; // final scale of the expanding halo rings
const BELL_SWING = 18; // initial bell swing angle in degrees
const BURST_GAP_MS = 680; // milliseconds between chained alerts on the first trigger
// ---------------------------------------------------------------------------------------------

const INCOMING = [
  { title: 'Nora mentioned you in #design-tokens', sub: 'Updated spring easing presets for v2.4', time: 'just now' },
  { title: 'PR #842 approved by Dev Patel', sub: 'Motion curves verified on Safari & Chrome', time: 'just now' },
  { title: 'Production deploy succeeded', sub: 'kestrel-web-prod live on 12 edge nodes', time: 'just now' },
  { title: 'Comment on Billing Drawer spec', sub: 'Can we soften the close spring slightly?', time: 'just now' },
  { title: 'Weekly digest ready to review', sub: '18 issues closed, 4 milestones completed', time: 'just now' },
];

const SEED = [
  { title: 'Design review scheduled', sub: 'Tomorrow at 10:30 · Room 4B', time: '4m ago' },
  { title: 'Clara shared Q4 roadmap', sub: 'Added 3 interactive prototypes', time: '18m ago' },
  { title: 'API key rotation reminder', sub: 'Staging token expires in 6 days', time: '1h ago' },
];

const heroBadge = document.querySelector('[data-hero-badge]');
const navBadge = document.querySelector('[data-nav-badge]');
const digitTrack = document.querySelector('[data-digit-track]');
const ringA = document.querySelector('[data-ring-a]');
const ringB = document.querySelector('[data-ring-b]');
const bell = document.querySelector('[data-bell]');
const feedList = document.querySelector('[data-feed]');
const feedCount = document.querySelector('[data-feed-count]');
const triggerBtn = document.querySelector('[data-notify]');

let count = 3;
let incomingIdx = 0;
let firstTrigger = true;
let activePop = null;

function renderSeed() {
  SEED.forEach((item) => {
    const row = document.createElement('div');
    row.className = 'feed-item';
    row.innerHTML = `<div><strong>${item.title}</strong><span>${item.sub}</span></div><time>${item.time}</time>`;
    feedList.appendChild(row);
  });
}

function pushNotification() {
  const prev = count;
  count += 1;

  // Prepare the two-line vertical stack for a clean clipped roll (yPercent: 0 -> -50).
  digitTrack.innerHTML = `<span>${prev}</span><span>${count}</span>`;
  gsap.set(digitTrack, { yPercent: 0 });

  navBadge.textContent = String(count);
  feedCount.textContent = `${count} unread`;

  // Prepend new activity row with a subtle entrance highlight.
  const entry = INCOMING[incomingIdx % INCOMING.length];
  incomingIdx += 1;
  feedList.querySelectorAll('.fresh').forEach((el) => el.classList.remove('fresh'));

  const row = document.createElement('div');
  row.className = 'feed-item fresh';
  row.innerHTML = `<div><strong>${entry.title}</strong><span>${entry.sub}</span></div><time>${entry.time}</time>`;
  feedList.prepend(row);
  while (feedList.children.length > 4) feedList.lastElementChild.remove();

  gsap.fromTo(row, { opacity: 0, y: -14, scale: 0.97 }, { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: 'power3.out' });

  if (activePop) activePop.kill();
  activePop = gsap.timeline();

  // Elastic scale pop on both the featured badge and the navbar badge.
  activePop
    .fromTo(
      heroBadge,
      { scale: POP_SCALE, y: -8 },
      { scale: 1, y: 0, duration: POP_DURATION, ease: 'elastic.out(1.05, 0.42)' },
      0
    )
    .fromTo(
      navBadge,
      { scale: 1.55 },
      { scale: 1, duration: POP_DURATION * 0.85, ease: 'elastic.out(1.1, 0.45)' },
      0
    )
    // Vertical digit roll inside its clip window (two rows -> -50%).
    .to(digitTrack, { yPercent: -50, duration: ROLL_DURATION, ease: 'power3.out' }, 0)
    // Dual expanding halo rings.
    .fromTo(
      ringA,
      { scale: 1, opacity: 0.9 },
      { scale: RING_SCALE, opacity: 0, duration: 0.78, ease: 'power2.out' },
      0
    )
    .fromTo(
      ringB,
      { scale: 1, opacity: 0.65 },
      { scale: RING_SCALE * 1.25, opacity: 0, duration: 0.9, ease: 'power2.out' },
      0.12
    )
    // Damped bell swing.
    .to(bell, { rotation: -BELL_SWING, duration: 0.1, ease: 'power2.out' }, 0)
    .to(bell, { rotation: BELL_SWING * 0.78, duration: 0.14, ease: 'power2.inOut' }, 0.1)
    .to(bell, { rotation: -BELL_SWING * 0.42, duration: 0.14, ease: 'power2.inOut' }, 0.24)
    .to(bell, { rotation: 0, duration: 0.32, ease: 'elastic.out(1, 0.5)' }, 0.38);
}

renderSeed();

triggerBtn.addEventListener('click', () => {
  gsap.fromTo(triggerBtn, { scale: 0.96 }, { scale: 1, duration: 0.3, ease: 'back.out(2.2)' });
  pushNotification();
  if (firstTrigger) {
    firstTrigger = false;
    setTimeout(pushNotification, BURST_GAP_MS);
    setTimeout(pushNotification, BURST_GAP_MS * 2);
  }
});
