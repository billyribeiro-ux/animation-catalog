/**
 * Three compact dark telemetry cards streaming smooth SVG Catmull-Rom sparklines
 * with live gradient area fills, pulsing head indicators, and ticking KPI deltas.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SAMPLES = 38; // control points rendered across each sparkline
const STREAM_SPEED = 2.6; // signal advance speed in samples per second
const WIDTH = 320; // SVG viewBox width
const HEIGHT = 112; // SVG viewBox height
const PAD_Y = 14; // vertical padding inside the sparkline plot
const PAD_RIGHT = 14; // breathing room on the right for the live dot
const METRICS = [
  { base: 42.5, amp: 8.4, min: 26, max: 58, unit: '%', decimals: 1, freq: [0.42, 0.91, 1.73], phase: 0.4 },
  { base: 18.2, amp: 5.2, min: 9, max: 29, unit: ' ms', decimals: 1, freq: [0.37, 0.83, 1.51], phase: 2.1 },
  { base: 73.0, amp: 13.5, min: 48, max: 96, unit: '%', decimals: 1, freq: [0.49, 1.07, 1.92], phase: 4.3 },
];
// ---------------------------------------------------------------------------------------------

const cards = [...document.querySelectorAll('[data-card]')].map((el, idx) => ({
  el,
  cfg: METRICS[idx],
  valueEl: el.querySelector('[data-value]'),
  deltaEl: el.querySelector('[data-delta]'),
  minEl: el.querySelector('[data-min]'),
  maxEl: el.querySelector('[data-max]'),
  line: el.querySelector('[data-line]'),
  area: el.querySelector('[data-area]'),
  head: el.querySelector('[data-head]'),
  pulse: el.querySelector('[data-pulse]'),
}));

const liveDot = document.querySelector('[data-live-dot]');
const speedBtns = [...document.querySelectorAll('[data-speed]')];
let speedMul = 1;
let virtualTime = 12; // warm start so curves are rich on frame 0
let lastNow = performance.now();

speedBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    speedMul = Number(btn.dataset.speed) || 1;
    speedBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
  });
});

function sampleSignal(cfg, t) {
  const [f1, f2, f3] = cfg.freq;
  const p = cfg.phase;
  const wave =
    Math.sin(t * f1 + p) * 0.52 +
    Math.sin(t * f2 + p * 1.7) * 0.31 +
    Math.cos(t * f3 + p * 0.6) * 0.17;
  return cfg.base + wave * cfg.amp;
}

function buildSmoothPath(points) {
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

function render(now) {
  const dt = Math.min(0.25, (now - lastNow) / 1000);
  lastNow = now;
  virtualTime += dt * STREAM_SPEED * speedMul;

  const pulseWave = 0.5 + 0.5 * Math.sin(now * 0.005);
  liveDot.style.opacity = String(0.55 + pulseWave * 0.45);

  const plotW = WIDTH - PAD_RIGHT;
  const plotH = HEIGHT - PAD_Y * 2;

  cards.forEach((card) => {
    const { cfg } = card;
    const points = [];
    let minVal = Infinity;
    let maxVal = -Infinity;

    for (let i = 0; i < SAMPLES; i++) {
      const sampleT = virtualTime - (SAMPLES - 1 - i) * 0.24;
      const val = sampleSignal(cfg, sampleT);
      if (val < minVal) minVal = val;
      if (val > maxVal) maxVal = val;
      const x = (i / (SAMPLES - 1)) * plotW;
      const norm = Math.max(0, Math.min(1, (val - cfg.min) / (cfg.max - cfg.min)));
      const y = HEIGHT - PAD_Y - norm * plotH;
      points.push({ x, y, val });
    }

    const linePath = buildSmoothPath(points);
    const last = points[points.length - 1];
    const prev = points[points.length - 7];
    const areaPath = `${linePath} L ${last.x.toFixed(1)} ${HEIGHT} L 0 ${HEIGHT} Z`;

    card.line.setAttribute('d', linePath);
    card.area.setAttribute('d', areaPath);
    card.head.setAttribute('cx', last.x.toFixed(1));
    card.head.setAttribute('cy', last.y.toFixed(1));
    card.pulse.setAttribute('cx', last.x.toFixed(1));
    card.pulse.setAttribute('cy', last.y.toFixed(1));
    card.pulse.setAttribute('r', (6 + pulseWave * 5).toFixed(1));
    card.pulse.setAttribute('opacity', (0.32 * (1 - pulseWave * 0.55)).toFixed(2));

    card.valueEl.textContent = last.val.toFixed(cfg.decimals);
    card.minEl.textContent = minVal.toFixed(cfg.decimals);
    card.maxEl.textContent = maxVal.toFixed(cfg.decimals);

    const diff = last.val - prev.val;
    const sign = diff >= 0 ? '+' : '';
    const pctDiff = cfg.unit === '%' ? (diff / prev.val) * 100 : diff;
    card.deltaEl.textContent = `${sign}${pctDiff.toFixed(1)}${cfg.unit}`;
    const isGood = cfg.unit === ' ms' ? diff <= 0 : diff >= 0;
    card.deltaEl.classList.toggle('delta-up', isGood);
    card.deltaEl.classList.toggle('delta-down', !isGood);
  });
}

// Crisp entrance polish for the cards while the stream runs immediately.
gsap.from('.metric-card', {
  y: 12,
  opacity: 0,
  duration: 0.45,
  stagger: 0.06,
  ease: 'power2.out',
  clearProps: 'transform',
});

render(performance.now());
function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
