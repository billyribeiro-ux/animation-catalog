/**
 * Heatmap cells popping in.
 *
 * A 7x26 observability matrix fills recessed slots with springy scale-overshoot tiles driven
 * by GSAP's 2D grid stagger. Switching wave origins replays the cascade from the top-left
 * corner, the center or the outer edges.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ROWS = 7; // weekday rows in the heatmap grid
const COLS = 26; // weekly columns across the 6-month window
const WAVE_DURATION = 2.25; // total stagger span in seconds across the whole grid
const POP_DURATION = 0.56; // seconds for an individual cell to spring open
const POP_EASE = 'back.out(2.1)'; // overshoot curve that gives each tile its tactile pop
const HOLD = 2.4; // seconds the completed heatmap stays on screen before replaying
const WARMUP = 0.34; // seconds already elapsed on load so the first frame shows the active wave
// ---------------------------------------------------------------------------------------------

const heatmap = document.querySelector('[data-heatmap]');
const monthsEl = document.querySelector('[data-months]');
const settledEl = document.querySelector('[data-settled]');
const inspector = document.querySelector('[data-inspector]');
const originBtns = [...document.querySelectorAll('[data-origin]')];

const MONTH_LABELS = [
  [1, 'Jan'],
  [5, 'Feb'],
  [10, 'Mar'],
  [14, 'Apr'],
  [18, 'May'],
  [23, 'Jun'],
];
MONTH_LABELS.forEach(([col, label]) => {
  const span = document.createElement('span');
  span.textContent = label;
  span.style.gridColumn = `${col} / span 4`;
  monthsEl.appendChild(span);
});

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const TOTAL = ROWS * COLS;

// Deterministic intensity field with realistic weekday load bands and two traffic surges.
function cellMetrics(row, col) {
  const weekdayBias = row < 5 ? 0.58 : 0.18;
  const surgeA = Math.exp(-(((col - 8) / 3.4) ** 2) - (((row - 2.3) / 2.2) ** 2)) * 0.85;
  const surgeB = Math.exp(-(((col - 18.5) / 3.8) ** 2) - (((row - 2.8) / 2.5) ** 2)) * 0.98;
  const wave = (Math.sin(col * 0.63 + row * 1.17) * 0.5 + 0.5) * 0.34;
  const jitter = ((Math.sin(col * 12.9898 + row * 78.233) * 43758.5453) % 1 + 1) % 1;
  const score = Math.min(1, weekdayBias * 0.52 + surgeA + surgeB + wave * 0.5 + jitter * 0.16);
  const level = Math.min(5, Math.floor(score * 5.95));
  const rps = Math.round((4.2 + score * 44.0) * 10) / 10;
  return { level, rps };
}

const cells = [];
for (let row = 0; row < ROWS; row++) {
  for (let col = 0; col < COLS; col++) {
    const { level, rps } = cellMetrics(row, col);
    const slot = document.createElement('div');
    slot.className = 'slot';
    const cell = document.createElement('div');
    cell.className = 'cell';
    cell.dataset.level = String(level);
    cell.dataset.day = DAY_NAMES[row];
    cell.dataset.week = String(col + 1).padStart(2, '0');
    cell.dataset.rps = rps.toFixed(1);
    slot.appendChild(cell);
    heatmap.appendChild(slot);
    cells.push(cell);
  }
}

heatmap.addEventListener('pointerover', (e) => {
  const cell = e.target.closest('.cell');
  if (!cell) return;
  inspector.innerHTML = `Week ${cell.dataset.week} · ${cell.dataset.day} · <strong>${cell.dataset.rps}k req/s</strong>`;
  gsap.to(cell, { scale: 1.24, duration: 0.2, ease: 'power2.out', overwrite: 'auto' });
});

heatmap.addEventListener('pointerout', (e) => {
  const cell = e.target.closest('.cell');
  if (!cell) return;
  gsap.to(cell, { scale: 1, duration: 0.26, ease: 'power2.out', overwrite: 'auto' });
});

let timeline = null;

function playWave(origin = 'start', warmup = 0) {
  if (timeline) timeline.kill();
  gsap.set(cells, { scale: 0, opacity: 0 });
  settledEl.textContent = `0 / ${TOTAL}`;

  const counter = { n: 0 };
  const settleEnd = WAVE_DURATION + POP_DURATION * 0.65;

  timeline = gsap.timeline({ repeat: -1, repeatDelay: 0.35 });
  timeline
    .to(
      cells,
      {
        scale: 1,
        opacity: 1,
        duration: POP_DURATION,
        ease: POP_EASE,
        stagger: {
          amount: WAVE_DURATION,
          grid: [ROWS, COLS],
          from: origin,
        },
      },
      0,
    )
    .to(
      counter,
      {
        n: TOTAL,
        duration: settleEnd,
        ease: 'none',
        onUpdate() {
          settledEl.textContent = `${Math.round(counter.n)} / ${TOTAL}`;
        },
      },
      0,
    )
    .to(
      cells,
      {
        scale: 0,
        opacity: 0,
        duration: 0.38,
        ease: 'power2.in',
        stagger: { amount: 0.42, grid: [ROWS, COLS], from: origin },
      },
      settleEnd + HOLD,
    );

  if (warmup > 0) timeline.seek(warmup);
}

originBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    originBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
    playWave(btn.dataset.origin, 0);
  });
});

playWave('start', WARMUP);
