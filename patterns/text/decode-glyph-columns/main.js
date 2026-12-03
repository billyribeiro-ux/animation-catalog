/**
 * Decode glyph columns: vertical columns of cycling glyphs resolve upward row by row from
 * bottom to top into a multi-line headline. Driven purely from wall-clock timestamps so the
 * sweep stays deterministic regardless of frame rate.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PHRASES = [
  ['SUBSURFACE', 'SIGNALS OF', 'LIGHT RISE', 'FROM BELOW'],
  ['EVERY BYTE', 'RESOLVES A', 'COLUMN ONE', 'ROW HIGHER'],
];
const GLYPHS = '░▒▓◈◇◆⟐△▽✕+÷≡∆ΩΨ0123456789ABCDEF';
const ROW_STEP = 1.18; // seconds between each row locking bottom to top
const COL_STAGGER = 0.28; // max wave spread across columns within one row
const FRONTIER_WINDOW = 0.34; // seconds a cell highlights brightly before snapping into place
const HOLD = 0.75; // seconds the completed headline stays locked before next cycle
const GLYPH_HZ = 14; // glyph replacements per second in unlocked cells
const WARMUP = 0.65; // seconds pre-elapsed on open so bottom row is immediately mid-resolve
// ---------------------------------------------------------------------------------------------

const ROWS = PHRASES[0].length;
const COLS = PHRASES[0][0].length;
const SWEEP_END = 0.2 + (ROWS - 1) * ROW_STEP + COL_STAGGER + FRONTIER_WINDOW;
const CYCLE = SWEEP_END + HOLD;

const colHeaders = document.querySelector('[data-col-headers]');
const matrixEl = document.querySelector('[data-matrix]');
const lockedEl = document.querySelector('[data-locked]');
const phraseEl = document.querySelector('[data-phrase]');
const barEl = document.querySelector('[data-bar]');
const pctEl = document.querySelector('[data-pct]');

// Build column headers and row/cell grid once.
colHeaders.innerHTML =
  '<span>STRATUM</span>' +
  Array.from({ length: COLS }, (_, c) => `<span>C${String(c + 1).padStart(2, '0')}</span>`).join('');

const rows = [];
const cells = [];

for (let r = 0; r < ROWS; r++) {
  const rowEl = document.createElement('div');
  rowEl.className = 'row';

  const tag = document.createElement('div');
  tag.className = 'row-tag';
  const rowFromBottom = ROWS - 1 - r;
  tag.innerHTML = `<span class="arrow">↑</span><span>R0${rowFromBottom + 1}</span>`;
  rowEl.appendChild(tag);

  const rowCells = [];
  for (let c = 0; c < COLS; c++) {
    const cellEl = document.createElement('div');
    cellEl.className = 'cell';
    rowEl.appendChild(cellEl);
    // Subtle wave offset across columns so adjacent columns climb together organically.
    const wave = (Math.sin(c * 0.78 - 0.6) * 0.5 + 0.5) * COL_STAGGER;
    const lockAt = 0.2 + rowFromBottom * ROW_STEP + wave + FRONTIER_WINDOW;
    const item = { el: cellEl, r, c, lockAt, frontierAt: lockAt - FRONTIER_WINDOW };
    rowCells.push(item);
    cells.push(item);
  }

  matrixEl.appendChild(rowEl);
  rows.push({ el: rowEl, cells: rowCells });
}

function glyphAt(col, row, tick) {
  // Deterministic vertical stream: glyphs drift upward through each column.
  const index = Math.abs((col * 17 + (tick + row) * 7 + row * 13) % GLYPHS.length);
  return GLYPHS[index];
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const startMs = performance.now();

function render(elapsed) {
  const t = elapsed + WARMUP;
  const cycleIndex = Math.floor(t / CYCLE);
  const local = t % CYCLE;
  const phrase = PHRASES[cycleIndex % PHRASES.length];
  const tick = Math.floor(t * GLYPH_HZ);

  let lockedCount = 0;

  for (let r = 0; r < ROWS; r++) {
    const line = phrase[r];
    let rowLocked = 0;
    let rowActive = false;

    for (let c = 0; c < COLS; c++) {
      const cell = rows[r].cells[c];
      const target = line[c] || ' ';
      const isLocked = reduced || local >= cell.lockAt;

      if (isLocked) {
        lockedCount++;
        rowLocked++;
        cell.el.dataset.state = target === ' ' ? 'space' : 'locked';
        cell.el.textContent = target;
      } else if (local >= cell.frontierAt) {
        rowActive = true;
        cell.el.dataset.state = 'frontier';
        cell.el.textContent = glyphAt(c, r, tick + 3);
      } else {
        cell.el.dataset.state = 'scramble';
        cell.el.textContent = glyphAt(c, r, tick);
      }
    }

    rows[r].el.classList.toggle('is-locked', rowLocked === COLS);
    rows[r].el.classList.toggle('is-active', rowActive && rowLocked < COLS);
  }

  const ratio = lockedCount / cells.length;
  lockedEl.textContent = `${String(lockedCount).padStart(2, '0')} / ${cells.length}`;
  phraseEl.textContent = String((cycleIndex % PHRASES.length) + 1).padStart(2, '0');
  barEl.style.transform = `scaleX(${ratio.toFixed(4)})`;
  pctEl.textContent = `${String(Math.round(ratio * 100)).padStart(2, '0')}%`;
}

// Render initial frame synchronously before first animation callback.
render(0);

if (!reduced) {
  function frame(now) {
    render((now - startMs) / 1000);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
