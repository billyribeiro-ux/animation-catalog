/**
 * Stock ticker. A tape of quote cells drifts horizontally forever (two identical groups, one
 * linear loop), while a clock ticks one symbol at a time: the price updates in place and the
 * cell flashes green or red for the direction of the move.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPEED = 70; // px per second of tape drift
const TICK = 0.9; // seconds between price updates
const VOLATILITY = 1.4; // size of one tick as a percent of the price
const UP = '#3ddc97';
const DOWN = '#ff6b6b';
// ---------------------------------------------------------------------------------------------

const QUOTES = [
  ['AAPL', 232.15], ['NVDA', 178.32], ['MSFT', 497.41], ['AMZN', 242.83],
  ['META', 668.9], ['TSLA', 421.7], ['GOOG', 214.55], ['AMD', 196.24],
  ['NFLX', 1088.4], ['JPM', 292.18], ['XOM', 118.63], ['DIS', 121.44],
];

const state = QUOTES.map(([sym, price]) => ({
  sym,
  price,
  day: (Math.random() - 0.45) * 3, // percent change since the open
}));

const flow = document.querySelector('[data-flow]');
const group = document.querySelector('[data-group]');

const fmt = (value) =>
  value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Build one group of cells; both copies are patched through the refs table below.
state.forEach((quote) => {
  const cell = document.createElement('div');
  cell.className = 'quote';
  cell.innerHTML = `<span class="sym">${quote.sym}</span><span class="px"></span><span class="chg"></span>`;
  group.appendChild(cell);
});
const clone = group.cloneNode(true);
clone.setAttribute('aria-hidden', 'true');
flow.appendChild(clone);

// Quote i lives at cells[i] and cells[i + N]; keep a ref to both copies of each.
const cells = [...document.querySelectorAll('.quote')];
const refs = state.map((quote, index) => {
  const pair = [cells[index], cells[index + state.length]].map((cell) => ({
    cell,
    px: cell.querySelector('.px'),
    chg: cell.querySelector('.chg'),
  }));
  pair.forEach(({ px, chg }) => {
    px.textContent = fmt(quote.price);
    chg.textContent = `${quote.day >= 0 ? '▲' : '▼'} ${Math.abs(quote.day).toFixed(2)}%`;
    chg.classList.add(quote.day >= 0 ? 'up' : 'down');
  });
  return pair;
});

// One symbol ticks at a time; both of its copies update and flash.
let tickIndex = 0;
function tick() {
  const index = tickIndex % state.length;
  tickIndex += 1;
  const quote = state[index];
  const step = (Math.random() - 0.47) * VOLATILITY;
  quote.price *= 1 + step / 100;
  quote.day += step;
  const up = step >= 0;
  const flash = up ? 'rgba(61, 220, 151, 0.18)' : 'rgba(255, 107, 107, 0.18)';
  refs[index].forEach(({ cell, px, chg }) => {
    px.textContent = fmt(quote.price);
    chg.textContent = `${quote.day >= 0 ? '▲' : '▼'} ${Math.abs(quote.day).toFixed(2)}%`;
    chg.classList.toggle('up', quote.day >= 0);
    chg.classList.toggle('down', quote.day < 0);
    gsap.fromTo(
      cell,
      { backgroundColor: flash },
      { backgroundColor: 'rgba(16, 20, 27, 0)', duration: 0.7, ease: 'power2.out', overwrite: true }
    );
  });
}

// The drift: wall-clock integration with wrap at one group width.
const groupWidth = { value: 1 };
const measure = () => {
  groupWidth.value = Math.max(1, group.offsetWidth);
};
measure();
document.fonts.ready.then(measure);
window.addEventListener('resize', measure);

let x = 0;
let elapsed = 0;
let last = performance.now();

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  x -= SPEED * dt;
  if (x <= -groupWidth.value) x += groupWidth.value;
  flow.style.transform = `translate3d(${x}px, 0, 0)`;
  elapsed += dt;
  if (elapsed >= TICK) {
    elapsed %= TICK;
    tick();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
