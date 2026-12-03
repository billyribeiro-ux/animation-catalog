/**
 * Pixel Trail Fade.
 * A quantized 24px square grid lights up along interpolated pointer paths and cools down
 * through a precomputed violet-to-indigo thermal lookup table on a 2D canvas.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL_SIZE = 24; // square pixel cell pitch in CSS pixels
const CELL_GAP = 2; // crisp dark seam between lit cells
const DECAY_SECONDS = 2.4; // seconds for a fully lit cell to cool to dark
const BRUSH_RADIUS = 1; // neighboring cell ring ignited around pointer (0 = single cell)
const GRID_STROKE = 'rgba(139, 126, 224, 0.09)';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const readout = document.querySelector('[data-readout]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Precompute 256-step violet-to-indigo cooling palette (no per-frame string allocations).
const LUT = Array.from({ length: 256 }, (_, i) => {
  const t = i / 255;
  let r, g, b, a;
  if (t > 0.72) {
    const k = (t - 0.72) / 0.28;
    r = Math.round(196 + 52 * k);
    g = Math.round(108 + 114 * k);
    b = 255;
    a = 0.86 + 0.14 * k;
  } else if (t > 0.35) {
    const k = (t - 0.35) / 0.37;
    r = Math.round(92 + 104 * k);
    g = Math.round(52 + 56 * k);
    b = Math.round(218 + 37 * k);
    a = 0.52 + 0.34 * k;
  } else {
    const k = t / 0.35;
    r = Math.round(28 + 64 * k);
    g = Math.round(24 + 28 * k);
    b = Math.round(98 + 120 * k);
    a = k * 0.52;
  }
  return `rgba(${r},${g},${b},${a.toFixed(3)})`;
});

let width = 1;
let height = 1;
let cols = 1;
let rows = 1;
let grid = new Float32Array(1);
let lastPointer = null;
let hoverCol = 0;
let hoverRow = 0;

function layout() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const nextCols = Math.ceil(width / CELL_SIZE);
  const nextRows = Math.ceil(height / CELL_SIZE);
  if (nextCols !== cols || nextRows !== rows) {
    cols = nextCols;
    rows = nextRows;
    grid = new Float32Array(cols * rows);
    seedAmbientCorner();
  }
}

function seedAmbientCorner() {
  // Subtle initial cluster on the upper-right grid so the idle canvas feels alive
  const cx = Math.floor(cols * 0.76);
  const cy = Math.floor(rows * 0.28);
  const offsets = [
    [0, 0, 0.55], [1, 0, 0.42], [-1, 0, 0.34], [0, 1, 0.38], [2, -1, 0.26], [1, 1, 0.22],
  ];
  for (const [dx, dy, v] of offsets) {
    const x = cx + dx;
    const y = cy + dy;
    if (x >= 0 && x < cols && y >= 0 && y < rows) {
      grid[y * cols + x] = v;
    }
  }
}

function igniteCell(col, row, heat) {
  for (let dy = -BRUSH_RADIUS; dy <= BRUSH_RADIUS; dy++) {
    for (let dx = -BRUSH_RADIUS; dx <= BRUSH_RADIUS; dx++) {
      const nx = col + dx;
      const ny = row + dy;
      if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
      const dist = Math.hypot(dx, dy);
      const energy = dist === 0 ? heat : heat * Math.max(0, 0.78 - dist * 0.36);
      const idx = ny * cols + nx;
      if (energy > grid[idx]) grid[idx] = energy;
    }
  }
}

function paintSegment(x0, y0, x1, y1) {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(1, Math.ceil(dist / (CELL_SIZE * 0.45)));
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const px = x0 + (x1 - x0) * t;
    const py = y0 + (y1 - y0) * t;
    const c = Math.floor(px / CELL_SIZE);
    const r = Math.floor(py / CELL_SIZE);
    // Gradient along the stroke so the newest head is hottest and the tail cools smoothly
    igniteCell(c, r, 0.62 + 0.38 * t);
  }
}

function onPointer(e) {
  const rect = stage.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  hoverCol = Math.max(0, Math.min(cols - 1, Math.floor(x / CELL_SIZE)));
  hoverRow = Math.max(0, Math.min(rows - 1, Math.floor(y / CELL_SIZE)));
  if (lastPointer) {
    paintSegment(lastPointer.x, lastPointer.y, x, y);
  } else {
    igniteCell(hoverCol, hoverRow, 1);
  }
  lastPointer = { x, y };
}

stage.addEventListener('pointerenter', onPointer);
stage.addEventListener('pointermove', onPointer);
stage.addEventListener('pointerleave', () => {
  lastPointer = null;
});

function render(dt) {
  ctx.clearRect(0, 0, width, height);

  // Subtle 24px architectural grid lines
  ctx.beginPath();
  ctx.strokeStyle = GRID_STROKE;
  ctx.lineWidth = 1;
  for (let c = 0; c <= cols; c++) {
    const x = c * CELL_SIZE + 0.5;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let r = 0; r <= rows; r++) {
    const y = r * CELL_SIZE + 0.5;
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  const cool = dt / DECAY_SECONDS;
  const inner = CELL_SIZE - CELL_GAP;
  let activeCount = 0;

  for (let r = 0; r < rows; r++) {
    const rowOff = r * cols;
    const y = r * CELL_SIZE + CELL_GAP * 0.5;
    for (let c = 0; c < cols; c++) {
      let val = grid[rowOff + c];
      if (val <= 0.004) {
        grid[rowOff + c] = 0;
        continue;
      }
      activeCount++;
      const lutIdx = Math.min(255, Math.max(1, Math.floor(val * 255)));
      const x = c * CELL_SIZE + CELL_GAP * 0.5;
      ctx.fillStyle = LUT[lutIdx];
      ctx.fillRect(x, y, inner, inner);

      // Crisp inner highlight for the hottest violet cells
      if (val > 0.78) {
        ctx.fillStyle = 'rgba(250, 240, 255, 0.55)';
        ctx.fillRect(x + 4, y + 4, inner - 8, inner - 8);
      }

      val -= cool * (0.65 + 0.55 * val);
      grid[rowOff + c] = val > 0 ? val : 0;
    }
  }

  // Highlight active pointer cell border
  if (lastPointer) {
    ctx.strokeStyle = 'rgba(232, 198, 255, 0.95)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(
      hoverCol * CELL_SIZE + 1,
      hoverRow * CELL_SIZE + 1,
      CELL_SIZE - 2,
      CELL_SIZE - 2
    );
  }

  readout.textContent = `CELL ${String(hoverCol).padStart(2, '0')},${String(hoverRow).padStart(2, '0')} · ACTIVE ${String(activeCount).padStart(3, '0')}`;
}

new ResizeObserver(layout).observe(stage);
layout();
render(0);

let prevTs = performance.now();
function frame(ts) {
  const dt = Math.min(0.12, Math.max(0.001, (ts - prevTs) / 1000));
  prevTs = ts;
  render(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
