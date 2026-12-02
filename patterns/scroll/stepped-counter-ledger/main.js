/**
 * Stepped Counter Ledger: a pinned financial telemetry panel steps smoothly through four
 * quarterly milestones on scroll, rolling vertical digit-strip odometers and expanding
 * baseline-vs-current metric delta bars with subtle dwell plateaus on each quarter.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.55; // seconds the ledger lags behind scroll
const DWELL_STRENGTH = 0.55; // 0 = linear scrub, 1 = full smoothstep plateau per quarter
const MILESTONES = [
  {
    code: 'Q1 FY26 · AUDITED',
    label: 'QUARTER 01 · BASELINE',
    arr: 14.2,
    title: 'Core Infrastructure Launch',
    copy: 'Initial regional edge deployment across twelve enterprise accounts established baseline recurring throughput.',
    metrics: [
      { name: 'Enterprise ARR', val: 14.2, unit: 'M', prefix: '$', pct: 32, delta: '+08.4%' },
      { name: 'Net Dollar Retention', val: 112, unit: '%', prefix: '', pct: 46, delta: '+02.1%' },
      { name: 'Gross Margin', val: 71.4, unit: '%', prefix: '', pct: 58, delta: '+01.8%' },
      { name: 'Compute Utilization', val: 64.0, unit: '%', prefix: '', pct: 42, delta: '+04.5%' },
      { name: 'Active Clusters', val: 420, unit: '', prefix: '', pct: 28, delta: '+062' },
    ],
  },
  {
    code: 'Q2 FY26 · AUDITED',
    label: 'QUARTER 02 · EXPANSION',
    arr: 21.6,
    title: 'Multi-Region Mesh Rollout',
    copy: 'Automated failover across Frankfurt and Tokyo unlocked regulated financial workloads and mid-market expansion.',
    metrics: [
      { name: 'Enterprise ARR', val: 21.6, unit: 'M', prefix: '$', pct: 52, delta: '+52.1%' },
      { name: 'Net Dollar Retention', val: 119, unit: '%', prefix: '', pct: 62, delta: '+07.0%' },
      { name: 'Gross Margin', val: 75.8, unit: '%', prefix: '', pct: 69, delta: '+04.4%' },
      { name: 'Compute Utilization', val: 73.5, unit: '%', prefix: '', pct: 60, delta: '+09.5%' },
      { name: 'Active Clusters', val: 740, unit: '', prefix: '', pct: 50, delta: '+320' },
    ],
  },
  {
    code: 'Q3 FY26 · AUDITED',
    label: 'QUARTER 03 · ACCELERATION',
    arr: 29.4,
    title: 'Zero-Copy Storage Tier',
    copy: 'Columnar caching cut query latency by 61%, driving rapid seat expansion inside top-tier engineering orgs.',
    metrics: [
      { name: 'Enterprise ARR', val: 29.4, unit: 'M', prefix: '$', pct: 74, delta: '+36.1%' },
      { name: 'Net Dollar Retention', val: 126, unit: '%', prefix: '', pct: 79, delta: '+07.0%' },
      { name: 'Gross Margin', val: 79.6, unit: '%', prefix: '', pct: 81, delta: '+03.8%' },
      { name: 'Compute Utilization', val: 82.8, unit: '%', prefix: '', pct: 78, delta: '+09.3%' },
      { name: 'Active Clusters', val: 1120, unit: '', prefix: '', pct: 74, delta: '+380' },
    ],
  },
  {
    code: 'Q4 FY26 · FINAL',
    label: 'QUARTER 04 · SCALE MILESTONE',
    arr: 38.8,
    title: 'Global Enterprise Maturity',
    copy: 'Annualized volume crossed $38.8M with record operating leverage and 1,540 production clusters online.',
    metrics: [
      { name: 'Enterprise ARR', val: 38.8, unit: 'M', prefix: '$', pct: 96, delta: '+32.0%' },
      { name: 'Net Dollar Retention', val: 134, unit: '%', prefix: '', pct: 94, delta: '+08.0%' },
      { name: 'Gross Margin', val: 83.2, unit: '%', prefix: '', pct: 92, delta: '+03.6%' },
      { name: 'Compute Utilization', val: 91.4, unit: '%', prefix: '', pct: 93, delta: '+08.6%' },
      { name: 'Active Clusters', val: 1540, unit: '', prefix: '', pct: 98, delta: '+420' },
    ],
  },
];
// ---------------------------------------------------------------------------------------------

const reels = [0, 1, 2].map((i) => document.querySelector(`[data-reel="${i}"]`));
const badgeEl = document.querySelector('[data-badge]');
const qLabelEl = document.querySelector('[data-q-label]');
const titleEl = document.querySelector('[data-title]');
const copyEl = document.querySelector('[data-copy]');
const qSteps = [...document.querySelectorAll('[data-quarters] .q-step')];
const metricsBox = document.querySelector('[data-metrics]');
const scrubFill = document.querySelector('[data-scrub-fill]');
const pctEl = document.querySelector('[data-pct]');

// Populate 0..9 digit strips inside each odometer reel
reels.forEach((reel) => {
  reel.innerHTML = Array.from({ length: 10 }, (_, d) => `<span>${d}</span>`).join('');
});

// Build the 5 metric rows once and cache their live elements
const rows = MILESTONES[0].metrics.map((m) => {
  const row = document.createElement('div');
  row.className = 'metric-row';
  row.innerHTML = `
    <span class="metric-name">${m.name}</span>
    <span class="metric-val" data-val></span>
    <span class="metric-delta" data-delta></span>
    <div class="metric-bar">
      <div class="metric-base" style="width:${m.pct}%"></div>
      <div class="metric-fill" data-bar style="width:${m.pct}%"></div>
    </div>
  `;
  metricsBox.appendChild(row);
  return {
    valEl: row.querySelector('[data-val]'),
    deltaEl: row.querySelector('[data-delta]'),
    barEl: row.querySelector('[data-bar]'),
  };
});

const lerp = (a, b, t) => a + (b - a) * t;

function dwellProgress(p) {
  const segs = MILESTONES.length - 1;
  const scaled = p * segs;
  const idx = Math.min(segs - 1, Math.floor(scaled));
  const local = scaled - idx;
  const smooth = local * local * (3 - 2 * local);
  return idx + lerp(local, smooth, DWELL_STRENGTH);
}

const state = { progress: 0 };

function render(p) {
  const pos = dwellProgress(p);
  const lo = Math.min(MILESTONES.length - 2, Math.floor(pos));
  const hi = lo + 1;
  const frac = pos - lo;
  const active = Math.round(pos);

  const arr = lerp(MILESTONES[lo].arr, MILESTONES[hi].arr, frac);
  const tenths = arr * 10;
  const d0 = Math.floor(tenths / 100);
  const d1 = Math.floor((tenths % 100) / 10);
  const d2 = tenths % 10;
  // Smooth carry on tens & ones reel only near boundary
  const c2 = d2;
  const c1 = d1 + Math.max(0, c2 - 9);
  const c0 = d0 + Math.max(0, c1 - 9);
  const digits = [c0, c1, c2];

  reels.forEach((reel, i) => {
    gsap.set(reel, { yPercent: -(digits[i] * 10) });
  });

  const m = MILESTONES[active];
  badgeEl.textContent = m.code;
  qLabelEl.textContent = m.label;
  titleEl.textContent = m.title;
  copyEl.textContent = m.copy;
  qSteps.forEach((el, i) => el.classList.toggle('is-active', i === active));

  rows.forEach((row, i) => {
    const a = MILESTONES[lo].metrics[i];
    const b = MILESTONES[hi].metrics[i];
    const val = lerp(a.val, b.val, frac);
    const barPct = lerp(a.pct, b.pct, frac);
    const formatted = a.unit === '' ? Math.round(val).toLocaleString('en-US') : val.toFixed(1);
    row.valEl.textContent = `${a.prefix}${formatted}${a.unit}`;
    row.deltaEl.textContent = m.metrics[i].delta;
    row.barEl.style.width = `${barPct.toFixed(1)}%`;
  });

  gsap.set(scrubFill, { scaleX: p });
  pctEl.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}% FY26`;
}

render(0);

const tl = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

tl.to(
  state,
  {
    progress: 1,
    ease: 'none',
    duration: 1,
    onUpdate() {
      render(state.progress);
    },
  },
  0,
);
