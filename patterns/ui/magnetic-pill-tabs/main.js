/**
 * Magnetic pill tabs: a spring-eased active pill glides behind the selected tab label with
 * elastic horizontal stretch during flight, subtle pointer attraction on hover, and staggered
 * workspace panel updates.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PILL_DURATION = 1.25; // seconds for the active pill to glide and settle
const PILL_EASE = 'elastic.out(1, 0.72)'; // spring curve for the active pill
const MAGNETIC_PULL = 6; // max px pull toward the pointer when hovering a tab
const PANEL_STAGGER = 0.08; // seconds between metric cards revealing
// ---------------------------------------------------------------------------------------------

const VIEWS = {
  overview: {
    title: 'System Overview',
    sub: 'Real-time traffic distribution and edge health across production clusters.',
    badge: 'LIVE · 24H',
    metrics: [
      ['Requests / sec', '48.2k', '+14.2% vs last week'],
      ['P95 Latency', '31 ms', '-6.4 ms improved'],
      ['Error Budget', '99.98%', 'Zero incidents'],
    ],
    bars: [0.42, 0.56, 0.48, 0.71, 0.64, 0.85, 0.78, 0.92, 0.81, 0.74, 0.88, 0.95],
  },
  performance: {
    title: 'Runtime Performance',
    sub: 'Cold-start timings, V8 heap pressure and cache hit ratios by edge POP.',
    badge: 'P99 · 42MS',
    metrics: [
      ['Cache Hit Ratio', '96.4%', '+2.1% after Brotli'],
      ['Median Cold Start', '14 ms', '-9 ms vs v4.1'],
      ['CPU Utilization', '38.7%', 'Headroom healthy'],
    ],
    bars: [0.68, 0.72, 0.61, 0.54, 0.65, 0.58, 0.49, 0.62, 0.74, 0.69, 0.57, 0.51],
  },
  releases: {
    title: 'Release Channels',
    sub: 'Canary rollouts, artifact signatures and automated smoke checks across branches.',
    badge: 'v4.8.2 · CANARY',
    metrics: [
      ['Active Rollout', '84%', 'Canary healthy · 18m'],
      ['Build Duration', '41.6 s', '-18% cached layers'],
      ['Checks Passed', '142 / 142', 'All suites green'],
    ],
    bars: [0.35, 0.48, 0.62, 0.55, 0.79, 0.88, 0.94, 0.82, 0.91, 0.96, 0.89, 1.0],
  },
  deployments: {
    title: 'Global Deployments',
    sub: 'Immutable container promotions synced across North America, EU and APAC.',
    badge: '14 REGIONS',
    metrics: [
      ['Deploys Today', '27', '100% zero-downtime'],
      ['Sync Propagation', '3.8 s', 'Fastest quartile'],
      ['Rollback Readiness', 'Instant', '3 snapshots pinned'],
    ],
    bars: [0.5, 0.82, 0.44, 0.76, 0.9, 0.61, 0.72, 0.85, 0.58, 0.93, 0.67, 0.79],
  },
  billing: {
    title: 'Usage & Billing',
    sub: 'Metered compute units, bandwidth egress and committed enterprise credits.',
    badge: 'CYCLE · DAY 18',
    metrics: [
      ['Current Spend', '$4,280', '8% under forecast'],
      ['Edge Bandwidth', '18.4 TB', 'Included in tier'],
      ['Compute Credits', '$1,920', 'Valid through Q4'],
    ],
    bars: [0.28, 0.34, 0.39, 0.45, 0.52, 0.58, 0.63, 0.69, 0.73, 0.77, 0.81, 0.84],
  },
};

const tablist = document.querySelector('[data-tablist]');
const pill = document.querySelector('[data-pill]');
const tabs = [...document.querySelectorAll('[data-tab]')];
const titleEl = document.querySelector('[data-ws-title]');
const subEl = document.querySelector('[data-ws-sub]');
const badgeEl = document.querySelector('[data-ws-badge]');
const metricCards = [...document.querySelectorAll('.metric')];
const bars = [...document.querySelectorAll('.bar')];

let activeTab = tabs[0];
let transitionTl = null;

function measureTab(tab) {
  const wrapRect = tablist.getBoundingClientRect();
  const rect = tab.getBoundingClientRect();
  return { x: rect.left - wrapRect.left - 6, width: rect.width };
}

function placePillImmediate(tab) {
  const { x, width } = measureTab(tab);
  gsap.set(pill, { x, width, scaleX: 1, scaleY: 1 });
}

function applyBarsImmediate(values) {
  bars.forEach((bar, i) => gsap.set(bar, { scaleY: values[i] }));
}

function selectTab(tab) {
  if (tab === activeTab) return;
  const from = measureTab(activeTab);
  const to = measureTab(tab);
  const distance = Math.abs(to.x - from.x);
  const stretch = Math.min(1.22, 1 + distance / 1100);

  activeTab.setAttribute('aria-selected', 'false');
  tab.setAttribute('aria-selected', 'true');
  activeTab = tab;

  const view = VIEWS[tab.dataset.tab];
  if (transitionTl) transitionTl.kill();

  transitionTl = gsap.timeline();

  // Elastic pill flight with subtle stretch-and-settle squash.
  transitionTl
    .to(
      pill,
      { x: to.x, width: to.width, duration: PILL_DURATION, ease: PILL_EASE, overwrite: 'auto' },
      0
    )
    .to(pill, { scaleX: stretch, scaleY: 0.92, duration: 0.24, ease: 'power2.out' }, 0)
    .to(pill, { scaleX: 1, scaleY: 1, duration: 0.72, ease: 'elastic.out(1, 0.55)' }, 0.22);

  // Staggered workspace content crossfade and metric bar morph.
  transitionTl
    .to([titleEl, subEl, badgeEl], { opacity: 0.2, y: -6, duration: 0.25, ease: 'power2.in' }, 0.06)
    .add(() => {
      titleEl.textContent = view.title;
      subEl.textContent = view.sub;
      badgeEl.textContent = view.badge;
      metricCards.forEach((card, i) => {
        const [label, val, delta] = view.metrics[i];
        card.querySelector('[data-m-label]').textContent = label;
        card.querySelector('[data-m-val]').textContent = val;
        card.querySelector('[data-m-delta]').textContent = delta;
      });
    }, 0.34)
    .to(
      [titleEl, subEl, badgeEl],
      { opacity: 1, y: 0, duration: 0.55, stagger: 0.05, ease: 'power3.out' },
      0.36
    )
    .fromTo(
      metricCards,
      { y: 14, opacity: 0.35 },
      { y: 0, opacity: 1, duration: 0.72, stagger: PANEL_STAGGER, ease: 'power3.out' },
      0.38
    )
    .to(
      bars,
      {
        scaleY: (i) => view.bars[i],
        duration: 0.95,
        stagger: { each: 0.035, from: 'start' },
        ease: 'elastic.out(1, 0.75)',
      },
      0.42
    );
}

tabs.forEach((tab) => {
  tab.addEventListener('click', () => selectTab(tab));

  tab.addEventListener('pointermove', (event) => {
    const rect = tab.getBoundingClientRect();
    const relX = (event.clientX - rect.left) / rect.width - 0.5;
    const relY = (event.clientY - rect.top) / rect.height - 0.5;
    gsap.to(tab, {
      x: relX * MAGNETIC_PULL * 2,
      y: relY * MAGNETIC_PULL,
      duration: 0.3,
      ease: 'power2.out',
      overwrite: 'auto',
    });
  });

  tab.addEventListener('pointerleave', () => {
    gsap.to(tab, { x: 0, y: 0, duration: 0.55, ease: 'elastic.out(1, 0.5)', overwrite: 'auto' });
  });
});

placePillImmediate(activeTab);
applyBarsImmediate(VIEWS.overview.bars);

window.addEventListener('resize', () => {
  placePillImmediate(activeTab);
});
