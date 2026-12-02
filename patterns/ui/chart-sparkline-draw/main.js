/**
 * Sparklines drawing themselves.
 *
 * Each card builds a smooth cubic SVG path and paired area gradient. GSAP's DrawSVGPlugin
 * traces the stroke from 0% to 100% while an aligned SVG clipPath rect, glowing leading
 * cursor dot and live tabular readout track the exact pen position along the curve.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const DRAW_DURATION = 2.3; // seconds for a single sparkline stroke to trace end-to-end
const STAGGER = 0.17; // seconds between consecutive cards starting their draw
const EASE = 'sine.inOut'; // steady curve so mid-draw motion stays visible
const HOLD = 2.4; // seconds completed sparklines linger before resetting and replaying
const WARMUP = 0.32; // seconds already elapsed on load so the first frame shows active motion
const STROKE_WIDTH = 2.6; // px stroke width inside the 320x96 SVG coordinate space
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const VIEW_W = 320;
const VIEW_H = 96;
const PAD_X = 8;
const PAD_Y = 12;

const INSTRUMENTS = [
  {
    ticker: 'UST 10Y',
    name: 'US Treasury Yield',
    unit: 'yield %',
    color: '#0e8a5f',
    tone: 'up',
    fmt: (v) => `${v.toFixed(2)}%`,
    series: {
      '1D': [4.18, 4.19, 4.17, 4.21, 4.23, 4.22, 4.26, 4.25, 4.29, 4.31, 4.28, 4.33, 4.36, 4.34, 4.38, 4.41],
      '1M': [4.04, 4.08, 4.05, 4.12, 4.15, 4.11, 4.18, 4.24, 4.21, 4.28, 4.33, 4.29, 4.35, 4.39, 4.37, 4.41],
      '1Y': [3.72, 3.84, 3.91, 3.85, 4.02, 4.14, 4.09, 4.22, 4.18, 4.27, 4.35, 4.31, 4.38, 4.44, 4.39, 4.41],
    },
  },
  {
    ticker: 'NP-SYS',
    name: 'Nordic Power Spot',
    unit: 'EUR / MWh',
    color: '#c8432b',
    tone: 'down',
    fmt: (v) => `€${v.toFixed(1)}`,
    series: {
      '1D': [64.2, 63.8, 64.5, 62.9, 61.4, 62.0, 60.2, 59.6, 60.4, 58.7, 57.9, 58.3, 56.8, 56.1, 55.4, 54.6],
      '1M': [71.4, 69.8, 70.5, 68.1, 66.2, 67.4, 64.9, 63.1, 64.0, 61.5, 59.8, 60.6, 58.4, 56.9, 55.8, 54.6],
      '1Y': [88.0, 84.5, 81.2, 83.4, 78.6, 74.2, 76.1, 71.8, 68.4, 65.9, 67.2, 63.4, 60.1, 57.8, 56.2, 54.6],
    },
  },
  {
    ticker: 'CLD-IDX',
    name: 'Cloud Compute Index',
    unit: 'USD / GPU-hr',
    color: '#2b5ca8',
    tone: 'neutral',
    fmt: (v) => `$${v.toFixed(2)}`,
    series: {
      '1D': [2.84, 2.86, 2.83, 2.88, 2.91, 2.89, 2.94, 2.92, 2.97, 2.95, 2.99, 3.04, 3.01, 3.06, 3.08, 3.12],
      '1M': [2.62, 2.66, 2.64, 2.71, 2.74, 2.70, 2.79, 2.85, 2.82, 2.90, 2.96, 2.93, 3.01, 3.05, 3.09, 3.12],
      '1Y': [2.18, 2.26, 2.34, 2.31, 2.45, 2.52, 2.48, 2.63, 2.71, 2.79, 2.84, 2.91, 2.96, 3.02, 3.07, 3.12],
    },
  },
  {
    ticker: 'BDI-F',
    name: 'Baltic Freight Rate',
    unit: 'pts index',
    color: '#0e8a5f',
    tone: 'up',
    fmt: (v) => Math.round(v).toLocaleString('en-US'),
    series: {
      '1D': [1810, 1824, 1818, 1842, 1860, 1851, 1884, 1875, 1906, 1924, 1912, 1945, 1962, 1954, 1978, 1994],
      '1M': [1640, 1672, 1658, 1704, 1738, 1715, 1762, 1810, 1790, 1845, 1882, 1868, 1918, 1946, 1972, 1994],
      '1Y': [1320, 1390, 1455, 1420, 1510, 1580, 1545, 1630, 1695, 1740, 1795, 1850, 1890, 1935, 1968, 1994],
    },
  },
  {
    ticker: 'LI-CARB',
    name: 'Lithium Carbonate',
    unit: 'USD / kg',
    color: '#c8432b',
    tone: 'down',
    fmt: (v) => `$${v.toFixed(2)}`,
    series: {
      '1D': [14.85, 14.78, 14.82, 14.66, 14.52, 14.58, 14.39, 14.28, 14.34, 14.12, 14.04, 14.09, 13.88, 13.76, 13.68, 13.54],
      '1M': [16.12, 15.88, 15.96, 15.54, 15.26, 15.40, 14.98, 14.74, 14.86, 14.48, 14.22, 14.34, 13.98, 13.78, 13.64, 13.54],
      '1Y': [19.40, 18.75, 18.10, 18.45, 17.50, 16.80, 17.15, 16.25, 15.65, 15.10, 15.35, 14.65, 14.20, 13.90, 13.72, 13.54],
    },
  },
  {
    ticker: 'EUR/CHF',
    name: 'Euro Swiss Cross',
    unit: 'fx spot',
    color: '#2b5ca8',
    tone: 'neutral',
    fmt: (v) => v.toFixed(4),
    series: {
      '1D': [0.9542, 0.9548, 0.9544, 0.9556, 0.9564, 0.9559, 0.9571, 0.9568, 0.9582, 0.9590, 0.9584, 0.9598, 0.9606, 0.9602, 0.9614, 0.9621],
      '1M': [0.9465, 0.9482, 0.9474, 0.9498, 0.9514, 0.9502, 0.9528, 0.9546, 0.9535, 0.9561, 0.9578, 0.9569, 0.9591, 0.9604, 0.9612, 0.9621],
      '1Y': [0.9310, 0.9348, 0.9382, 0.9365, 0.9412, 0.9445, 0.9428, 0.9476, 0.9504, 0.9532, 0.9551, 0.9568, 0.9584, 0.9598, 0.9610, 0.9621],
    },
  },
];

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, val] of Object.entries(attrs)) node.setAttribute(key, String(val));
  return node;
}

// Convert a value array into pixel coordinates and a smooth Catmull-Rom cubic Bezier SVG path.
function buildGeometry(values) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const innerW = VIEW_W - PAD_X * 2;
  const innerH = VIEW_H - PAD_Y * 2;
  const pts = values.map((v, i) => ({
    x: PAD_X + (i / (values.length - 1)) * innerW,
    y: PAD_Y + (1 - (v - min) / span) * innerH,
    v,
  }));
  let line = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    line += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  const area = `${line} L ${pts[pts.length - 1].x.toFixed(2)} ${VIEW_H} L ${pts[0].x.toFixed(2)} ${VIEW_H} Z`;
  return { pts, line, area, min, max, firstY: pts[0].y };
}

const grid = document.querySelector('[data-grid]');
const buttons = [...document.querySelectorAll('[data-range]')];
const cards = [];

INSTRUMENTS.forEach((item, idx) => {
  const card = document.createElement('article');
  card.className = 'card';
  card.innerHTML = `
    <div class="card-head">
      <div>
        <span class="ticker">${item.ticker}</span>
        <h2 class="name">${item.name}</h2>
      </div>
      <span class="delta ${item.tone}" data-delta>+0.00%</span>
    </div>
    <div class="metric-row">
      <span class="value" data-value>0</span>
      <span class="unit">${item.unit}</span>
    </div>
    <div class="spark-wrap"></div>
    <div class="card-foot">
      <span data-low>L 0</span>
      <span data-high>H 0</span>
    </div>
  `;

  const svg = svgEl('svg', { class: 'spark-svg', viewBox: `0 0 ${VIEW_W} ${VIEW_H}`, preserveAspectRatio: 'none' });
  const defs = svgEl('defs');
  const gradId = `spark-grad-${idx}`;
  const clipId = `spark-clip-${idx}`;

  const grad = svgEl('linearGradient', { id: gradId, x1: '0', y1: '0', x2: '0', y2: '1' });
  grad.append(
    svgEl('stop', { offset: '0%', 'stop-color': item.color, 'stop-opacity': '0.24' }),
    svgEl('stop', { offset: '100%', 'stop-color': item.color, 'stop-opacity': '0.0' }),
  );
  const clip = svgEl('clipPath', { id: clipId });
  const clipRect = svgEl('rect', { x: 0, y: 0, width: 0, height: VIEW_H });
  clip.appendChild(clipRect);
  defs.append(grad, clip);
  svg.appendChild(defs);

  const baseline = svgEl('line', {
    x1: PAD_X,
    x2: VIEW_W - PAD_X,
    y1: VIEW_H / 2,
    y2: VIEW_H / 2,
    stroke: '#e2ddd0',
    'stroke-width': 1,
    'stroke-dasharray': '3 4',
  });
  const ghostPath = svgEl('path', {
    fill: 'none',
    stroke: '#ebe6db',
    'stroke-width': 1.5,
    'stroke-linecap': 'round',
  });
  const areaPath = svgEl('path', {
    fill: `url(#${gradId})`,
    'clip-path': `url(#${clipId})`,
  });
  const strokePath = svgEl('path', {
    fill: 'none',
    stroke: item.color,
    'stroke-width': STROKE_WIDTH,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  });
  const halo = svgEl('circle', { r: 8.5, fill: item.color, opacity: 0.22 });
  const dot = svgEl('circle', { r: 4, fill: item.color, stroke: '#ffffff', 'stroke-width': 2 });

  svg.append(baseline, ghostPath, areaPath, strokePath, halo, dot);
  card.querySelector('.spark-wrap').appendChild(svg);
  grid.appendChild(card);

  cards.push({
    item,
    valueEl: card.querySelector('[data-value]'),
    deltaEl: card.querySelector('[data-delta]'),
    lowEl: card.querySelector('[data-low]'),
    highEl: card.querySelector('[data-high]'),
    baseline,
    ghostPath,
    areaPath,
    strokePath,
    clipRect,
    halo,
    dot,
    totalLen: 0,
    values: [],
  });
});

let timeline = null;

function playRange(rangeKey, warmup = 0) {
  if (timeline) timeline.kill();

  cards.forEach((c) => {
    const values = c.item.series[rangeKey];
    const geom = buildGeometry(values);
    c.values = values;
    c.baseline.setAttribute('y1', geom.firstY.toFixed(2));
    c.baseline.setAttribute('y2', geom.firstY.toFixed(2));
    c.ghostPath.setAttribute('d', geom.line);
    c.areaPath.setAttribute('d', geom.area);
    c.strokePath.setAttribute('d', geom.line);
    c.totalLen = c.strokePath.getTotalLength();
    c.lowEl.textContent = `L ${c.item.fmt(geom.min)}`;
    c.highEl.textContent = `H ${c.item.fmt(geom.max)}`;

    const startPt = geom.pts[0];
    c.clipRect.setAttribute('width', '0');
    c.dot.setAttribute('cx', startPt.x.toFixed(2));
    c.dot.setAttribute('cy', startPt.y.toFixed(2));
    c.halo.setAttribute('cx', startPt.x.toFixed(2));
    c.halo.setAttribute('cy', startPt.y.toFixed(2));
    c.valueEl.textContent = c.item.fmt(values[0]);
    c.deltaEl.textContent = '+0.00%';
    gsap.set(c.strokePath, { drawSVG: '0% 0%' });
  });

  timeline = gsap.timeline({ repeat: -1, repeatDelay: HOLD });

  cards.forEach((c, idx) => {
    const offset = idx * STAGGER;
    const proxy = { p: 0 };
    const firstVal = c.values[0];

    timeline.to(
      c.strokePath,
      { drawSVG: '0% 100%', duration: DRAW_DURATION, ease: EASE },
      offset,
    );
    timeline.to(
      proxy,
      {
        p: 1,
        duration: DRAW_DURATION,
        ease: EASE,
        onUpdate() {
          const pt = c.strokePath.getPointAtLength(proxy.p * c.totalLen);
          c.clipRect.setAttribute('width', pt.x.toFixed(2));
          c.dot.setAttribute('cx', pt.x.toFixed(2));
          c.dot.setAttribute('cy', pt.y.toFixed(2));
          c.halo.setAttribute('cx', pt.x.toFixed(2));
          c.halo.setAttribute('cy', pt.y.toFixed(2));

          const fIdx = proxy.p * (c.values.length - 1);
          const lo = Math.floor(fIdx);
          const hi = Math.min(c.values.length - 1, lo + 1);
          const frac = fIdx - lo;
          const current = c.values[lo] + (c.values[hi] - c.values[lo]) * frac;
          c.valueEl.textContent = c.item.fmt(current);

          const pct = ((current - firstVal) / firstVal) * 100;
          const sign = pct >= 0 ? '+' : '';
          c.deltaEl.textContent = `${sign}${pct.toFixed(2)}%`;
        },
      },
      offset,
    );
  });

  if (warmup > 0) timeline.seek(warmup);
}

buttons.forEach((btn) => {
  btn.addEventListener('click', () => {
    buttons.forEach((b) => b.classList.toggle('is-active', b === btn));
    playRange(btn.dataset.range, 0);
  });
});

playRange('1M', WARMUP);
