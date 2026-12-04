/**
 * ASCII Glyph Wake.
 * Lights cells of a fixed monospace character grid along the interpolated pointer path.
 * Fresh cells cycle glyphs rapidly before locking, glow white-hot amber, then decay to dim
 * embers over a wall-clock lifetime. While the pointer rests, nearby cells re-light so the
 * wake smoulders instead of dying.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL_SIZE = 21; // character grid cell size (px)
const WAKE_LIFE = 2.6; // seconds a lit cell survives
const CYCLE_MS = 90; // ms between glyph flips while cycling
const LOCK_AFTER = 0.8; // seconds until the glyph locks
const HEAD_BRIGHT = 1.35; // brightness boost on freshly stamped cells
const RELIGHT_RATE = 7; // neighbor re-lights per second while idle
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&@*+=<>/\\|[]{}~^!?;:.';
const FONT_SIZE = 14; // glyph size (px)
const AMBER = '255, 180, 84';
const HOT = '255, 240, 210';
const DIM = '138, 106, 58';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const cellsEl = document.querySelector('[data-cells]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let viewW = 1;
let viewH = 1;
let cols = 1;
let rows = 1;

let seed = 9001;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Grid of lit cells; indices into parallel arrays keep the frame loop allocation-free.
const MAX_CELLS = 520;
const cellCol = new Int16Array(MAX_CELLS);
const cellRow = new Int16Array(MAX_CELLS);
const cellBorn = new Float32Array(MAX_CELLS);
const cellNextFlip = new Float32Array(MAX_CELLS);
const cellGlyph = new Uint16Array(MAX_CELLS);
const cellSeed = new Float32Array(MAX_CELLS);
const cellAlive = new Uint8Array(MAX_CELLS);
const cellOrder = []; // recency order for idle re-lighting
let cursor = 0;
let liveCells = 0;

const pointer = {
  active: false,
  x: 0,
  y: 0,
  lastX: 0,
  lastY: 0,
  lastTime: 0,
  relightDebt: 0,
};

function resize() {
  viewW = Math.max(1, stage.clientWidth);
  viewH = Math.max(1, stage.clientHeight);
  cols = Math.ceil(viewW / CELL_SIZE);
  rows = Math.ceil(viewH / CELL_SIZE);
  canvas.width = Math.round(viewW * DPR);
  canvas.height = Math.round(viewH * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.font = `600 ${FONT_SIZE}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
}

function lightCell(cx, cy, born, fresh) {
  if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) return;
  // Find an existing live cell at this grid position (scan order list, cheap at these sizes).
  for (let k = cellOrder.length - 1; k >= 0; k--) {
    const i = cellOrder[k];
    if (cellAlive[i] && cellCol[i] === cx && cellRow[i] === cy) {
      if (fresh) cellBorn[i] = born;
      return;
    }
  }

  const i = cursor;
  cursor = (cursor + 1) % MAX_CELLS;
  if (!cellAlive[i]) {
    liveCells++;
    cellOrder.push(i);
  }
  cellAlive[i] = 1;
  cellCol[i] = cx;
  cellRow[i] = cy;
  cellBorn[i] = born;
  cellNextFlip[i] = 0;
  cellGlyph[i] = Math.floor(rand() * GLYPHS.length) % 65535;
  cellSeed[i] = rand();
}

function carvePath(x0, y0, x1, y1, now) {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(1, Math.min(40, Math.ceil(dist / (CELL_SIZE * 0.8))));
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const gx = Math.floor((x0 + (x1 - x0) * t) / CELL_SIZE);
    const gy = Math.floor((y0 + (y1 - y0) * t) / CELL_SIZE);
    lightCell(gx, gy, now, true);
  }
}

function onPointerMove(e) {
  const rect = stage.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const now = performance.now() / 1000;

  if (!pointer.active) {
    pointer.active = true;
    pointer.x = x;
    pointer.y = y;
    pointer.lastX = x;
    pointer.lastY = y;
    pointer.lastTime = now;
    carvePath(x, y, x, y, now);
    return;
  }

  carvePath(pointer.lastX, pointer.lastY, x, y, now);
  pointer.x = x;
  pointer.y = y;
  pointer.lastX = x;
  pointer.lastY = y;
  pointer.lastTime = now;
}

window.addEventListener('pointermove', onPointerMove, { passive: true });
new ResizeObserver(resize).observe(stage);
resize();

let prevTime = performance.now() / 1000;
let statTimer = 0;

function render(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.1, Math.max(0.001, now - prevTime));
  prevTime = now;

  ctx.clearRect(0, 0, viewW, viewH);

  // Idle re-lighting: the wake smoulders around the resting pointer.
  if (pointer.active && cellOrder.length) {
    pointer.relightDebt += dt * RELIGHT_RATE;
    while (pointer.relightDebt >= 1 && cellOrder.length) {
      pointer.relightDebt -= 1;
      const i = cellOrder[cellOrder.length - 1 - Math.floor(rand() * Math.min(8, cellOrder.length))];
      const dx = rand() < 0.5 ? -1 : 1;
      const dy = rand() < 0.5 ? -1 : 1;
      lightCell(cellCol[i] + (rand() < 0.5 ? dx : 0), cellRow[i] + (rand() < 0.5 ? dy : 0), now - 0.55, false);
    }
  }

  // Draw decaying glyphs oldest-first so fresh cells paint on top.
  ctx.clearRect(0, 0, viewW, viewH);
  let alive = 0;
  for (let k = 0; k < cellOrder.length; k++) {
    const i = cellOrder[k];
    if (!cellAlive[i]) continue;
    const age = now - cellBorn[i];
    if (age >= WAKE_LIFE) {
      cellAlive[i] = 0;
      liveCells = Math.max(0, liveCells - 1);
      continue;
    }
    alive++;

    const k01 = age / WAKE_LIFE;
    const fade = Math.pow(1 - k01, 1.55);
    const head = Math.max(0, 1 - age / 0.3); // white-hot just after stamping
    const flicker = 0.86 + 0.14 * Math.sin(now * 24 + cellSeed[i] * 40);

    // Cycle glyphs rapidly while young, then lock the final character.
    if (age < LOCK_AFTER) {
      if (now * 1000 >= cellNextFlip[i]) {
        cellGlyph[i] = Math.floor(rand() * GLYPHS.length) % 65535;
        cellNextFlip[i] = (now + CYCLE_MS / 1000) * 1000;
      }
    }

    const gx = cellCol[i] * CELL_SIZE + CELL_SIZE / 2;
    const gy = cellRow[i] * CELL_SIZE + CELL_SIZE / 2;
    const ch = GLYPHS[cellGlyph[i]];

    if (head > 0.05) {
      ctx.fillStyle = `rgba(${HOT}, ${(fade * head * HEAD_BRIGHT * flicker).toFixed(3)})`;
      ctx.fillText(ch, gx, gy);
    }
    ctx.fillStyle = `rgba(${head > 0.5 ? HOT : AMBER}, ${(fade * flicker).toFixed(3)})`;
    ctx.fillText(ch, gx, gy);

    // Held block cursor under the active pointer position.
    if (pointer.active) {
      const hx = Math.floor(pointer.x / CELL_SIZE);
      const hy = Math.floor(pointer.y / CELL_SIZE);
      if (hx === cellCol[i] && hy === cellRow[i]) {
        ctx.fillStyle = `rgba(${AMBER}, ${(0.55 + 0.3 * Math.sin(now * 9)).toFixed(3)})`;
        ctx.fillRect(hx * CELL_SIZE + 1, hy * CELL_SIZE + 1, CELL_SIZE - 2, CELL_SIZE - 2);
        ctx.fillStyle = `rgba(12, 8, 3, 0.95)`;
        ctx.fillText(ch, gx, gy);
      }
    }
  }

  // Compact the recency list when dead weight accumulates.
  if (cellOrder.length > MAX_CELLS * 0.9) {
    const next = [];
    for (let k = 0; k < cellOrder.length; k++) {
      const i = cellOrder[k];
      if (cellAlive[i]) next.push(i);
    }
    cellOrder.length = 0;
    for (let k = 0; k < next.length; k++) cellOrder.push(next[k]);
  }

  statTimer += dt;
  if (statTimer > 0.4) {
    cellsEl.textContent = String(alive).padStart(3, '0');
    statTimer = 0;
  }

  requestAnimationFrame(render);
}

requestAnimationFrame(render);
