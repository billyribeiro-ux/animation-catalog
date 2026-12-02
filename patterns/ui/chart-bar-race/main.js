/**
 * Bar race between categories over time. Values interpolate continuously between yearly
 * snapshots while each bar's vertical rank smoothly glides past rivals as overtaking occurs.
 * Driven from wall-clock time so rankings advance reliably at any frame rate.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RACE_DURATION = 3.2; // seconds to race from first year to final year
const HOLD_DURATION = 1.4; // seconds to hold on the final leaderboard before looping
const WARMUP_SEC = 0.05; // initial clock offset on load
const ROW_STEP = 62; // vertical pitch in px between ranked bars
const SERIES = [
  { name: 'Solar PV', color: 'linear-gradient(90deg, #d97706, #fbbf24)', values: [305, 515, 760, 1185, 1840, 2520] },
  { name: 'Hydro', color: 'linear-gradient(90deg, #0284c7, #38bdf8)', values: [1110, 1170, 1215, 1255, 1295, 1340] },
  { name: 'Onshore Wind', color: 'linear-gradient(90deg, #059669, #34d399)', values: [470, 620, 895, 1290, 1520, 1790] },
  { name: 'Battery Grid', color: 'linear-gradient(90deg, #7c3aed, #a78bfa)', values: [42, 115, 290, 640, 1080, 1560] },
  { name: 'Offshore Wind', color: 'linear-gradient(90deg, #db2777, #f472b6)', values: [78, 165, 310, 495, 710, 960] },
  { name: 'Geothermal', color: 'linear-gradient(90deg, #475569, #94a3b8)', values: [130, 160, 210, 275, 355, 440] },
];
const YEARS = [2016, 2018, 2020, 2022, 2024, 2026];
// ---------------------------------------------------------------------------------------------

const raceEl = document.querySelector('[data-race]');
const ticksEl = document.querySelector('[data-ticks]');
const yearEl = document.querySelector('[data-year]');
const leaderEl = document.querySelector('[data-leader]');
const totalEl = document.querySelector('[data-total]');
const tlFill = document.querySelector('[data-tl-fill]');
const toggleBtn = document.querySelector('[data-toggle]');

const easeRank = gsap.parseEase('power2.inOut');
const CYCLE = RACE_DURATION + HOLD_DURATION;

// Create one persistent DOM row per category.
const rows = SERIES.map((item) => {
  const el = document.createElement('div');
  el.className = 'bar-row';
  el.innerHTML = `
    <div class="cat-meta">
      <span class="rank-badge"></span>
      <span class="cat-name">${item.name}</span>
    </div>
    <div class="bar-track">
      <div class="bar-fill" style="background:${item.color}"></div>
      <span class="bar-val"></span>
    </div>
  `;
  raceEl.appendChild(el);
  return {
    el,
    rankEl: el.querySelector('.rank-badge'),
    fillEl: el.querySelector('.bar-fill'),
    valEl: el.querySelector('.bar-val'),
  };
});

// Precompute rank indices at each snapshot so vertical overtaking blends cleanly.
const rankByStep = YEARS.map((_, step) => {
  const order = SERIES.map((s, idx) => ({ idx, v: s.values[step] })).sort((a, b) => b.v - a.v);
  const ranks = new Array(SERIES.length);
  order.forEach((entry, rank) => {
    ranks[entry.idx] = rank;
  });
  return ranks;
});

let paused = false;
let clockOffset = WARMUP_SEC;
let anchor = performance.now();

function render(elapsedSec) {
  const loopT = elapsedSec % CYCLE;
  const progress = Math.min(1, loopT / RACE_DURATION);
  const scaled = progress * (YEARS.length - 1);
  const seg = Math.min(YEARS.length - 2, Math.floor(scaled));
  const local = scaled - seg;
  const smoothLocal = easeRank(local);

  const values = SERIES.map((s) => gsap.utils.interpolate(s.values[seg], s.values[seg + 1], local));
  const maxVal = Math.max(...values);
  const scaleMax = Math.ceil(maxVal / 200) * 200;
  const total = values.reduce((sum, v) => sum + v, 0);

  // Instantaneous order for rank label and leader badge.
  const ranked = values.map((v, idx) => ({ idx, v })).sort((a, b) => b.v - a.v);
  const instantRank = new Array(SERIES.length);
  ranked.forEach((item, r) => {
    instantRank[item.idx] = r;
  });

  SERIES.forEach((_, idx) => {
    const r0 = rankByStep[seg][idx];
    const r1 = rankByStep[seg + 1][idx];
    const yRank = gsap.utils.interpolate(r0, r1, smoothLocal);
    const widthPct = (values[idx] / scaleMax) * 84;

    const row = rows[idx];
    row.el.style.transform = `translateY(${(yRank * ROW_STEP).toFixed(2)}px)`;
    row.fillEl.style.width = `${widthPct.toFixed(2)}%`;
    row.valEl.textContent = `${Math.round(values[idx]).toLocaleString()} GW`;
    row.rankEl.textContent = `#${instantRank[idx] + 1}`;
  });

  // Update axis ticks, year watermark and progress rail.
  ticksEl.innerHTML = [0, 0.25, 0.5, 0.75, 1]
    .map((f) => `<span>${Math.round(scaleMax * f).toLocaleString()}</span>`)
    .join('');

  const curYear = YEARS[seg] + (YEARS[seg + 1] - YEARS[seg]) * local;
  yearEl.textContent = String(Math.floor(curYear));
  leaderEl.textContent = `Leader · ${SERIES[ranked[0].idx].name}`;
  totalEl.textContent = `${Math.round(total).toLocaleString()} GW`;
  tlFill.style.transform = `scaleX(${progress.toFixed(4)})`;
}

function frame() {
  if (!paused) {
    render(clockOffset + (performance.now() - anchor) / 1000);
  }
  requestAnimationFrame(frame);
}

toggleBtn.addEventListener('click', () => {
  if (!paused) {
    clockOffset += (performance.now() - anchor) / 1000;
    paused = true;
    toggleBtn.textContent = 'Resume';
  } else {
    anchor = performance.now();
    paused = false;
    toggleBtn.textContent = 'Pause';
  }
});

render(WARMUP_SEC);
requestAnimationFrame(frame);
