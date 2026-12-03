/**
 * Flip Tile Hover Wall.
 * A 6x4 wall of dark square tiles flips 180 degrees in 3D perspective as the pointer sweeps
 * across them. Segment sampling between consecutive pointer coordinates ensures fast sweeps
 * flip every crossed tile cleanly before each tile springs back after a brief hold.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 6; // columns in the tile wall
const ROWS = 4; // rows in the tile wall
const FLIP_DURATION = 0.68; // seconds for a 180-degree 3D flip
const RETURN_DURATION = 0.78; // seconds for a tile to rotate back to dark
const HOLD_SECONDS = 3.4; // seconds a flipped tile displays its bright reverse
// ---------------------------------------------------------------------------------------------

const wall = document.querySelector('[data-wall]');
const flippedEl = document.querySelector('[data-flipped]');
const cellEl = document.querySelector('[data-cell]');

const rowLetters = ['A', 'B', 'C', 'D'];
const tiles = [];

for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    const idx = r * COLS + c;
    const code = `${rowLetters[r]}${c + 1}`;
    const num = String(idx + 1).padStart(2, '0');

    const tile = document.createElement('div');
    tile.className = 'tile';
    tile.innerHTML = `
      <div class="tile-inner">
        <div class="face front">
          <span class="coord">${code}</span>
          <span class="dot"></span>
        </div>
        <div class="face back">
          <span class="bar"></span>
          <div>
            <div class="index">${num}</div>
            <div class="tag">${code} · REV</div>
          </div>
        </div>
      </div>
    `;
    wall.appendChild(tile);
    tiles.push({
      col: c,
      row: r,
      code,
      inner: tile.querySelector('.tile-inner'),
      flipped: false,
      timer: null,
    });
  }
}

function updateStats(lastCode) {
  const count = tiles.reduce((sum, t) => sum + (t.flipped ? 1 : 0), 0);
  flippedEl.textContent = `${String(count).padStart(2, '0')} / ${tiles.length}`;
  if (lastCode) cellEl.textContent = lastCode;
}

function flipTile(tile, delay = 0) {
  if (tile.timer) {
    tile.timer.kill();
    tile.timer = null;
  }

  if (!tile.flipped) {
    tile.flipped = true;
    gsap.killTweensOf(tile.inner);
    gsap.to(tile.inner, {
      rotateY: 180,
      duration: FLIP_DURATION,
      delay,
      ease: 'power3.out',
      overwrite: 'auto',
    });
    updateStats(tile.code);
  }

  tile.timer = gsap.delayedCall(HOLD_SECONDS + delay, () => {
    tile.flipped = false;
    tile.timer = null;
    gsap.to(tile.inner, {
      rotateY: 0,
      duration: RETURN_DURATION,
      ease: 'power2.inOut',
      overwrite: 'auto',
    });
    updateStats();
  });
}

let prevPoint = null;

function tileAtLocal(x, y, rect) {
  const col = Math.floor((x / rect.width) * COLS);
  const row = Math.floor((y / rect.height) * ROWS);
  if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return null;
  return tiles[row * COLS + col];
}

function handleSweep(e) {
  const rect = wall.getBoundingClientRect();
  const x = Math.max(0, Math.min(rect.width - 1, e.clientX - rect.left));
  const y = Math.max(0, Math.min(rect.height - 1, e.clientY - rect.top));

  if (!prevPoint) {
    const t = tileAtLocal(x, y, rect);
    if (t) flipTile(t, 0);
    prevPoint = { x, y };
    return;
  }

  const dist = Math.hypot(x - prevPoint.x, y - prevPoint.y);
  const steps = Math.max(1, Math.ceil(dist / 24));
  const visited = new Set();

  for (let s = 0; s <= steps; s++) {
    const frac = s / steps;
    const px = prevPoint.x + (x - prevPoint.x) * frac;
    const py = prevPoint.y + (y - prevPoint.y) * frac;
    const t = tileAtLocal(px, py, rect);
    if (t && !visited.has(t)) {
      visited.add(t);
      flipTile(t, frac * 0.08);
    }
  }
  prevPoint = { x, y };
}

wall.addEventListener('pointerenter', handleSweep);
wall.addEventListener('pointermove', handleSweep);
wall.addEventListener('pointerleave', () => {
  prevPoint = null;
});
