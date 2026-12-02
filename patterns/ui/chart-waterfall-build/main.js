/**
 * Step-by-step waterfall chart build.
 *
 * Each step extends a dashed connector line from the previous column's close level, then
 * grows positive bars upward or drops negative bars downward from the running baseline
 * while updating cumulative ARR metrics in sync.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STEP_INTERVAL = 0.27; // seconds between successive steps starting
const BRIDGE_DURATION = 0.14; // seconds to draw each horizontal connector bridge
const BAR_DURATION = 0.36; // seconds each bar takes to grow or drop
const REPEAT_DELAY = 4.4; // seconds to hold the finished waterfall before replaying
const START_TIME = 0.24; // initial offset so the opening bar is already standing on load
const STEPS = [
  { label: 'Opening', sub: 'Q3 Close', delta: 4.2, kind: 'total' },
  { label: 'New Logos', sub: '48 deals', delta: 1.85, kind: 'pos' },
  { label: 'Expansion', sub: 'Seats & tier', delta: 1.12, kind: 'pos' },
  { label: 'Reactivation', sub: 'Win-backs', delta: 0.34, kind: 'pos' },
  { label: 'Contraction', sub: 'Downgrades', delta: -0.48, kind: 'neg' },
  { label: 'Logo Churn', sub: '9 accounts', delta: -0.62, kind: 'neg' },
  { label: 'FX Impact', sub: 'EUR / GBP', delta: 0.19, kind: 'pos' },
  { label: 'Closing', sub: 'Q4 ARR', delta: 6.6, kind: 'total' },
];
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const COLORS = { total: '#1e293b', pos: '#0d9488', neg: '#e11d48' };
const PLOT = { left: 66, right: 1034, top: 34, bottom: 326 };
const MAX_VAL = 8.4;

const gridGroup = document.querySelector('[data-grid]');
const bridgeGroup = document.querySelector('[data-bridges]');
const barGroup = document.querySelector('[data-bars]');
const labelGroup = document.querySelector('[data-labels]');
const axesGroup = document.querySelector('[data-axes]');
const runningEl = document.querySelector('[data-running]');
const varianceEl = document.querySelector('[data-variance]');
const stepEl = document.querySelector('[data-step]');

const el = (tag, attrs = {}) => {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
};

const yVal = (v) => PLOT.bottom - (v / MAX_VAL) * (PLOT.bottom - PLOT.top);
const colW = (PLOT.right - PLOT.left) / STEPS.length;
const barW = Math.round(colW * 0.56);
const colX = (i) => PLOT.left + colW * (i + 0.5);

// Y-axis gridlines ($0M to $8M).
for (let v = 0; v <= 8; v += 2) {
  const y = yVal(v);
  gridGroup.appendChild(
    el('line', { class: v === 0 ? 'base-line' : 'grid-line', x1: PLOT.left, y1: y, x2: PLOT.right, y2: y })
  );
  const txt = el('text', { class: 'y-label', x: PLOT.left - 12, y: y + 4, 'text-anchor': 'end' });
  txt.textContent = `$${v}M`;
  axesGroup.appendChild(txt);
}

// Compute start and end values for every bar in the waterfall.
let cumulative = 0;
const geometry = STEPS.map((step, i) => {
  let startVal = 0;
  let endVal = step.delta;
  if (step.kind === 'total') {
    startVal = 0;
    endVal = i === 0 ? step.delta : cumulative;
    cumulative = endVal;
  } else {
    startVal = cumulative;
    endVal = cumulative + step.delta;
    cumulative = endVal;
  }
  const cx = colX(i);
  const x = cx - barW / 2;
  const yStart = yVal(startVal);
  const yEnd = yVal(endVal);
  const yTop = Math.min(yStart, yEnd);
  const h = Math.max(4, Math.abs(yEnd - yStart));
  return { ...step, i, cx, x, startVal, endVal, yStart, yEnd, yTop, h, color: COLORS[step.kind] };
});

// Create SVG elements for bridges, bars, value labels, and x-axis labels.
const barNodes = geometry.map((g, i) => {
  let bridge = null;
  if (i > 0) {
    const prev = geometry[i - 1];
    const bridgeY = yVal(prev.endVal);
    bridge = el('line', {
      class: 'connector',
      x1: prev.x + barW,
      y1: bridgeY,
      x2: prev.x + barW,
      y2: bridgeY,
      'stroke-dasharray': '4 3',
      opacity: 0,
    });
    bridgeGroup.appendChild(bridge);
  }

  const rect = el('rect', {
    x: g.x,
    y: g.yStart,
    width: barW,
    height: 0,
    rx: 5,
    fill: g.color,
    opacity: 0,
  });
  barGroup.appendChild(rect);

  const labelY = g.kind === 'neg' ? g.yTop + g.h + 18 : g.yTop - 10;
  const valText = el('text', {
    class: 'val-label',
    x: g.cx,
    y: labelY,
    'text-anchor': 'middle',
    fill: g.color,
    opacity: 0,
  });
  valText.textContent =
    g.kind === 'total'
      ? `$${g.endVal.toFixed(2)}M`
      : `${g.delta > 0 ? '+' : '-'}$${Math.abs(g.delta).toFixed(2)}M`;
  labelGroup.appendChild(valText);

  const xMain = el('text', { class: 'x-label', x: g.cx, y: PLOT.bottom + 24, 'text-anchor': 'middle' });
  xMain.textContent = g.label;
  const xSub = el('text', { class: 'x-sub', x: g.cx, y: PLOT.bottom + 42, 'text-anchor': 'middle' });
  xSub.textContent = g.sub;
  axesGroup.appendChild(xMain);
  axesGroup.appendChild(xSub);

  return { g, bridge, rect, valText, labelY };
});

const openingVal = geometry[0].endVal;
const readoutState = { value: openingVal };

function syncHeader(stepIdx) {
  const clamped = Math.max(0, Math.min(geometry.length - 1, stepIdx));
  const current = geometry[clamped];
  const diff = readoutState.value - openingVal;
  runningEl.textContent = `$${readoutState.value.toFixed(2)}M`;
  varianceEl.textContent = `${diff >= 0 ? '+' : '-'}$${Math.abs(diff).toFixed(2)}M`;
  stepEl.textContent = `Step ${clamped + 1} of ${geometry.length} · ${current.label}`;
}

const tl = gsap.timeline({
  repeat: -1,
  repeatDelay: REPEAT_DELAY,
  onUpdate() {
    const idx = Math.min(geometry.length - 1, Math.floor((tl.time() + 0.05) / STEP_INTERVAL));
    syncHeader(idx);
  },
});

barNodes.forEach(({ g, bridge, rect, valText, labelY }, i) => {
  const at = i * STEP_INTERVAL;
  if (bridge) {
    const prev = geometry[i - 1];
    tl.fromTo(
      bridge,
      { attr: { x2: prev.x + barW }, opacity: 0 },
      { attr: { x2: g.x }, opacity: 1, duration: BRIDGE_DURATION, ease: 'power2.out' },
      at - 0.06
    );
  }
  const barAt = bridge ? at + BRIDGE_DURATION * 0.55 : at;
  tl.fromTo(
    rect,
    { attr: { y: g.yStart, height: 0 }, opacity: 0 },
    { attr: { y: g.yTop, height: g.h }, opacity: 1, duration: BAR_DURATION, ease: 'power3.out' },
    barAt
  );
  tl.fromTo(
    valText,
    { attr: { y: labelY + (g.kind === 'neg' ? -8 : 8) }, opacity: 0 },
    { attr: { y: labelY }, opacity: 1, duration: 0.24, ease: 'power2.out' },
    barAt + BAR_DURATION * 0.45
  );
  tl.to(
    readoutState,
    { value: g.endVal, duration: BAR_DURATION, ease: 'power2.out' },
    barAt
  );
});

// Start with the opening column already rising so frame 0 is immediately informative.
tl.time(START_TIME);
syncHeader(0);

document.querySelector('[data-replay]').addEventListener('click', () => {
  readoutState.value = openingVal;
  tl.restart();
});
