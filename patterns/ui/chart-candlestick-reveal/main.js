/**
 * Sequential candlestick reveal.
 *
 * Twenty-eight OHLC candlesticks appear left to right on a staggered GSAP timeline.
 * Each wick and body expands outward from its open price using SVG attribute tweens,
 * synced with rising volume bars, a drawing moving average curve, and a live price guide.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CANDLE_STAGGER = 0.072; // seconds between successive candlesticks
const CANDLE_DURATION = 0.34; // seconds for each candle wick and body to expand
const REPEAT_DELAY = 4.2; // seconds to hold the completed session before replaying
const START_TIME = 0.18; // initial offset so early candles are on screen at first paint
const BULL_COLOR = '#24cf91';
const BEAR_COLOR = '#f05266';
// ---------------------------------------------------------------------------------------------

// Realistic 15-minute session: open, high, low, close, volume (in K), time label.
const BARS = [
  [181.2, 183.4, 180.4, 182.9, 64, '09:30'],
  [182.9, 184.8, 182.2, 184.3, 78, '09:45'],
  [184.3, 185.2, 183.0, 183.4, 52, '10:00'],
  [183.4, 186.1, 183.1, 185.7, 92, '10:15'],
  [185.7, 187.9, 185.0, 187.4, 108, '10:30'],
  [187.4, 188.3, 185.6, 186.0, 74, '10:45'],
  [186.0, 186.8, 183.8, 184.4, 88, '11:00'],
  [184.4, 185.9, 183.5, 185.4, 62, '11:15'],
  [185.4, 188.5, 185.1, 188.1, 118, '11:30'],
  [188.1, 190.4, 187.6, 189.8, 134, '11:45'],
  [189.8, 191.2, 188.4, 188.9, 82, '12:00'],
  [188.9, 189.7, 186.5, 187.1, 95, '12:15'],
  [187.1, 188.2, 185.4, 186.2, 76, '12:30'],
  [186.2, 189.1, 185.9, 188.7, 104, '12:45'],
  [188.7, 191.8, 188.4, 191.3, 146, '13:00'],
  [191.3, 193.2, 190.5, 192.6, 128, '13:15'],
  [192.6, 193.5, 190.8, 191.2, 86, '13:30'],
  [191.2, 192.0, 189.4, 190.1, 91, '13:45'],
  [190.1, 192.9, 189.8, 192.5, 112, '14:00'],
  [192.5, 195.4, 192.1, 194.9, 158, '14:15'],
  [194.9, 196.2, 193.6, 194.0, 94, '14:30'],
  [194.0, 195.8, 193.2, 195.4, 110, '14:45'],
  [195.4, 198.2, 195.0, 197.7, 168, '15:00'],
  [197.7, 199.1, 196.4, 196.9, 116, '15:15'],
  [196.9, 199.8, 196.5, 199.2, 152, '15:30'],
  [199.2, 201.6, 198.8, 201.1, 176, '15:45'],
  [201.1, 202.2, 199.5, 200.2, 122, '16:00'],
  [200.2, 203.4, 199.9, 202.8, 188, '16:15'],
];

const SVG_NS = 'http://www.w3.org/2000/svg';
const PLOT = { left: 22, right: 1004, top: 20, bottom: 324, volTop: 342, volBottom: 400 };
const MIN_P = 179;
const MAX_P = 205;
const MAX_VOL = 200;

const gridGroup = document.querySelector('[data-grid]');
const volGroup = document.querySelector('[data-volumes]');
const candleGroup = document.querySelector('[data-candles]');
const axesGroup = document.querySelector('[data-axes]');
const maPath = document.querySelector('[data-ma]');
const guideLine = document.querySelector('[data-guide-line]');
const guidePill = document.querySelector('[data-guide-pill]');
const guideText = document.querySelector('[data-guide-text]');

const priceEl = document.querySelector('[data-price]');
const deltaEl = document.querySelector('[data-delta]');
const oEl = document.querySelector('[data-o]');
const hEl = document.querySelector('[data-h]');
const lEl = document.querySelector('[data-l]');
const cEl = document.querySelector('[data-c]');
const countEl = document.querySelector('[data-count]');
const runHighEl = document.querySelector('[data-run-high]');
const runLowEl = document.querySelector('[data-run-low]');
const runVolEl = document.querySelector('[data-run-vol]');

const el = (tag, attrs = {}) => {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
};

const yPrice = (p) => PLOT.bottom - ((p - MIN_P) / (MAX_P - MIN_P)) * (PLOT.bottom - PLOT.top);
const yVol = (v) => PLOT.volBottom - (v / MAX_VOL) * (PLOT.volBottom - PLOT.volTop);
const stepW = (PLOT.right - PLOT.left) / BARS.length;
const xCenter = (i) => PLOT.left + stepW * (i + 0.5);
const bodyW = Math.round(stepW * 0.58);

// Static price gridlines and right price scale.
for (let p = 180; p <= 204; p += 4) {
  const y = yPrice(p);
  gridGroup.appendChild(el('line', { class: 'grid-h', x1: PLOT.left, y1: y, x2: PLOT.right, y2: y }));
  const lbl = el('text', { class: 'axis-lbl', x: PLOT.right + 10, y: y + 4 });
  lbl.textContent = p.toFixed(2);
  axesGroup.appendChild(lbl);
}
gridGroup.appendChild(el('line', { class: 'grid-h', x1: PLOT.left, y1: PLOT.volBottom, x2: PLOT.right, y2: PLOT.volBottom }));

// Build candle nodes, volume bars, and 5-bar EMA path.
const nodes = [];
const maPoints = [];
let ema = BARS[0][3];

BARS.forEach(([o, h, l, c, vol, time], i) => {
  const cx = xCenter(i);
  const up = c >= o;
  const color = up ? BULL_COLOR : BEAR_COLOR;

  if (i % 4 === 0 || i === BARS.length - 1) {
    gridGroup.appendChild(el('line', { class: 'grid-v', x1: cx, y1: PLOT.top, x2: cx, y2: PLOT.volBottom }));
    const tl = el('text', { class: 'axis-lbl', x: cx, y: 422, 'text-anchor': 'middle' });
    tl.textContent = time;
    axesGroup.appendChild(tl);
  }

  const openY = yPrice(o);
  const closeY = yPrice(c);
  const highY = yPrice(h);
  const lowY = yPrice(l);
  const topY = Math.min(openY, closeY);
  const bodyH = Math.max(2.5, Math.abs(closeY - openY));

  const wick = el('line', {
    x1: cx,
    x2: cx,
    y1: openY,
    y2: openY,
    stroke: color,
    'stroke-width': 2,
    'stroke-linecap': 'round',
    opacity: 0,
  });
  const body = el('rect', {
    x: cx - bodyW / 2,
    y: openY,
    width: bodyW,
    height: 0,
    rx: 2,
    fill: color,
    opacity: 0,
  });
  candleGroup.appendChild(wick);
  candleGroup.appendChild(body);

  const volY = yVol(vol);
  const volBar = el('rect', {
    x: cx - bodyW / 2,
    y: PLOT.volBottom,
    width: bodyW,
    height: 0,
    rx: 1.5,
    fill: color,
    opacity: 0,
  });
  volGroup.appendChild(volBar);

  ema = i === 0 ? c : ema * 0.66 + c * 0.34;
  maPoints.push(`${i === 0 ? 'M' : 'L'} ${cx.toFixed(1)} ${yPrice(ema).toFixed(1)}`);

  nodes.push({ wick, body, volBar, openY, topY, bodyH, highY, lowY, volY, volH: PLOT.volBottom - volY, up, color, o, h, l, c, vol });
});

maPath.setAttribute('d', maPoints.join(' '));
const maLength = maPath.getTotalLength();
maPath.setAttribute('stroke-dasharray', `${maLength} ${maLength}`);
maPath.setAttribute('stroke-dashoffset', String(maLength));
guideLine.setAttribute('stroke-dasharray', '4 4');

const sessionOpen = BARS[0][0];

function updateReadouts(latestIdx) {
  const idx = Math.max(0, Math.min(BARS.length - 1, latestIdx));
  const bar = nodes[idx];
  const pct = ((bar.c - sessionOpen) / sessionOpen) * 100;
  const closeY = yPrice(bar.c);

  priceEl.textContent = `$${bar.c.toFixed(2)}`;
  priceEl.style.color = bar.up ? BULL_COLOR : BEAR_COLOR;
  deltaEl.textContent = `${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`;
  deltaEl.classList.toggle('is-down', pct < 0);

  oEl.textContent = bar.o.toFixed(2);
  hEl.textContent = bar.h.toFixed(2);
  lEl.textContent = bar.l.toFixed(2);
  cEl.textContent = bar.c.toFixed(2);
  countEl.textContent = `${String(idx + 1).padStart(2, '0')} / ${BARS.length}`;

  let hi = BARS[0][1];
  let lo = BARS[0][2];
  let totalV = 0;
  for (let i = 0; i <= idx; i++) {
    if (BARS[i][1] > hi) hi = BARS[i][1];
    if (BARS[i][2] < lo) lo = BARS[i][2];
    totalV += BARS[i][4];
  }
  runHighEl.textContent = `$${hi.toFixed(2)}`;
  runLowEl.textContent = `$${lo.toFixed(2)}`;
  runVolEl.textContent = totalV >= 1000 ? `${(totalV / 1000).toFixed(2)}M` : `${totalV}K`;

  guideLine.setAttribute('y1', closeY.toFixed(1));
  guideLine.setAttribute('y2', closeY.toFixed(1));
  guideLine.setAttribute('stroke', bar.color);
  guidePill.setAttribute('y', (closeY - 11).toFixed(1));
  guidePill.setAttribute('fill', bar.color);
  guideText.setAttribute('y', (closeY + 4).toFixed(1));
  guideText.textContent = bar.c.toFixed(2);
}

const totalBuild = (BARS.length - 1) * CANDLE_STAGGER + CANDLE_DURATION;

const tl = gsap.timeline({
  repeat: -1,
  repeatDelay: REPEAT_DELAY,
  onUpdate() {
    const t = tl.time();
    const idx = Math.min(BARS.length - 1, Math.floor((t + 0.04) / CANDLE_STAGGER));
    updateReadouts(idx);
  },
});

nodes.forEach((n, i) => {
  const at = i * CANDLE_STAGGER;
  tl.fromTo(
    n.wick,
    { attr: { y1: n.openY, y2: n.openY }, opacity: 0 },
    { attr: { y1: n.highY, y2: n.lowY }, opacity: 1, duration: CANDLE_DURATION * 0.85, ease: 'power2.out' },
    at
  );
  tl.fromTo(
    n.body,
    { attr: { y: n.openY, height: 0 }, opacity: 0 },
    { attr: { y: n.topY, height: n.bodyH }, opacity: 1, duration: CANDLE_DURATION, ease: 'power3.out' },
    at + 0.03
  );
  tl.fromTo(
    n.volBar,
    { attr: { y: PLOT.volBottom, height: 0 }, opacity: 0 },
    { attr: { y: n.volY, height: n.volH }, opacity: 0.34, duration: CANDLE_DURATION, ease: 'power2.out' },
    at + 0.02
  );
});

tl.fromTo(
  maPath,
  { attr: { 'stroke-dashoffset': maLength } },
  { attr: { 'stroke-dashoffset': 0 }, duration: totalBuild, ease: 'none' },
  0
);

// Start slightly into the sequence so frame 0 already shows opening candles.
tl.time(START_TIME);
updateReadouts(Math.floor(START_TIME / CANDLE_STAGGER));

document.querySelector('[data-replay]').addEventListener('click', () => {
  tl.restart();
});

document.querySelectorAll('[data-tfs] .tf-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-tfs] .tf-btn').forEach((b) => b.classList.remove('is-active'));
    btn.classList.add('is-active');
    tl.restart();
  });
});
