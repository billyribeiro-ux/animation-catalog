/**
 * Table heatmap color shift.
 *
 * Each cell's numeric latency and background color interpolate smoothly across a five-stop
 * thermal ramp (ice blue -> sky -> emerald -> amber -> crimson) as traffic sweeps between
 * global regional peak windows, automatically flipping text contrast for readability.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STEP_DURATION = 0.85; // seconds to morph between consecutive traffic windows
const HOLD_DURATION = 0.15; // seconds each traffic window holds before shifting on
const SHIFT_EASE = 'sine.inOut'; // easing curve for color and value interpolation
const MIN_MS = 12; // latency floor mapped to the coolest stop
const MAX_MS = 240; // latency ceiling mapped to the hottest stop
const PALETTE_STOPS = [
  [219, 234, 254], // cool ice blue
  [56, 189, 248],  // sky cyan
  [16, 185, 129],  // emerald
  [245, 158, 11],  // warm amber
  [225, 29, 72],   // hot crimson
];
// ---------------------------------------------------------------------------------------------

const SERVICES = ['Auth', 'Edge', 'Query', 'Search', 'Ingest', 'Cache', 'Inference', 'Billing'];
const REGIONS = [
  { name: 'US East', code: 'iad-01' },
  { name: 'US West', code: 'sjc-02' },
  { name: 'EU Central', code: 'fra-01' },
  { name: 'EU West', code: 'dub-03' },
  { name: 'AP Tokyo', code: 'nrt-01' },
  { name: 'AP Sydney', code: 'syd-02' },
];

// Four sharply contrasting global traffic patterns (6 regions x 8 services, ms).
const SCENARIOS = [
  {
    utc: '04:00 UTC',
    label: 'APAC Morning Peak',
    short: 'APAC Peak',
    grid: [
      [22, 18, 30, 26, 20, 14, 38, 24],
      [28, 24, 34, 42, 30, 19, 46, 28],
      [36, 40, 48, 52, 44, 28, 62, 38],
      [42, 46, 58, 64, 52, 34, 74, 44],
      [176, 194, 224, 212, 188, 142, 236, 168],
      [152, 168, 196, 184, 162, 128, 214, 148],
    ],
  },
  {
    utc: '12:00 UTC',
    label: 'Europe Midday Surge',
    short: 'Europe Surge',
    grid: [
      [68, 74, 88, 92, 76, 44, 110, 64],
      [34, 38, 46, 52, 40, 22, 58, 32],
      [188, 206, 232, 218, 198, 156, 238, 178],
      [164, 182, 208, 196, 174, 134, 222, 158],
      [52, 48, 62, 58, 46, 30, 72, 42],
      [28, 24, 36, 32, 26, 18, 42, 24],
    ],
  },
  {
    utc: '18:00 UTC',
    label: 'Americas Prime Load',
    short: 'Americas Peak',
    grid: [
      [194, 212, 236, 224, 202, 162, 240, 186],
      [172, 188, 214, 204, 182, 144, 226, 164],
      [74, 82, 96, 102, 86, 54, 118, 72],
      [62, 68, 84, 88, 74, 46, 104, 62],
      [26, 22, 34, 30, 24, 16, 40, 22],
      [20, 18, 28, 26, 22, 14, 34, 18],
    ],
  },
  {
    utc: '23:00 UTC',
    label: 'Global Batch Window',
    short: 'Global Batch',
    grid: [
      [92, 84, 158, 118, 210, 78, 184, 196],
      [88, 76, 148, 112, 198, 72, 176, 182],
      [78, 68, 138, 104, 186, 66, 164, 172],
      [84, 74, 144, 108, 192, 68, 168, 178],
      [96, 88, 162, 124, 214, 82, 190, 202],
      [90, 80, 152, 116, 204, 76, 180, 188],
    ],
  },
];

function sampleThermal(value) {
  const norm = Math.max(0, Math.min(1, (value - MIN_MS) / (MAX_MS - MIN_MS)));
  const scaled = norm * (PALETTE_STOPS.length - 1);
  const lo = Math.floor(scaled);
  const hi = Math.min(PALETTE_STOPS.length - 1, lo + 1);
  const t = scaled - lo;
  const r = Math.round(PALETTE_STOPS[lo][0] + (PALETTE_STOPS[hi][0] - PALETTE_STOPS[lo][0]) * t);
  const g = Math.round(PALETTE_STOPS[lo][1] + (PALETTE_STOPS[hi][1] - PALETTE_STOPS[lo][1]) * t);
  const b = Math.round(PALETTE_STOPS[lo][2] + (PALETTE_STOPS[hi][2] - PALETTE_STOPS[lo][2]) * t);
  const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return {
    bg: `rgb(${r}, ${g}, ${b})`,
    fg: luma < 0.62 ? '#f8fafc' : '#0f172a',
  };
}

const matrixEl = document.querySelector('[data-matrix]');
const tabsEl = document.querySelector('[data-tabs]');
const utcEl = document.querySelector('[data-utc]');
const titleEl = document.querySelector('[data-window-title]');
const meanEl = document.querySelector('[data-mean]');
const peakEl = document.querySelector('[data-peak]');

// Header row.
const corner = document.createElement('div');
corner.className = 'col-head first';
corner.textContent = 'Region';
matrixEl.appendChild(corner);

SERVICES.forEach((srv) => {
  const th = document.createElement('div');
  th.className = 'col-head';
  th.textContent = srv;
  matrixEl.appendChild(th);
});

const cellModels = [];

REGIONS.forEach((reg, rIdx) => {
  const label = document.createElement('div');
  label.className = 'region-cell';
  label.innerHTML = `<strong>${reg.name}</strong><span>${reg.code}</span>`;
  matrixEl.appendChild(label);

  SERVICES.forEach((_, cIdx) => {
    const cell = document.createElement('div');
    cell.className = 'heat-cell';
    const valSpan = document.createElement('span');
    valSpan.className = 'heat-val';
    const unitSpan = document.createElement('span');
    unitSpan.className = 'heat-unit';
    unitSpan.textContent = 'ms';
    cell.append(valSpan, unitSpan);
    matrixEl.appendChild(cell);

    cellModels.push({
      r: rIdx,
      c: cIdx,
      el: cell,
      valSpan,
      value: SCENARIOS[0].grid[rIdx][cIdx],
    });
  });
});

const tabBtns = SCENARIOS.map((sc, idx) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `window-tab${idx === 0 ? ' is-active' : ''}`;
  btn.textContent = sc.short;
  btn.addEventListener('click', () => {
    stopAuto();
    morphTo(idx);
  });
  tabsEl.appendChild(btn);
  return btn;
});

function paintMatrix() {
  let sum = 0;
  let peak = 0;
  for (let i = 0; i < cellModels.length; i++) {
    const m = cellModels[i];
    const v = Math.round(m.value);
    sum += v;
    if (v > peak) peak = v;
    const { bg, fg } = sampleThermal(m.value);
    m.el.style.backgroundColor = bg;
    m.el.style.color = fg;
    m.valSpan.textContent = String(v);
  }
  meanEl.textContent = `${Math.round(sum / cellModels.length)} ms`;
  peakEl.textContent = `${peak} ms`;
}

let currentIdx = 0;
let autoCall = null;

function setActiveHeader(idx) {
  const sc = SCENARIOS[idx];
  utcEl.textContent = sc.utc;
  titleEl.textContent = sc.label;
  tabBtns.forEach((btn, i) => btn.classList.toggle('is-active', i === idx));
}

function morphTo(targetIdx, onDone) {
  currentIdx = targetIdx;
  setActiveHeader(targetIdx);
  const fromValues = cellModels.map((m) => m.value);
  const targetGrid = SCENARIOS[targetIdx].grid;
  const driver = { t: 0 };

  gsap.killTweensOf(driver);
  gsap.to(driver, {
    t: 1,
    duration: STEP_DURATION,
    ease: SHIFT_EASE,
    onUpdate() {
      const k = driver.t;
      for (let i = 0; i < cellModels.length; i++) {
        const m = cellModels[i];
        const target = targetGrid[m.r][m.c];
        m.value = fromValues[i] + (target - fromValues[i]) * k;
      }
      paintMatrix();
    },
    onComplete() {
      if (onDone) onDone();
    },
  });
}

function stopAuto() {
  if (autoCall) {
    autoCall.kill();
    autoCall = null;
  }
}

function scheduleNext() {
  autoCall = gsap.delayedCall(HOLD_DURATION, () => {
    morphTo((currentIdx + 1) % SCENARIOS.length, scheduleNext);
  });
}

// Paint initial scenario synchronously, then begin sweeping across regional peaks.
setActiveHeader(0);
paintMatrix();
autoCall = gsap.delayedCall(0.18, () => {
  morphTo(1, scheduleNext);
});
