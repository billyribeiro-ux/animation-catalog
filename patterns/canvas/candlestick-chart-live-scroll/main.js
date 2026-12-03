/**
 * Live candlestick chart. A seeded random walk pre-fills the tape so the chart is full
 * on its first frame, then price keeps ticking with damped momentum; every CANDLE_SEC
 * the working candle closes, the whole series slides one slot left, and a smoothed
 * moving-average line rides along. The y scale eases to fit, so the chart breathes as
 * volatility comes and goes.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CANDLE_SEC = 1.4;  // s per candle
const MAX_CANDLES = 80;  // tape length kept in memory
const VISIBLE = 46;      // candles on screen
const MA_WINDOW = 8;     // candles in the moving average
const MEAN = 164;        // price the walk is pulled back toward
// ---------------------------------------------------------------------------------------------

let seed = 20260312;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const candles = [];
let price = MEAN - 0.6;
for (let i = 0; i < MAX_CANDLES; i++) {
  const o = price;
  let hi = o;
  let lo = o;
  for (let k = 0; k < 5; k++) {
    price += (rnd() - 0.5) * 1.1 + (MEAN - price) * 0.01;
    hi = Math.max(hi, price);
    lo = Math.min(lo, price);
  }
  candles.push({ o, h: hi, l: lo, c: price, v: 18 + rnd() * 50 + Math.abs(price - o) * 26 });
}
let vel = 0;
let candleT = 0;
let syTop = 0;
let syBot = 1;
let scaleReady = false;
let lastNow = 0;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let gx0 = 0;
let gx1 = 0;
let gy0 = 0;
let gy1 = 0;
let volH = 54;

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  gx0 = W >= 860 ? W * 0.4 : 44;
  gx1 = W - 100;
  gy0 = W >= 860 ? 92 : 226;
  gy1 = H - 56;
}

const pad2 = (n) => String(n).padStart(2, '0');

function update(dt) {
  candleT += dt;
  vel += ((rnd() - 0.5) * 7 - vel * 0.9) * dt;
  price += vel * dt + (MEAN - price) * 0.02 * dt;
  const cur = candles[candles.length - 1];
  cur.c = price;
  if (price > cur.h) cur.h = price;
  if (price < cur.l) cur.l = price;
  cur.v += Math.abs(vel) * dt * 5 + dt * 4;
  if (candleT >= CANDLE_SEC) {
    candleT -= CANDLE_SEC;
    candles.push({ o: price, h: price, l: price, c: price, v: 14 + rnd() * 30 });
    if (candles.length > MAX_CANDLES) candles.shift();
  }
}

function render(nowMs) {
  const t = nowMs / 1000;
  const dt = Math.min(0.1, (nowMs - lastNow) / 1000 || 0.016);
  lastNow = nowMs;
  update(dt);

  ctx.fillStyle = '#0b1017';
  ctx.fillRect(0, 0, W, H);

  // Visible slice and the eased y scale.
  const n = candles.length;
  const first = Math.max(0, n - VISIBLE);
  let lo = Infinity;
  let hi = -Infinity;
  let vmax = 0;
  for (let i = first; i < n; i++) {
    const c = candles[i];
    if (c.l < lo) lo = c.l;
    if (c.h > hi) hi = c.h;
    if (c.v > vmax) vmax = c.v;
  }
  const pad = (hi - lo) * 0.14 + 0.4;
  const tTop = hi + pad;
  const tBot = lo - pad;
  if (!scaleReady) {
    syTop = tTop;
    syBot = tBot;
    scaleReady = true;
  }
  const ease = Math.min(1, dt * 2.6);
  syTop += (tTop - syTop) * ease;
  syBot += (tBot - syBot) * ease;
  const priceBot = gy1 - volH - 10;
  const py = (p) => gy0 + ((syBot - p) / (syBot - syTop)) * (priceBot - gy0);
  const cw = (gx1 - gx0) / VISIBLE;
  const phase = candleT / CANDLE_SEC;
  const xc = (i) => gx1 - cw * 0.5 - (n - 1 - i) * cw - phase * cw;
  const bw = cw * 0.62;

  // Horizontal price grid with nice steps and axis labels.
  const raw = (syBot - syTop) / 5;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / mag;
  const step = (norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10) * mag;
  ctx.font = '500 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (let p = Math.ceil(syBot / step) * step; p <= syTop; p += step) {
    const y = py(p);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(gx0, y);
    ctx.lineTo(gx1, y);
    ctx.stroke();
    ctx.fillStyle = '#78859a';
    ctx.fillText(p.toFixed(step < 1 ? 1 : 0), gx1 + 10, y);
  }

  // Vertical time grid, sliding with the tape.
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
  ctx.beginPath();
  for (let s2 = 0; s2 < VISIBLE; s2 += 8) {
    const x = gx1 - cw * 0.5 - s2 * cw - phase * cw;
    ctx.moveTo(x, gy0);
    ctx.lineTo(x, priceBot);
  }
  ctx.stroke();

  // Volume bars along the bottom.
  for (let i = first; i < n; i++) {
    const c = candles[i];
    const x = xc(i);
    const vh = (c.v / vmax) * (volH - 10);
    ctx.fillStyle = c.c >= c.o ? 'rgba(49, 209, 134, 0.3)' : 'rgba(255, 93, 93, 0.3)';
    ctx.fillRect(x - bw / 2, gy1 - vh, bw, vh);
  }
  ctx.fillStyle = 'rgba(148, 163, 184, 0.15)';
  ctx.fillRect(gx0, gy1 + 0.5, gx1 - gx0, 1);

  // Candles: wick then body.
  for (let i = first; i < n; i++) {
    const c = candles[i];
    const x = xc(i);
    const up = c.c >= c.o;
    const col = up ? '#31d186' : '#ff5d5d';
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, py(c.h));
    ctx.lineTo(x, py(c.l));
    ctx.stroke();
    const yo = py(c.o);
    const yc = py(c.c);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.roundRect(x - bw / 2, Math.min(yo, yc), bw, Math.max(1.6, Math.abs(yc - yo)), 1.5);
    ctx.fill();
  }

  // Moving average, smoothed through segment midpoints.
  ctx.strokeStyle = 'rgba(255, 180, 84, 0.95)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  let started = false;
  let prevX = 0;
  let prevY = 0;
  for (let i = first; i < n; i++) {
    if (i < MA_WINDOW) continue;
    let sum = 0;
    for (let k = i - MA_WINDOW + 1; k <= i; k++) sum += candles[k].c;
    const x = xc(i);
    const y = py(sum / MA_WINDOW);
    if (!started) {
      ctx.moveTo(x, y);
      started = true;
    } else {
      ctx.quadraticCurveTo(prevX, prevY, (prevX + x) / 2, (prevY + y) / 2);
    }
    prevX = x;
    prevY = y;
  }
  ctx.lineTo(prevX, prevY);
  ctx.stroke();

  // Last price: dashed rule and a pill on the axis.
  const cur = candles[n - 1];
  const up = cur.c >= cur.o;
  const dirCol = up ? '#31d186' : '#ff5d5d';
  const yl = py(cur.c);
  ctx.setLineDash([6, 5]);
  ctx.strokeStyle = dirCol;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(gx0, yl);
  ctx.lineTo(gx1, yl);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.roundRect(gx1 + 6, yl - 11, 82, 22, 4);
  ctx.fillStyle = dirCol;
  ctx.fill();
  ctx.fillStyle = '#081010';
  ctx.font = '700 12px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(cur.c.toFixed(2), gx1 + 47, yl + 0.5);

  // Terminal header row.
  const ref = candles[first].o;
  const chg = cur.c - ref;
  const pct = (chg / ref) * 100;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.globalAlpha = (t % 1.8) < 1 ? 1 : 0.35;
  ctx.fillStyle = '#31d186';
  ctx.beginPath();
  ctx.arc(gx0 + 5, 40, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#dfe6ee';
  ctx.font = '700 14px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('NVAX', gx0 + 18, 45);
  ctx.fillText(cur.c.toFixed(2), gx0 + 76, 45);
  ctx.fillStyle = up ? '#31d186' : '#ff5d5d';
  ctx.font = '500 13px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`${up ? '+' : ''}${chg.toFixed(2)} (${up ? '+' : ''}${pct.toFixed(2)}%)`, gx0 + 148, 45);
  ctx.fillStyle = '#78859a';
  ctx.font = '500 12px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`O ${cur.o.toFixed(2)}   H ${cur.h.toFixed(2)}   L ${cur.l.toFixed(2)}   C ${cur.c.toFixed(2)}`, gx0 + 18, 66);
  const secs = (7 * 3600 + 32 * 60 + 12 + Math.floor(t)) % 86400;
  ctx.textAlign = 'right';
  ctx.fillText(`${pad2(Math.floor(secs / 3600))}:${pad2(Math.floor((secs % 3600) / 60))}:${pad2(secs % 60)} · LSE · 1M`, gx1, 45);
  ctx.textAlign = 'left';
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
