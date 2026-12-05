/**
 * Badge dot to count morph. While the unread count sits under ten the badge is a plain dot;
 * once a burst pushes it past nine the dot stretches into a wide "9+" pill on an elastic
 * width ease, and marking older alerts read shrinks it back to the dot form. The feed, the
 * subtitle and the footer counter all ride along with the same burst.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DOT_W = 22; // px, the plain dot state
const PILL_W = 44; // px, the 9+ pill state
const BURST = 5; // alerts fetched per pull
const STRETCH_TIME = 1.9; // seconds for the elastic stretch into a pill
const STRETCH_EASE = 'elastic.out(1.05, 0.5)';
const SHRINK_TIME = 0.85; // seconds for the shrink back to a dot
const SHRINK_EASE = 'back.out(1.9)';
const KEEP = 4; // alerts left unread after "Mark older read"
const MAX_ROWS = 9; // rows kept in the feed
// ---------------------------------------------------------------------------------------------

const badge = document.querySelector('[data-badge]');
const numEl = document.querySelector('[data-num]');
const chip = document.querySelector('[data-chip]');
const feed = document.querySelector('[data-feed]');
const subEl = document.querySelector('[data-sub]');
const unreadEl = document.querySelector('[data-unread]');
const pullBtn = document.querySelector('[data-pull]');
const clearBtn = document.querySelector('[data-clear]');

let count = 6;
let pill = false;
let turn = 0;

const POOL = [
  { sev: '#e5484d', title: 'Checkout p95 above 800ms for 5 minutes', sub: 'Threshold breach · page 1 on-call', svc: 'storefront' },
  { sev: '#e8a04c', title: 'Error rate 2.1% on /api/quote', sub: 'Budget burn at 64% this hour', svc: 'api' },
  { sev: '#e8a04c', title: 'Search latency creeping up', sub: 'p90 at 340ms, budget 300ms', svc: 'search' },
  { sev: '#3f8f6f', title: 'Deploy 219-b1 canary healthy at 25%', sub: 'Auto-promotes in 30 minutes', svc: 'deploy' },
  { sev: '#e5484d', title: 'Payment webhook failures spiking', sub: '312 retries in the last window', svc: 'billing' },
  { sev: '#4c7de8', title: 'Nightly sync finished · 0 conflicts', sub: '2.1 GB transferred', svc: 'storage' },
  { sev: '#4c7de8', title: 'EU-West failover drill completed', sub: 'RTO 42s · within budget', svc: 'infra' },
  { sev: '#e8a04c', title: 'Queue depth above 5k on exports', sub: 'Workers scaled to 12', svc: 'jobs' },
];

const setLabels = () => {
  subEl.textContent = `${count} unread across 3 services · the badge stays a dot under ten`;
  unreadEl.innerHTML = `<b>${count} unread</b> · 3 services`;
};

const addRow = () => {
  const item = POOL[turn++ % POOL.length];
  const li = document.createElement('li');
  li.className = 'row';
  li.innerHTML = `<span class="sev" style="background:${item.sev}"></span><div class="row-body"><b>${item.title}</b><span>${item.sub}</span></div><span class="svc">${item.svc}</span><time>now</time>`;
  feed.prepend(li);
  gsap.from(li, { autoAlpha: 0, y: -14, duration: 0.55, ease: 'power2.out' });
};

const trimFeed = () => {
  while (feed.children.length > MAX_ROWS) feed.children[feed.children.length - 1].remove();
};

const stretchToPill = () => {
  pill = true;
  const tl = gsap.timeline();
  tl.add(() => {
    numEl.textContent = '9+';
  }, 0.1);
  tl.fromTo(badge, { scale: 1.3 }, { scale: 1, duration: 1.05, ease: 'elastic.out(1.2, 0.5)' }, 0.05);
  tl.to(badge, { width: PILL_W, duration: STRETCH_TIME, ease: STRETCH_EASE }, 0);
  tl.fromTo(numEl, { autoAlpha: 0, x: -5 }, { autoAlpha: 1, x: 0, duration: 0.45, ease: 'power2.out' }, 0.22);
};

const shrinkToDot = () => {
  pill = false;
  const tl = gsap.timeline();
  tl.to(numEl, { autoAlpha: 0, x: -5, duration: 0.25, ease: 'power1.in' }, 0);
  tl.to(badge, { width: DOT_W, duration: SHRINK_TIME, ease: SHRINK_EASE }, 0.05);
  tl.fromTo(badge, { scale: 1.18 }, { scale: 1, duration: 0.7, ease: 'elastic.out(1.2, 0.5)' }, 0.1);
};

pullBtn.addEventListener('click', () => {
  count += BURST;
  setLabels();
  for (let i = 0; i < BURST; i++) addRow();
  trimFeed();
  if (!pill) {
    stretchToPill();
  } else {
    gsap.fromTo(badge, { scale: 1.22 }, { scale: 1, duration: 0.8, ease: 'elastic.out(1.2, 0.5)', overwrite: true });
  }
  gsap.fromTo(chip, { rotation: -8 }, { rotation: 0, duration: 0.9, ease: 'elastic.out(1.1, 0.34)', overwrite: true });
});

clearBtn.addEventListener('click', () => {
  if (count <= KEEP) return;
  count = KEEP;
  setLabels();
  [...feed.children].slice(KEEP).forEach((li, i) => {
    li.style.height = `${li.offsetHeight}px`;
    gsap.to(li, { autoAlpha: 0, height: 0, paddingTop: 0, paddingBottom: 0, borderWidth: 0, duration: 0.4, delay: 0.03 * i, ease: 'power1.in', onComplete: () => li.remove() });
  });
  if (pill) shrinkToDot();
});
