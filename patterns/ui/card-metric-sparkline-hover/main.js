/**
 * KPI sparkline hover tracker. The chart itself is a static SVG area chart; hovering the plot
 * reveals a crosshair, a tracking dot pinned to the curve and a value tooltip. All three
 * follow the pointer through gsap.quickTo, so the readout glides along the data instead of
 * snapping between points.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const POINTS = 30; // data points across the plot
const FOLLOW = 0.5; // seconds the tracker lags behind the pointer
const EASE = 'power3';
const PAD_TOP = 16; // px of headroom above the curve peak
const PAD_BOTTOM = 8; // px below the trough
// ---------------------------------------------------------------------------------------------

const plot = document.querySelector('[data-plot]');
const svg = plot.querySelector('svg');
const linePath = plot.querySelector('[data-line]');
const areaPath = plot.querySelector('[data-area]');
const overlay = plot.querySelector('[data-overlay]');
const crosshair = plot.querySelector('[data-crosshair]');
const dot = plot.querySelector('[data-dot]');
const tip = plot.querySelector('[data-tip]');
const tipValue = plot.querySelector('[data-tip-value]');
const tipLabel = plot.querySelector('[data-tip-label]');

const seedGen = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(11);
const start = Date.now() - (POINTS - 1) * 864e5;
const DATA = Array.from({ length: POINTS }, (_, i) => 41000 + i * 240 + Math.sin(i / 4.1) * 3600 + seedGen() * 2800);
const LABELS = DATA.map((_, i) => new Date(start + i * 864e5).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
const fmt = (v) => Math.round(v).toLocaleString('en-US');

document.querySelector('[data-total]').textContent = fmt(DATA[POINTS - 1]);
document.querySelector('[data-foot-a]').textContent = LABELS[0];
document.querySelector('[data-foot-b]').textContent = LABELS[Math.floor(POINTS / 2)];
document.querySelector('[data-foot-c]').textContent = LABELS[POINTS - 1];

let width = 1;
let height = 1;
const xs = [];
const ys = [];

function layout() {
  width = Math.max(1, plot.clientWidth);
  height = Math.max(1, plot.clientHeight);
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  const min = Math.min(...DATA);
  const span = Math.max(...DATA) - min || 1;
  const d = DATA.map((v, i) => {
    xs[i] = (i / (POINTS - 1)) * width;
    ys[i] = PAD_TOP + (1 - (v - min) / span) * (height - PAD_TOP - PAD_BOTTOM);
    return `${i ? 'L' : 'M'}${xs[i].toFixed(1)},${ys[i].toFixed(1)}`;
  }).join(' ');
  linePath.setAttribute('d', d);
  areaPath.setAttribute('d', `${d} L${width},${height} L0,${height} Z`);
}

const dotX = gsap.quickTo(dot, 'x', { duration: FOLLOW, ease: EASE });
const dotY = gsap.quickTo(dot, 'y', { duration: FOLLOW, ease: EASE });
const crossX = gsap.quickTo(crosshair, 'x', { duration: FOLLOW, ease: EASE });
const tipX = gsap.quickTo(tip, 'x', { duration: FOLLOW, ease: EASE });
const tipY = gsap.quickTo(tip, 'y', { duration: FOLLOW, ease: EASE });

function track(event) {
  const rect = plot.getBoundingClientRect();
  const fx = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
  const i = Math.round(fx * (POINTS - 1));
  const x = xs[i];
  const y = ys[i];
  dotX(x);
  dotY(y);
  crossX(x);
  tipX(Math.min(width - 84, Math.max(84, x)));
  tipY(Math.max(2, y - 64));
  tipValue.textContent = fmt(DATA[i]);
  tipLabel.textContent = LABELS[i];
}

plot.addEventListener('pointerenter', (event) => {
  layout();
  gsap.to(overlay, { autoAlpha: 1, duration: 0.3 });
  track(event);
});
plot.addEventListener('pointermove', track);
plot.addEventListener('pointerleave', () => gsap.to(overlay, { autoAlpha: 0, duration: 0.35 }));
window.addEventListener('resize', layout);
layout();
