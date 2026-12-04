/**
 * Bar-chart grow cover. Clicking a bar makes the chart take over the page: its bars grow
 * from the axis until they fill the whole viewport edge to edge, the dashboard swaps its
 * dataset behind the solid cover, then the bars shrink back into the card carrying the new
 * data. Clicking again swaps to the other quarter, so the transition replays both ways.
 */

import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GROW_TIME = 0.38; // seconds for the chart to take over the viewport
const COVER_TIME = 0.6; // seconds for the bars to rise and seal the screen
const SHRINK_TIME = 0.85; // seconds for the bars to settle back into the card
const BAR_GAP = 8; // px between bars in the card chart
const SERIES = [
  {
    id: 'q3',
    title: 'Revenue by product line — Q3',
    legend: 'Millions, quarter to date',
    kpis: { rev: '€4.2M', 'rev-d': '+8.4% vs Q2', users: '128k', 'users-d': '+5.1%', conv: '3.4%', 'conv-d': '+0.3 pts', nps: '51', 'nps-d': '+4' },
    bars: [34, 52, 41, 66, 48, 73, 58, 81, 62, 70],
  },
  {
    id: 'q4',
    title: 'Revenue by product line — Q4',
    legend: 'Millions, quarter to date',
    kpis: { rev: '€5.1M', 'rev-d': '+21% vs Q3', users: '149k', 'users-d': '+16%', conv: '3.9%', 'conv-d': '+0.5 pts', nps: '56', 'nps-d': '+5' },
    bars: [58, 44, 72, 55, 84, 61, 77, 49, 90, 66],
  },
];
const LABELS = ['Search', 'Ads', 'Cloud', 'Devices', 'Media', 'Play', 'Home', 'Wear', 'Maps', 'One'];
// ---------------------------------------------------------------------------------------------

const chart = document.querySelector('[data-chart]');
const barsEl = document.querySelector('[data-bars]');
const labelsEl = document.querySelector('[data-labels]');
const takeoverEl = document.querySelector('[data-takeover]');
const tkBarsEl = document.querySelector('[data-tk-bars]');
const titleEl = document.querySelector('[data-chart-title]');
const legendEl = document.querySelector('[data-legend]');

const COLORS = SERIES[0].bars.map((_, i) => {
  const hue = 232 + i * 9;
  return [`hsl(${hue} 72% 62%)`, `hsl(${hue + 8} 76% 44%)`];
});

let current = 0;
let busy = false;
const cardBars = [];
const tkBars = [];

function build() {
  SERIES[0].bars.forEach((v, i) => {
    const bar = document.createElement('div');
    bar.className = 'bar';
    bar.style.height = `${v}%`;
    bar.style.background = `linear-gradient(180deg, ${COLORS[i][0]}, ${COLORS[i][1]})`;
    barsEl.appendChild(bar);
    cardBars.push(bar);
    const tk = document.createElement('div');
    tk.className = 'tk-bar';
    tk.style.height = `${v}%`;
    tk.style.background = `linear-gradient(180deg, ${COLORS[i][0]}, ${COLORS[i][1]})`;
    tkBarsEl.appendChild(tk);
    tkBars.push(tk);
    const label = document.createElement('span');
    label.textContent = LABELS[i];
    labelsEl.appendChild(label);
  });
}

function nearestBar(clientX) {
  let best = 0;
  let bestDist = Infinity;
  cardBars.forEach((bar, i) => {
    const r = bar.getBoundingClientRect();
    const d = Math.abs(r.left + r.width / 2 - clientX);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  });
  return best;
}

function applyDataset(index) {
  current = index;
  const data = SERIES[index];
  titleEl.textContent = data.title;
  legendEl.textContent = data.legend;
  Object.entries(data.kpis).forEach(([key, value]) => {
    const el = document.querySelector(`[data-kpi="${key}"]`);
    if (el) el.textContent = value;
  });
  cardBars.forEach((bar, i) => {
    bar.style.height = `${data.bars[i]}%`;
  });
}

function takeover(index) {
  if (busy) return;
  busy = true;
  const next = 1 - current;
  const data = SERIES[next];
  const rect = barsEl.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  // the takeover starts as an exact copy of the card chart, bars at today's proportions
  gsap.set(takeoverEl, { display: 'block', left: rect.left, top: rect.top, width: rect.width, height: rect.height });
  tkBars.forEach((bar, i) => {
    gsap.set(bar, { height: `${SERIES[current].bars[i]}%` });
  });
  gsap.set(tkBarsEl, { gap: `${BAR_GAP}px` });
  const tl = gsap.timeline({
    onComplete: () => {
      gsap.set(takeoverEl, { display: 'none' });
      busy = false;
    },
  });
  tl.to(takeoverEl, { left: 0, top: 0, width: vw, height: vh, duration: GROW_TIME, ease: 'power3.inOut' }, 0)
    .to(tkBarsEl, { gap: '0px', duration: 0.4, ease: 'power2.in' }, 0.05)
    .to(tkBars, { height: '102%', duration: COVER_TIME, ease: 'power2.in', stagger: 0.03 }, 0.12)
    .add(() => applyDataset(next), 1.05)
    .to(tkBarsEl, { gap: `${BAR_GAP}px`, duration: 0.4, ease: 'power2.out' }, 1.18)
    .to(tkBars, { height: (i) => `${data.bars[i]}%`, duration: SHRINK_TIME, ease: 'power3.inOut', stagger: 0.02 }, 1.18)
    .to(
      takeoverEl,
      { left: rect.left, top: rect.top, width: rect.width, height: rect.height, duration: 0.62, ease: 'power3.inOut' },
      1.18
    );
}

chart.addEventListener('click', (event) => {
  takeover(nearestBar(event.clientX));
});

build();
// entrance: the card bars grow from the axis once on load
gsap.from(cardBars, {
  scaleY: 0,
  transformOrigin: '50% 100%',
  duration: 0.8,
  ease: 'power3.out',
  stagger: 0.05,
  delay: 0.15,
});
