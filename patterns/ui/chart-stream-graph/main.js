/**
 * Breathing streamgraph.
 *
 * Five stacked channels are centered around a symmetric silhouette baseline and rendered
 * as smooth Catmull-Rom cubic Bezier ribbons. Layered harmonic waves modulate each channel's
 * thickness and drift phase across time so the whole river breathes continuously.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BREATH_SPEED = 1.75; // angular speed (rad/s) of vertical breathing
const BREATH_AMP = 0.44; // fractional amplitude each channel swells and contracts
const WAVE_SPEED = 1.25; // horizontal phase drift speed across columns
const SPLINE_TENSION = 0.18; // Catmull-Rom control point tension
const SERIES = [
  { name: 'Ambient', color: '#33506b', base: [22, 28, 36, 32, 26, 20, 24, 30, 38, 46, 52, 42, 30], freq: 1.0, phase: 0.2 },
  { name: 'Electronic', color: '#377d71', base: [18, 22, 26, 34, 42, 48, 44, 36, 32, 28, 34, 38, 24], freq: 1.28, phase: 1.4 },
  { name: 'Indie', color: '#e2a43e', base: [16, 18, 28, 38, 46, 54, 58, 52, 44, 36, 28, 22, 18], freq: 0.92, phase: 2.7 },
  { name: 'Neo-Soul', color: '#d95d39', base: [20, 26, 32, 28, 24, 30, 38, 48, 56, 52, 40, 32, 24], freq: 1.15, phase: 4.1 },
  { name: 'Jazz', color: '#7e4a69', base: [24, 22, 18, 16, 18, 22, 26, 30, 34, 42, 48, 38, 28], freq: 1.42, phase: 5.3 },
];
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const HOURS = ['00:00', '02:00', '04:00', '06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00', '22:00', '24:00'];
const COLS = HOURS.length;
const PAD = { left: 26, right: 26, top: 24, bottom: 38 };
const W = 1060;
const H = 400;
const INNER_W = W - PAD.left - PAD.right;
const CENTER_Y = PAD.top + (H - PAD.top - PAD.bottom) * 0.5;
const SCALE_Y = 1.42;

const gridGroup = document.querySelector('[data-grid]');
const streamsGroup = document.querySelector('[data-streams]');
const axesGroup = document.querySelector('[data-axes]');
const legendEl = document.querySelector('[data-legend]');
const scanLine = document.querySelector('[data-scan]');
const totalEl = document.querySelector('[data-total]');
const leaderEl = document.querySelector('[data-leader]');
const windowEl = document.querySelector('[data-window]');
const pauseBtn = document.querySelector('[data-pause]');

const el = (tag, attrs = {}) => {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
};

const xAt = (i) => PAD.left + (i / (COLS - 1)) * INNER_W;

// Build static vertical time grid and labels.
gridGroup.appendChild(el('line', { class: 'axis-zero', x1: PAD.left, y1: CENTER_Y, x2: W - PAD.right, y2: CENTER_Y }));
for (let i = 0; i < COLS; i++) {
  const x = xAt(i);
  if (i % 2 === 0) {
    gridGroup.appendChild(el('line', { class: 'grid-line', x1: x, y1: PAD.top, x2: x, y2: H - PAD.bottom }));
    const label = el('text', { class: 'axis-text', x, y: H - 14, 'text-anchor': i === 0 ? 'start' : i === COLS - 1 ? 'end' : 'middle' });
    label.textContent = HOURS[i];
    axesGroup.appendChild(label);
  }
}

// Create stream path nodes and interactive legend chips.
let activeIndex = -1;
const streamNodes = SERIES.map((series, index) => {
  const group = el('g', { class: 'stream-layer' });
  const fill = el('path', { fill: series.color, opacity: '0.94' });
  const rim = el('path', { class: 'stream-rim' });
  group.appendChild(fill);
  group.appendChild(rim);
  streamsGroup.appendChild(group);

  const chip = document.createElement('button');
  chip.type = 'button';
  chip.className = 'chip';
  chip.innerHTML = `<span class="chip-swatch" style="background:${series.color}"></span><span>${series.name}</span><span class="chip-share" data-share>20%</span>`;
  legendEl.appendChild(chip);

  const focus = () => setFocus(index);
  const clear = () => setFocus(-1);
  group.addEventListener('pointerenter', focus);
  group.addEventListener('pointerleave', clear);
  chip.addEventListener('pointerenter', focus);
  chip.addEventListener('pointerleave', clear);
  chip.addEventListener('click', () => setFocus(activeIndex === index ? -1 : index));

  return { group, fill, rim, chip, shareEl: chip.querySelector('[data-share]') };
});

function setFocus(index) {
  activeIndex = index;
  streamNodes.forEach((node, i) => {
    const dim = activeIndex !== -1 && activeIndex !== i;
    node.chip.classList.toggle('is-active', activeIndex === i);
    gsap.to(node.group, { opacity: dim ? 0.24 : 1, duration: 0.28, ease: 'power2.out', overwrite: true });
  });
}

// Convert point array into smooth cubic Bezier segments.
function splineCommands(pts, moveFirst) {
  let d = moveFirst ? `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}` : `L ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1x = p1.x + (p2.x - p0.x) * SPLINE_TENSION;
    const c1y = p1.y + (p2.y - p0.y) * SPLINE_TENSION;
    const c2x = p2.x - (p3.x - p1.x) * SPLINE_TENSION;
    const c2y = p2.y - (p3.y - p1.y) * SPLINE_TENSION;
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

function render(t) {
  // Compute breathing values for every series at every column.
  const values = SERIES.map((series, sIdx) => {
    const row = new Array(COLS);
    for (let c = 0; c < COLS; c++) {
      const waveA = Math.sin(t * BREATH_SPEED * series.freq + c * 0.58 - t * WAVE_SPEED + series.phase);
      const waveB = Math.cos(t * BREATH_SPEED * 0.62 - c * 0.34 + sIdx * 1.1);
      const factor = 1 + BREATH_AMP * (0.68 * waveA + 0.32 * waveB);
      row[c] = Math.max(6, series.base[c] * factor);
    }
    return row;
  });

  // Compute column totals for symmetric centering plus subtle silhouette sway.
  const colTotals = new Array(COLS).fill(0);
  for (let c = 0; c < COLS; c++) {
    let sum = 0;
    for (let s = 0; s < SERIES.length; s++) sum += values[s][c];
    colTotals[c] = sum;
  }

  const baselines = colTotals.map((sum, c) => {
    const sway = Math.sin(t * 0.9 + c * 0.42) * 14;
    return CENTER_Y - (sum * SCALE_Y) * 0.5 + sway;
  });

  const running = baselines.slice();
  const seriesTotals = new Array(SERIES.length).fill(0);
  let grandTotal = 0;

  for (let s = 0; s < SERIES.length; s++) {
    const topPts = new Array(COLS);
    const botPts = new Array(COLS);
    for (let c = 0; c < COLS; c++) {
      const x = xAt(c);
      const y0 = running[c];
      const y1 = y0 + values[s][c] * SCALE_Y;
      running[c] = y1;
      topPts[c] = { x, y: y0 };
      botPts[c] = { x, y: y1 };
      seriesTotals[s] += values[s][c];
      grandTotal += values[s][c];
    }
    const revBot = botPts.slice().reverse();
    const ribbonPath = `${splineCommands(topPts, true)} ${splineCommands(revBot, false)} Z`;
    const rimPath = splineCommands(topPts, true);
    streamNodes[s].fill.setAttribute('d', ribbonPath);
    streamNodes[s].rim.setAttribute('d', rimPath);
  }

  // Sweep subtle sampling scanline across the 24h axis and update readouts.
  const scanNorm = (0.14 + (t * 0.13) % 0.78);
  const scanX = PAD.left + scanNorm * INNER_W;
  scanLine.setAttribute('x1', scanX.toFixed(1));
  scanLine.setAttribute('x2', scanX.toFixed(1));

  const hourFloat = scanNorm * 24;
  const hh = String(Math.floor(hourFloat) % 24).padStart(2, '0');
  const mm = String(Math.floor((hourFloat % 1) * 60)).padStart(2, '0');
  windowEl.textContent = `Sampling window · ${hh}:${mm} UTC`;

  let leaderIdx = 0;
  for (let s = 0; s < SERIES.length; s++) {
    const pct = Math.round((seriesTotals[s] / grandTotal) * 100);
    streamNodes[s].shareEl.textContent = `${pct}%`;
    if (seriesTotals[s] > seriesTotals[leaderIdx]) leaderIdx = s;
  }
  totalEl.textContent = `${(grandTotal / 1000).toFixed(2)}M`;
  leaderEl.textContent = SERIES[leaderIdx].name;
}

let paused = false;
let elapsed = 0.4;
let lastNow = performance.now();

pauseBtn.addEventListener('click', () => {
  paused = !paused;
  lastNow = performance.now();
  pauseBtn.textContent = paused ? 'Resume Cycle' : 'Pause Cycle';
});

// Synchronous initial frame so first paint is never empty.
render(elapsed);

gsap.ticker.add(() => {
  const now = performance.now();
  const dt = (now - lastNow) / 1000;
  lastNow = now;
  if (!paused) {
    elapsed += dt;
    render(elapsed);
  }
});
