/**
 * Live ticker pills with sparklines.
 *
 * Four financial metric cards stream a simulated feed: each update counts the price across,
 * re-tints the delta chip, pulses the whole pill green or red depending on direction, and
 * appends a point to the card's sparkline, whose live end-dot keeps pulsing between updates.
 * The page never fully settles — it is a running feed, not a transition.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const KEEP = 44; // points kept per sparkline
const DRIFT = 0.006; // max relative step per tick
const TICK_BASE = 850; // ms between ticks, per card (plus a per-card offset)
const COUNT_TIME = 0.5; // seconds the price takes to count across
const FLASH_TIME = 0.9; // seconds for the green/red pill pulse to fade
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const UP = '#2fbf7a';
const DOWN = '#e5484d';
const SYMBOLS = {
  BTC: { price: 67432.5, delta: 0.42 },
  ETH: { price: 3214.18, delta: -1.08 },
  SOL: { price: 148.77, delta: 2.64 },
  NVDA: { price: 121.34, delta: 0.86 },
};
// ---------------------------------------------------------------------------------------------

function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const fmt = (n) =>
  n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const cards = [...document.querySelectorAll('[data-sym]')].map((el, i) => {
  const symbol = el.getAttribute('data-sym');
  const seedRand = mulberry32(7 + i * 13);
  const meta = SYMBOLS[symbol];
  const open = meta.price / (1 + meta.delta / 100);
  const points = [open];
  let p = open;
  for (let k = 0; k < KEEP - 2; k++) {
    p *= 1 + (seedRand() - 0.48) * DRIFT * 0.7;
    points.push(p);
  }
  points.push(meta.price);
  const canvas = el.querySelector('[data-spark]');
  const card = {
    el,
    symbol,
    canvas,
    ctx: canvas.getContext('2d'),
    flash: el.querySelector('[data-flash]'),
    priceEl: el.querySelector('[data-price]'),
    deltaEl: el.querySelector('[data-delta]'),
    rangeEl: el.querySelector('[data-range]'),
    price: meta.price,
    open,
    shown: meta.price,
    points,
    dir: meta.delta >= 0 ? 'up' : 'down',
    rand: seedRand,
  };
  return card;
});

function sizeCanvas(card) {
  const w = Math.max(1, card.canvas.clientWidth);
  const h = Math.max(1, card.canvas.clientHeight);
  card.canvas.width = Math.round(w * DPR);
  card.canvas.height = Math.round(h * DPR);
  card.ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
cards.forEach(sizeCanvas);
window.addEventListener('resize', () => cards.forEach(sizeCanvas));

function drawSpark(card, now) {
  const ctx = card.ctx;
  const w = card.canvas.width / DPR;
  const h = card.canvas.height / DPR;
  const { points } = card;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = Math.max(1e-9, max - min);
  const px = (i) => (i / (points.length - 1)) * w;
  const py = (v) => 4 + (1 - (v - min) / span) * (h - 10);
  ctx.clearRect(0, 0, w, h);
  ctx.beginPath();
  points.forEach((v, i) => (i ? ctx.lineTo(px(i), py(v)) : ctx.moveTo(px(0), py(v))));
  ctx.strokeStyle = 'rgba(214, 224, 236, 0.82)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.lineTo(px(points.length - 1), h);
  ctx.lineTo(0, h);
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(122, 167, 255, 0.16)');
  grad.addColorStop(1, 'rgba(122, 167, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fill();
  const lx = px(points.length - 1);
  const ly = py(points[points.length - 1]);
  const pulse = (Math.sin(now / 300) + 1) / 2;
  const color = card.dir === 'down' ? DOWN : UP;
  ctx.beginPath();
  ctx.arc(lx, ly, 2.2 + pulse * 0.9, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(lx, ly, 4 + pulse * 3.5, 0, Math.PI * 2);
  ctx.strokeStyle = card.dir === 'down' ? `rgba(229, 72, 77, ${0.5 - pulse * 0.35})` : `rgba(47, 191, 122, ${0.5 - pulse * 0.35})`;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function refresh(card) {
  card.priceEl.textContent = fmt(card.shown);
  const pct = (card.price / card.open - 1) * 100;
  card.deltaEl.textContent = `${card.dir === 'up' ? '▲' : '▼'} ${Math.abs(pct).toFixed(2)}%`;
  card.deltaEl.className = `delta ${card.dir}`;
  const min = Math.min(...card.points);
  const max = Math.max(...card.points);
  card.rangeEl.textContent = `L ${fmt(min)} · H ${fmt(max)}`;
}

function tick(card) {
  const next = card.price * (1 + (card.rand() - 0.48) * DRIFT);
  card.dir = next >= card.price ? 'up' : 'down';
  card.price = next;
  card.points.push(next);
  if (card.points.length > KEEP) card.points.shift();
  gsap.to(card, {
    shown: next,
    duration: COUNT_TIME,
    ease: 'power2.out',
    overwrite: true,
    onUpdate: () => {
      card.priceEl.textContent = fmt(card.shown);
    },
  });
  refresh(card);
  gsap.fromTo(card.deltaEl, { scale: 0.9 }, { scale: 1, duration: 0.35, ease: 'back.out(2)' });
  card.flash.style.background = card.dir === 'down' ? 'rgba(229, 72, 77, 0.5)' : 'rgba(47, 191, 122, 0.5)';
  gsap.fromTo(card.flash, { autoAlpha: 0.26 }, { autoAlpha: 0, duration: FLASH_TIME, ease: 'power1.out', overwrite: true });
}

cards.forEach((card, i) => {
  refresh(card);
  setTimeout(() => {
    tick(card);
    setInterval(() => tick(card), TICK_BASE + i * 70);
  }, 260 + i * 230);
});

function frame(now) {
  cards.forEach((card) => drawSpark(card, now));
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

const clockEl = document.querySelector('[data-clock]');
setInterval(() => {
  clockEl.textContent = `${new Date().toISOString().slice(11, 19)} UTC`;
}, 250);
clockEl.textContent = `${new Date().toISOString().slice(11, 19)} UTC`;
