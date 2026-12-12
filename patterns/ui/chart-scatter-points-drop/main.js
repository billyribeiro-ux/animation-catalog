/**
 * Scatter points dropping into place.
 *
 * Sixty-four battery benchmark points fall into an SVG coordinate grid from above the top
 * axis with a bounce-out gravity ease. Faint vertical drop trails track each descending dot,
 * and a concentric landing ring pulses at the exact moment of first touchdown (t = 0.3636).
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DROP_DURATION = 1.05; // seconds for a single point to drop and settle with bounce
const WAVE_DURATION = 1.95; // seconds across which the points cascade left-to-right
const DROP_EASE = 'bounce.out'; // damped gravity curve; first impact lands at t = 0.3636
const HOLD = 2.6; // seconds the settled scatter plot lingers before looping
const WARMUP = 0.3; // seconds elapsed on load so the opening capture is mid-cascade
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const W = 840;
const H = 480;
const PAD = { top: 28, right: 26, bottom: 54, left: 66 };
const PLOT_W = W - PAD.left - PAD.right;
const PLOT_H = H - PAD.top - PAD.bottom;

const X_MIN = 0;
const X_MAX = 5000;
const Y_MIN = 100;
const Y_MAX = 520;

const SERIES = [
  { id: 'solid', name: 'Solid-State', color: '#d94e2a', cx: 3450, cy: 438, sx: 780, sy: 42, count: 16 },
  { id: 'silicon', name: 'Silicon Anode', color: '#147d7a', cx: 2150, cy: 356, sx: 680, sy: 44, count: 16 },
  { id: 'lfp', name: 'High-Rate LFP', color: '#2b5ca8', cx: 3920, cy: 234, sx: 660, sy: 38, count: 16 },
  { id: 'sodium', name: 'Sodium-Ion', color: '#c78618', cx: 1220, cy: 184, sx: 580, sy: 34, count: 16 },
];

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

let seed = 4219;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};
const gauss = () => Math.sqrt(-2 * Math.log(Math.max(1e-6, rand()))) * Math.cos(2 * Math.PI * rand());

const mapX = (cycles) => PAD.left + ((cycles - X_MIN) / (X_MAX - X_MIN)) * PLOT_W;
const mapY = (wh) => PAD.top + (1 - (wh - Y_MIN) / (Y_MAX - Y_MIN)) * PLOT_H;

const points = [];
SERIES.forEach((s) => {
  for (let i = 0; i < s.count; i++) {
    const cycles = Math.max(260, Math.min(4860, s.cx + gauss() * s.sx * 0.62));
    const wh = Math.max(122, Math.min(498, s.cy + gauss() * s.sy * 0.65));
    const r = 6 + rand() * 5.2;
    points.push({
      series: s.id,
      name: s.name,
      color: s.color,
      cycles: Math.round(cycles),
      wh: Math.round(wh),
      x: mapX(cycles),
      y: mapY(wh),
      r,
    });
  }
});
// Sort left-to-right so the rain sweeps cleanly across the chart.
points.sort((a, b) => a.x - b.x);

const svg = document.querySelector('[data-chart]');
const landedEl = document.querySelector('[data-landed]');
const readoutEl = document.querySelector('[data-readout]');
const filterBtns = [...document.querySelectorAll('[data-filter]')];
const replayBtn = document.querySelector('[data-replay]');

// Draw static grid, target frontier zone, axes and labels.
const gridG = svgEl('g');
const zoneX = mapX(2500);
const zoneY = mapY(520);
const zoneW = mapX(5000) - zoneX;
const zoneH = mapY(360) - zoneY;
gridG.appendChild(
  svgEl('rect', {
    x: zoneX,
    y: zoneY,
    width: zoneW,
    height: zoneH,
    rx: 8,
    fill: 'rgba(20, 125, 122, 0.055)',
    stroke: 'rgba(20, 125, 122, 0.24)',
    'stroke-dasharray': '4 4',
  }),
);
const zoneText = svgEl('text', { class: 'zone-label', x: zoneX + 12, y: zoneY + 20 });
zoneText.textContent = 'Target Frontier (>360 Wh/kg · >2,500 cycles)';
gridG.appendChild(zoneText);

for (let yVal = 100; yVal <= 500; yVal += 100) {
  const y = mapY(yVal);
  gridG.appendChild(svgEl('line', { x1: PAD.left, x2: W - PAD.right, y1: y, y2: y, stroke: '#ece8de', 'stroke-width': 1 }));
  const lbl = svgEl('text', { class: 'tick-label', x: PAD.left - 12, y: y + 4, 'text-anchor': 'end' });
  lbl.textContent = String(yVal);
  gridG.appendChild(lbl);
}
for (let xVal = 0; xVal <= 5000; xVal += 1000) {
  const x = mapX(xVal);
  gridG.appendChild(svgEl('line', { x1: x, x2: x, y1: PAD.top, y2: H - PAD.bottom, stroke: '#ece8de', 'stroke-width': 1 }));
  const lbl = svgEl('text', { class: 'tick-label', x, y: H - PAD.bottom + 20, 'text-anchor': 'middle' });
  lbl.textContent = xVal === 0 ? '0' : `${xVal / 1000}k`;
  gridG.appendChild(lbl);
}

// Axes lines and titles.
gridG.appendChild(svgEl('line', { x1: PAD.left, x2: W - PAD.right, y1: H - PAD.bottom, y2: H - PAD.bottom, stroke: '#c7c1b4', 'stroke-width': 1.2 }));
gridG.appendChild(svgEl('line', { x1: PAD.left, x2: PAD.left, y1: PAD.top, y2: H - PAD.bottom, stroke: '#c7c1b4', 'stroke-width': 1.2 }));

const xTitle = svgEl('text', { class: 'axis-label', x: PAD.left + PLOT_W / 2, y: H - 12, 'text-anchor': 'middle' });
xTitle.textContent = 'Cycle Life (80% Capacity Retention)';
const yTitle = svgEl('text', {
  class: 'axis-label',
  x: 18,
  y: PAD.top + PLOT_H / 2,
  'text-anchor': 'middle',
  transform: `rotate(-90 18 ${PAD.top + PLOT_H / 2})`,
});
yTitle.textContent = 'Energy Density (Wh / kg)';
gridG.append(xTitle, yTitle);
svg.appendChild(gridG);

const trailsG = svgEl('g');
const ripplesG = svgEl('g');
const dotsG = svgEl('g');
svg.append(trailsG, ripplesG, dotsG);

const nodes = points.map((p) => {
  const trail = svgEl('line', {
    x1: p.x.toFixed(1),
    x2: p.x.toFixed(1),
    y1: (PAD.top - 12).toFixed(1),
    y2: p.y.toFixed(1),
    stroke: p.color,
    'stroke-width': 1.4,
    opacity: 0,
  });
  const ripple = svgEl('circle', {
    cx: p.x.toFixed(1),
    cy: p.y.toFixed(1),
    r: p.r.toFixed(1),
    fill: 'none',
    stroke: p.color,
    'stroke-width': 1.8,
    opacity: 0,
  });
  const dot = svgEl('circle', {
    cx: p.x.toFixed(1),
    cy: p.y.toFixed(1),
    r: p.r.toFixed(1),
    fill: p.color,
    'fill-opacity': 0.84,
    stroke: '#ffffff',
    'stroke-width': 1.8,
    style: 'cursor: pointer',
  });
  dot.addEventListener('pointerenter', () => {
    readoutEl.textContent = `${p.name} · ${p.wh} Wh/kg at ${p.cycles.toLocaleString('en-US')} cycles.`;
    gsap.to(dot, { attr: { r: p.r * 1.38 }, duration: 0.2, ease: 'power2.out' });
  });
  dot.addEventListener('pointerleave', () => {
    gsap.to(dot, { attr: { r: p.r }, duration: 0.25, ease: 'power2.out' });
  });
  trailsG.appendChild(trail);
  ripplesG.appendChild(ripple);
  dotsG.appendChild(dot);
  return { ...p, trail, ripple, dot };
});

let activeFilter = 'all';
let timeline = null;

function playDrop(filter = 'all', warmup = 0) {
  activeFilter = filter;
  if (timeline) timeline.kill();

  const active = nodes.filter((n) => filter === 'all' || n.series === filter);
  const inactive = nodes.filter((n) => filter !== 'all' && n.series !== filter);

  // With no inactive series (filter 'all') these sets would get empty target arrays,
  // which GSAP logs as "target not found" warnings.
  if (inactive.length) {
    gsap.set(
      inactive.map((n) => n.dot),
      { opacity: 0.1, y: 0 },
    );
    gsap.set(
      inactive.map((n) => n.trail),
      { opacity: 0 },
    );
    gsap.set(
      inactive.map((n) => n.ripple),
      { opacity: 0 },
    );
  }

  active.forEach((n) => {
    const dropDist = n.y - (PAD.top - 26);
    gsap.set(n.dot, { y: -dropDist, opacity: 0 });
    gsap.set(n.trail, { opacity: 0, scaleY: 0, transformOrigin: '50% 0%' });
    gsap.set(n.ripple, { opacity: 0, scale: 0.6, transformOrigin: '50% 50%' });
  });

  const totalCount = active.length;
  const counter = { n: 0 };
  landedEl.textContent = `0 / ${totalCount}`;

  timeline = gsap.timeline({ repeat: -1, repeatDelay: HOLD });

  active.forEach((n, idx) => {
    const startAt = totalCount > 1 ? (idx / (totalCount - 1)) * WAVE_DURATION : 0;
    const impactAt = startAt + DROP_DURATION * 0.3636;

    timeline.to(
      n.dot,
      { y: 0, duration: DROP_DURATION, ease: DROP_EASE },
      startAt,
    );
    timeline.to(
      n.dot,
      { opacity: 1, duration: 0.16, ease: 'power1.out' },
      startAt,
    );
    timeline.to(
      n.trail,
      { opacity: 0.34, scaleY: 1, duration: DROP_DURATION * 0.34, ease: 'power2.in' },
      startAt,
    );
    timeline.to(
      n.trail,
      { opacity: 0, duration: 0.32, ease: 'power2.out' },
      impactAt,
    );
    timeline.to(
      n.ripple,
      { opacity: 0.72, scale: 1.15, duration: 0.1, ease: 'power1.out' },
      impactAt,
    );
    timeline.to(
      n.ripple,
      { opacity: 0, scale: 2.8, duration: 0.48, ease: 'power2.out' },
      impactAt + 0.1,
    );
  });

  timeline.to(
    counter,
    {
      n: totalCount,
      duration: WAVE_DURATION + DROP_DURATION * 0.55,
      ease: 'none',
      onUpdate() {
        landedEl.textContent = `${Math.round(counter.n)} / ${totalCount}`;
      },
    },
    0,
  );

  if (warmup > 0) timeline.seek(warmup);
}

filterBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    filterBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
    playDrop(btn.dataset.filter, 0);
  });
});

replayBtn.addEventListener('click', () => playDrop(activeFilter, 0));

playDrop('all', WARMUP);
