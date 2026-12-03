/**
 * Decode hex lock left to right: hexadecimal nibbles cycle across 0-F and commit left to right
 * behind a moving verification scan head. Purely timestamp-driven with GSAP easing for the
 * micro-snap when each digit locks.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DIGESTS = [
  { id: 'BLK-01', rows: ['7A4F9C2EB108D63A', 'E5190F843C7BA2D0'] },
  { id: 'BLK-02', rows: ['C38E41A7F05D92B6', '1D60A9F48E23C75B'] },
];
const HEX_CHARS = '0123456789ABCDEF';
const LOCK_DURATION = 5.2; // seconds for the verification head to sweep from column 0 to 15
const HOLD = 0.55; // seconds the committed digest holds before beginning the next block
const ACTIVE_SPAN = 0.28; // seconds a digit highlights under the scan head before locking
const HEX_HZ = 18; // random hex digit swaps per second in unlocked cells
const SNAP_PX = 7; // subtle upward snap impulse when a digit commits
const WARMUP = 0.85; // seconds pre-elapsed on open so early digits are already locked
// ---------------------------------------------------------------------------------------------

const COLS = DIGESTS[0].rows[0].length;
const CYCLE = LOCK_DURATION + HOLD;
const snapEase = gsap.parseEase('power3.out');

const stageEl = document.querySelector('[data-stage]');
const scanlineEl = document.querySelector('[data-scanline]');
const rowEls = [...document.querySelectorAll('[data-row]')];
const blockEl = document.querySelector('[data-block]');
const countEl = document.querySelector('[data-count]');
const statusEl = document.querySelector('[data-status]');
const fillEl = document.querySelector('[data-fill]');
const readoutEl = document.querySelector('[data-readout]');
const previewEl = document.querySelector('[data-preview]');

const grid = rowEls.map((rowEl, r) => {
  const cells = [];
  for (let c = 0; c < COLS; c++) {
    const el = document.createElement('div');
    el.className = 'nibble';
    rowEl.appendChild(el);
    // Strict left-to-right column lock schedule, row 1 trailing row 0 by a tiny mechanical beat.
    const lockAt = (c / (COLS - 1)) * (LOCK_DURATION - 0.15) + r * 0.06;
    cells.push({ el, r, c, lockAt });
  }
  return cells;
});

function hexAt(row, col, tick) {
  const hash = (tick * 13 + col * 7 + row * 29 + ((tick >> 1) * (col + 3))) & 15;
  return HEX_CHARS[hash];
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const startMs = performance.now();

function updateScanline(colFloat) {
  const firstCell = grid[0][0].el;
  const lastCell = grid[0][COLS - 1].el;
  const stageBox = stageEl.getBoundingClientRect();
  const leftEdge = firstCell.getBoundingClientRect().left - stageBox.left;
  const rightEdge = lastCell.getBoundingClientRect().right - stageBox.left;
  const x = leftEdge + (rightEdge - leftEdge) * gsap.utils.clamp(0, 1, colFloat);
  scanlineEl.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;
}

function render(elapsed) {
  const t = elapsed + WARMUP;
  const blockIndex = Math.floor(t / CYCLE);
  const local = t % CYCLE;
  const digest = DIGESTS[blockIndex % DIGESTS.length];
  const tick = Math.floor(t * HEX_HZ);

  let locked = 0;
  let headCol = 0;
  let lockedPrefix = '';

  for (let r = 0; r < grid.length; r++) {
    const targetRow = digest.rows[r];
    for (let c = 0; c < COLS; c++) {
      const cell = grid[r][c];
      const targetChar = targetRow[c];

      if (reduced || local >= cell.lockAt) {
        locked++;
        cell.el.dataset.state = 'locked';
        cell.el.textContent = targetChar;
        const since = local - cell.lockAt;
        if (!reduced && since >= 0 && since < 0.24) {
          const k = 1 - snapEase(since / 0.24);
          cell.el.style.transform = `translate3d(0, ${(-SNAP_PX * k).toFixed(2)}px, 0)`;
        } else {
          cell.el.style.transform = 'translate3d(0, 0, 0)';
        }
        if (r === 0) lockedPrefix += targetChar;
      } else if (local >= cell.lockAt - ACTIVE_SPAN) {
        headCol = Math.max(headCol, c);
        cell.el.dataset.state = 'active';
        cell.el.textContent = hexAt(r, c, tick + 5);
        cell.el.style.transform = 'translate3d(0, 0, 0)';
      } else {
        cell.el.dataset.state = 'scramble';
        cell.el.textContent = hexAt(r, c, tick);
        cell.el.style.transform = 'translate3d(0, 0, 0)';
      }
    }
  }

  const progress = reduced ? 1 : gsap.utils.clamp(0, 1, local / LOCK_DURATION);
  updateScanline(progress);

  blockEl.textContent = digest.id;
  countEl.textContent = `${String(locked).padStart(2, '0')} / ${COLS * 2}`;
  statusEl.textContent = locked === COLS * 2 ? 'COMMITTED' : `SCANNING COL ${String(headCol + 1).padStart(2, '0')}`;
  fillEl.style.transform = `scaleX(${progress.toFixed(4)})`;
  readoutEl.textContent = `${String(Math.round(progress * 100)).padStart(2, '0')}%`;
  previewEl.textContent = `0x${(lockedPrefix || '----').slice(0, 8)}`;
}

render(0);

if (!reduced) {
  function frame(now) {
    render((now - startMs) / 1000);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => render((performance.now() - startMs) / 1000));
