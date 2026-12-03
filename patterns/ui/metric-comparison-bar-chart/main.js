/**
 * Horizontal grouped bar chart that animates paired quarterly metrics and rolls
 * tabular totals and percentage delta tags smoothly between quarters.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.45; // seconds for grouped bars and rolling numbers to reach new quarter
const ROW_STAGGER = 0.065; // stagger across metric rows
const MAX_VALUE = 920; // $k scale ceiling for 100% bar width
const EASE = 'power3.inOut';
const QUARTERS = {
  Q1: [
    { name: 'Enterprise SaaS', sub: 'Annual seats', now: 510, prev: 470 },
    { name: 'Self-Serve Cloud', sub: 'Monthly plans', now: 340, prev: 310 },
    { name: 'API Metering', sub: 'Usage tiers', now: 265, prev: 290 },
    { name: 'Marketplace', sub: 'Add-on modules', now: 195, prev: 170 },
    { name: 'Partner Channel', sub: 'Agency resellers', now: 230, prev: 215 },
  ],
  Q2: [
    { name: 'Enterprise SaaS', sub: 'Annual seats', now: 580, prev: 510 },
    { name: 'Self-Serve Cloud', sub: 'Monthly plans', now: 410, prev: 340 },
    { name: 'API Metering', sub: 'Usage tiers', now: 245, prev: 265 },
    { name: 'Marketplace', sub: 'Add-on modules', now: 260, prev: 195 },
    { name: 'Partner Channel', sub: 'Agency resellers', now: 215, prev: 230 },
  ],
  Q3: [
    { name: 'Enterprise SaaS', sub: 'Annual seats', now: 710, prev: 580 },
    { name: 'Self-Serve Cloud', sub: 'Monthly plans', now: 525, prev: 410 },
    { name: 'API Metering', sub: 'Usage tiers', now: 390, prev: 245 },
    { name: 'Marketplace', sub: 'Add-on modules', now: 315, prev: 260 },
    { name: 'Partner Channel', sub: 'Agency resellers', now: 280, prev: 215 },
  ],
  Q4: [
    { name: 'Enterprise SaaS', sub: 'Annual seats', now: 885, prev: 710 },
    { name: 'Self-Serve Cloud', sub: 'Monthly plans', now: 675, prev: 525 },
    { name: 'API Metering', sub: 'Usage tiers', now: 365, prev: 390 },
    { name: 'Marketplace', sub: 'Add-on modules', now: 480, prev: 315 },
    { name: 'Partner Channel', sub: 'Agency resellers', now: 420, prev: 280 },
  ],
};
// ---------------------------------------------------------------------------------------------

const rowsHost = document.querySelector('[data-rows]');
const totalEl = document.querySelector('[data-total]');
const quarterNote = document.querySelector('[data-quarter-note]');
const segPill = document.querySelector('[data-seg-pill]');
const quarterBtns = [...document.querySelectorAll('[data-quarter]')];

const rowModels = QUARTERS.Q2.map((item) => {
  const row = document.createElement('div');
  row.className = 'metric-row';
  row.innerHTML = `
    <div class="metric-name">${item.name}<small>${item.sub}</small></div>
    <div class="bar-stack">
      <div class="bar-track"><div class="bar-fill is-current" data-now></div></div>
      <div class="bar-track is-prior"><div class="bar-fill is-prior" data-prev></div></div>
    </div>
    <div class="metric-values">
      <span class="metric-amount" data-amt></span>
      <span class="delta-tag" data-delta></span>
    </div>
  `;
  rowsHost.appendChild(row);
  return {
    nowBar: row.querySelector('[data-now]'),
    prevBar: row.querySelector('[data-prev]'),
    amtEl: row.querySelector('[data-amt]'),
    deltaEl: row.querySelector('[data-delta]'),
    state: { now: item.now, prev: item.prev, delta: ((item.now - item.prev) / item.prev) * 100 },
  };
});

const totalState = { sum: QUARTERS.Q2.reduce((acc, m) => acc + m.now, 0) };
let activeQuarter = 'Q2';
let activeTl = null;

function paintRow(model) {
  const { now, prev, delta } = model.state;
  gsap.set(model.nowBar, { scaleX: Math.min(1, now / MAX_VALUE) });
  gsap.set(model.prevBar, { scaleX: Math.min(1, prev / MAX_VALUE) });
  model.amtEl.textContent = `$${Math.round(now)}k`;
  const sign = delta >= 0 ? '+' : '';
  model.deltaEl.textContent = `${sign}${delta.toFixed(1)}%`;
  model.deltaEl.classList.toggle('is-neg', delta < 0);
}

function paintTotal() {
  totalEl.textContent = `$${(totalState.sum / 1000).toFixed(2)}M`;
}

function selectQuarter(key, animate = true) {
  activeQuarter = key;
  const data = QUARTERS[key];
  const btnIndex = quarterBtns.findIndex((b) => b.dataset.quarter === key);
  quarterBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.quarter === key));
  quarterNote.textContent = `${key} Total Bookings`;

  const nextSum = data.reduce((acc, m) => acc + m.now, 0);

  if (!animate) {
    gsap.set(segPill, { x: btnIndex * 58 });
    totalState.sum = nextSum;
    paintTotal();
    rowModels.forEach((model, i) => {
      const m = data[i];
      model.state.now = m.now;
      model.state.prev = m.prev;
      model.state.delta = ((m.now - m.prev) / m.prev) * 100;
      paintRow(model);
    });
    return;
  }

  if (activeTl) activeTl.kill();
  activeTl = gsap.timeline();

  activeTl.to(segPill, { x: btnIndex * 58, duration: 0.55, ease: 'power3.inOut' }, 0);
  activeTl.to(
    totalState,
    { sum: nextSum, duration: DURATION, ease: EASE, onUpdate: paintTotal },
    0
  );

  rowModels.forEach((model, i) => {
    const m = data[i];
    const targetDelta = ((m.now - m.prev) / m.prev) * 100;
    activeTl.to(
      model.state,
      {
        now: m.now,
        prev: m.prev,
        delta: targetDelta,
        duration: DURATION,
        ease: EASE,
        onUpdate: () => paintRow(model),
      },
      i * ROW_STAGGER
    );
  });
}

quarterBtns.forEach((btn) => {
  btn.addEventListener('click', () => selectQuarter(btn.dataset.quarter, true));
});

selectQuarter('Q2', false);
