/**
 * Currency ticker. The two decimal places are odometer wheels that roll forward to every
 * new price while the dollar figure steps, so the quote visibly "ticks". A seeded random
 * walk drives the price; the sparkline, the day change and the high/low readouts follow it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const START = 24.18; // first quoted price
const OPEN = 23.86; // session open, the reference for the day change
const TICK = 0.75; // seconds between quotes
const STEP = 0.06; // largest move per quote
const DRIFT = 0.25; // share of moves that favour the upside
const ROLL_MS = 0.45; // seconds a cent wheel takes to roll
const MIN = 23.55; // floor of the walk
const MAX = 24.85; // ceiling of the walk
const SPARK_POINTS = 44; // prices kept in the sparkline
// -----------------------------------------------------------------------------------------------

class Wheel {
  constructor(host) {
    this.el = host;
    this.strip = document.createElement('span');
    this.strip.className = 'strip';
    this.strip.innerHTML = Array.from({ length: 20 }, (_, i) => `<b>${i % 10}</b>`).join('');
    this.el.appendChild(this.strip);
    this.pos = 0;
  }
  show(digit) {
    this.pos = digit;
    gsap.set(this.strip, { yPercent: -digit * 5 });
  }
  rollTo(digit) {
    // wheels only travel forward, wrapping through zero like a mechanical odometer
    const delta = (digit - (Math.round(this.pos) % 10) + 10) % 10;
    if (!delta) return;
    this.pos += delta;
    gsap.to(this.strip, {
      yPercent: -this.pos * 5,
      duration: ROLL_MS,
      ease: 'power2.out',
      onComplete: () => {
        this.pos %= 10;
        gsap.set(this.strip, { yPercent: -this.pos * 5 });
      },
    });
  }
}

const priceEl = document.querySelector('[data-price]');
const dollarsEl = document.querySelector('[data-dollars]');
const deltaEl = document.querySelector('[data-delta]');
const changeEl = document.querySelector('[data-change]');
const pctEl = document.querySelector('[data-pct]');
const highEl = document.querySelector('[data-high]');
const lowEl = document.querySelector('[data-low]');
const line = document.querySelector('[data-line]');
const baseline = document.querySelector('[data-base]');
const wheels = [...document.querySelectorAll('[data-cent]')].map((el) => new Wheel(el));

let seed = 41;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const clamp = (v) => Math.min(MAX, Math.max(MIN, v));

let price = START;
let high = START;
let low = START;
const history = [];

// Seed the sparkline with a gentle walk so it has shape on load.
for (let i = 0; i < SPARK_POINTS; i++) {
  price = clamp(price + (rnd() * 2 - 1) * STEP);
  history.push(price);
}
price = history[history.length - 1];

function drawSpark() {
  const lo = Math.min(...history);
  const hi = Math.max(...history);
  const span = Math.max(0.03, hi - lo);
  const top = 10;
  const height = 54;
  const pts = history
    .map((p, i) => `${((i / (history.length - 1)) * 300).toFixed(1)},${(top + (1 - (p - lo) / span) * height).toFixed(1)}`)
    .join(' ');
  line.setAttribute('points', pts);
  const openY = (top + (1 - (OPEN - lo) / span) * height).toFixed(1);
  baseline.setAttribute('y1', openY);
  baseline.setAttribute('y2', openY);
}

function stats(flash) {
  const chg = price - OPEN;
  const up = chg >= 0;
  changeEl.textContent = `${up ? '+' : '−'}${Math.abs(chg).toFixed(2)}`;
  pctEl.textContent = `${up ? '+' : '−'}${Math.abs((chg / OPEN) * 100).toFixed(2)}%`;
  deltaEl.classList.toggle('up', up);
  deltaEl.classList.toggle('down', !up);
  high = Math.max(high, price);
  low = Math.min(low, price);
  highEl.textContent = high.toFixed(2);
  lowEl.textContent = low.toFixed(2);
  if (flash) {
    gsap.fromTo(priceEl, { color: up ? '#c2ffdd' : '#ffd6cf' }, { color: '#eafbee', duration: 0.6, ease: 'power2.out' });
  }
}

function quote() {
  let move = (rnd() * 2 - 1) * STEP;
  if (rnd() < DRIFT) move = Math.abs(move);
  price = clamp(price + move);
  const digits = String(Math.round(price * 100) % 100).padStart(2, '0');
  wheels[0].rollTo(Number(digits[0]));
  wheels[1].rollTo(Number(digits[1]));
  const dollars = String(Math.floor(price));
  if (dollarsEl.textContent !== dollars) {
    dollarsEl.textContent = dollars;
    gsap.fromTo(dollarsEl, { yPercent: 24, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.4, ease: 'power2.out' });
  }
  stats(true);
  history.push(price);
  if (history.length > SPARK_POINTS) history.shift();
  drawSpark();
}

// Initial paint, without rolls.
const initial = String(Math.round(price * 100) % 100).padStart(2, '0');
wheels[0].show(Number(initial[0]));
wheels[1].show(Number(initial[1]));
dollarsEl.textContent = String(Math.floor(price));
stats(false);
drawSpark();

setInterval(quote, TICK * 1000);
