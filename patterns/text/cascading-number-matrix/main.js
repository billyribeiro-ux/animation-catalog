/**
 * Cascading number matrix: a 6x4 board of tabular numerals where values tick to fresh targets
 * in a diagonal ripple — cell (row, col) updates when its (row + col) wavefront arrives —
 * while a change chip and a background flash mark each cell briefly.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WAVE_INTERVAL = 2.6; // seconds between diagonal update waves
const RIPPLE_STEP = 0.16; // seconds added per unit of (row + col) along the diagonal
const TICK_DURATION = 0.7; // seconds a value takes to count to its new target
const FLASH_HOLD = 0.9; // seconds the update flash and change chip stay visible
const BASE_VALUE = 800; // starting magnitude of cell values
const MAX_JUMP = 42; // largest absolute change per tick
// ---------------------------------------------------------------------------------------------

const matrixEl = document.querySelector('[data-matrix]');
const clockEl = document.querySelector('[data-clock]');

const SYMBOLS = ['AX', 'BR', 'CN', 'DL', 'EM', 'FA', 'GR', 'HL', 'IX', 'JM', 'KA', 'LV', 'MN', 'OP', 'PR', 'QT', 'RS', 'SV', 'TW', 'UZ', 'VE', 'WY', 'XA', 'ZN'];

const COLS = 6;
const ROWS = 4;
const cells = [];
let seed = 20260;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

for (let row = 0; row < ROWS; row++) {
  for (let col = 0; col < COLS; col++) {
    const index = row * COLS + col;
    const el = document.createElement('div');
    el.className = 'cell';
    el.innerHTML = '<span class="flash"></span><span class="sym"></span><span class="val">0.00</span><span class="chg"></span>';
    matrixEl.appendChild(el);

    cells.push({
      el,
      valEl: el.querySelector('.val'),
      chgEl: el.querySelector('.chg'),
      flashEl: el.querySelector('.flash'),
      symEl: el.querySelector('.sym'),
      row,
      col,
      value: BASE_VALUE * (0.6 + random() * 0.9),
      from: 0,
      target: 0,
      tickStart: -1,
      flashStart: -1,
      dir: 1,
      nextAt: 0,
      label: `${SYMBOLS[index % SYMBOLS.length]}-${String(index + 11).padStart(2, '0')}`,
    });
  }
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const startTime = performance.now();
let waveIndex = 0;

function scheduleWave(at) {
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    cell.nextAt = at + (cell.row + cell.col) * RIPPLE_STEP * 1000;
  }
}

function beginTick(cell, now) {
  const drift = (random() - 0.42) * 2 * MAX_JUMP;
  cell.dir = drift >= 0 ? 1 : -1;
  cell.from = cell.value;
  cell.target = Math.max(120, cell.value + drift);
  cell.tickStart = now;
  cell.flashStart = now;
  cell.chgEl.textContent = `${cell.dir > 0 ? '+' : '-'}${Math.abs(drift).toFixed(2)}`;
  cell.chgEl.className = `chg ${cell.dir > 0 ? 'up' : 'down'}`;
  cell.flashEl.style.background = cell.dir > 0 ? 'rgba(230, 180, 85, 0.13)' : 'rgba(111, 194, 208, 0.12)';
}

const easeOutCubic = (t) => 1 - (1 - t) ** 3;

function render(now) {
  const elapsedSec = (now - startTime) / 1000;

  const waveSlot = Math.floor(elapsedSec / WAVE_INTERVAL);
  if (waveSlot !== waveIndex) {
    waveIndex = waveSlot;
    scheduleWave(startTime + waveSlot * WAVE_INTERVAL * 1000);
  }

  const h = String(Math.floor(elapsedSec / 3600) % 24).padStart(2, '0');
  const m = String(Math.floor(elapsedSec / 60) % 60).padStart(2, '0');
  const s = String(Math.floor(elapsedSec) % 60).padStart(2, '0');
  clockEl.textContent = `${h}:${m}:${s}`;

  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];

    if (cell.tickStart < 0 && !reduced && now >= cell.nextAt) {
      beginTick(cell, now);
    }

    if (cell.tickStart >= 0) {
      const t = Math.min(1, (now - cell.tickStart) / (TICK_DURATION * 1000));
      cell.value = cell.from + (cell.target - cell.from) * easeOutCubic(t);
      cell.valEl.textContent = cell.value.toFixed(2);
      if (t >= 1) {
        cell.tickStart = -1;
        cell.value = cell.target;
      }
    }

    if (cell.flashStart >= 0) {
      const age = (now - cell.flashStart) / (FLASH_HOLD * 1000);
      if (age >= 1) {
        cell.flashStart = -1;
        cell.flashEl.style.opacity = '0';
        cell.chgEl.style.opacity = '0';
      } else {
        cell.flashEl.style.opacity = (0.5 * (1 - age)).toFixed(3);
        cell.chgEl.style.opacity = (age < 0.15 ? age / 0.15 : 1 - (age - 0.15) / 0.85).toFixed(3);
      }
    }
  }
}

// Warm start: give every cell an initial printed value so the board is never blank.
for (let i = 0; i < cells.length; i++) {
  cells[i].valEl.textContent = cells[i].value.toFixed(2);
  cells[i].symEl.textContent = cells[i].label;
}
scheduleWave(startTime + 600);

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
