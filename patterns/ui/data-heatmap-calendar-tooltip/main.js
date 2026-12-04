/**
 * Contribution heatmap with a crisp tooltip.
 *
 * A 26-week deploy grid tracks the pointer: the cell under it lifts out of the grid with a
 * ring highlight while a dark tooltip glides in above it showing the exact date and count,
 * flipping below near the top edge. Cells are hit-tested from the pointer position, so the
 * grid reads like one continuous surface rather than 182 hover targets.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 26; // weeks
const ROWS = 7; // days
const CELL = 17; // px
const GAP = 3; // px
const STEP = CELL + GAP;
const END = new Date(2026, 11, 3); // fixed end date so the grid is deterministic
const LEVEL_COLORS = ['#e4e8df', '#c4e3b6', '#8fcd7f', '#55ac52', '#2c8039'];
const WEEKDAY = [0.35, 0.9, 1, 0.95, 0.8, 0.55, 0.2]; // deploy rhythm, Sun..Sat
const TIP_TIME = 0.22; // seconds for the tooltip to glide to a cell
// ---------------------------------------------------------------------------------------------

const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const heatmap = document.querySelector('[data-heatmap]');
const monthsEl = document.querySelector('[data-months]');
const daysEl = document.querySelector('[data-days]');
const tip = document.querySelector('[data-tip]');
const tipDate = tip.querySelector('[data-tip-date]');
const tipCount = tip.querySelector('[data-tip-count]');
const totalEl = document.querySelector('[data-total]');

// A tiny seeded PRNG so the grid is identical on every load.
function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(11);

const dateAt = (col, row) => new Date(END.getTime() - ((COLS - 1 - col) * 7 + (ROWS - 1 - row)) * 864e5);

// Build the cells and their counts.
const cells = [];
const counts = [];
for (let col = 0; col < COLS; col++) {
  for (let row = 0; row < ROWS; row++) {
    const date = dateAt(col, row);
    let n = Math.round(Math.pow(rand(), 1.6) * 14 * WEEKDAY[date.getDay()]);
    if (rand() < 0.045) n += Math.round(4 + rand() * 8);
    n = Math.max(0, Math.min(16, n));
    const level = n === 0 ? 0 : n <= 3 ? 1 : n <= 6 ? 2 : n <= 10 ? 3 : 4;
    const cell = document.createElement('div');
    cell.className = 'cell';
    cell.style.background = LEVEL_COLORS[level];
    heatmap.appendChild(cell);
    cells.push(cell);
    counts.push(n);
  }
}
totalEl.textContent = counts.reduce((sum, n) => sum + n, 0).toLocaleString('en-US');

// Month labels: one per column where the month changes.
let lastMonth = -1;
for (let col = 0; col < COLS; col++) {
  const d = dateAt(col, 0);
  if (d.getMonth() !== lastMonth) {
    lastMonth = d.getMonth();
    const span = document.createElement('span');
    span.textContent = MONTH_SHORT[d.getMonth()];
    span.style.left = col * STEP + 'px';
    monthsEl.appendChild(span);
  }
}

// Weekday labels on Mon / Wed / Fri rows.
for (let row = 0; row < ROWS; row++) {
  const d = dateAt(COLS - 1, row);
  const wd = d.getDay();
  if (wd === 1 || wd === 3 || wd === 5) {
    const span = document.createElement('span');
    span.textContent = DAY_SHORT[wd];
    span.style.top = row * STEP + CELL / 2 - 5 + 'px';
    daysEl.appendChild(span);
  }
}

let hotIndex = -1;

function show(col, row) {
  const index = row * COLS + col;
  if (index === hotIndex) return;
  if (hotIndex !== -1) cells[hotIndex].classList.remove('hot');
  hotIndex = index;
  cells[index].classList.add('hot');
  const n = counts[index];
  const d = dateAt(col, row);
  tipDate.textContent = `${DAY_SHORT[d.getDay()]}, ${MONTH_SHORT[d.getMonth()]} ${d.getDate()}`;
  tipCount.textContent = n > 0 ? `${n} ${n === 1 ? 'deploy' : 'deploys'}` : 'No deploys';
  const below = row < 2;
  const half = 84;
  const x = Math.min(Math.max(col * STEP + CELL / 2, half), COLS * STEP - GAP - half);
  tip.classList.toggle('below', below);
  gsap.to(tip, {
    x,
    y: below ? row * STEP + CELL + 10 : row * STEP - 10,
    xPercent: -50,
    yPercent: below ? 0 : -100,
    autoAlpha: 1,
    duration: TIP_TIME,
    ease: 'power3.out',
    overwrite: true,
  });
}

function clear() {
  if (hotIndex !== -1) cells[hotIndex].classList.remove('hot');
  hotIndex = -1;
  gsap.to(tip, { autoAlpha: 0, duration: 0.2, overwrite: true });
}

heatmap.addEventListener('pointermove', (event) => {
  const box = heatmap.getBoundingClientRect();
  const col = Math.floor((event.clientX - box.left) / STEP);
  const row = Math.floor((event.clientY - box.top) / STEP);
  if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return;
  show(col, row);
});
heatmap.addEventListener('pointerleave', clear);
