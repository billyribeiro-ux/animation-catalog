/**
 * Pixel highlight mosaic: a dark micro-grid of square cells illuminates a soft trailing
 * cluster wherever the pointer sweeps across, cooling back down with smooth exponential decay.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL_SIZE = 24; // pitch of each square micro-grid cell in pixels
const CELL_GAP = 2; // dark trench gap between adjacent square cells
const BRUSH_RADIUS = 96; // pixel radius of the soft illumination cluster around the pointer
const DECAY_RATE = 0.52; // exponential fade rate per second for trailing cells
const IDLE_GLOW = 0.72; // sustained cluster glow intensity while pointer rests over the grid
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const litEl = document.querySelector('[data-lit]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let cols = 0;
let rows = 0;
let energy = new Float32Array(0);
let grain = new Float32Array(0);

const pointer = {
  x: 0,
  y: 0,
  lastX: 0,
  lastY: 0,
  active: false,
  hasLast: false,
};

function buildGrid() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  cols = Math.ceil(width / CELL_SIZE);
  rows = Math.ceil(height / CELL_SIZE);
  const total = cols * rows;
  energy = new Float32Array(total);
  grain = new Float32Array(total);

  let seed = 42;
  for (let i = 0; i < total; i++) {
    seed = (seed * 16807) % 2147483647;
    grain[i] = 0.78 + (seed / 2147483647) * 0.44;
  }
}

function exciteAt(px, py, boost = 1) {
  const radCells = Math.ceil(BRUSH_RADIUS / CELL_SIZE) + 1;
  const centerCol = Math.floor(px / CELL_SIZE);
  const centerRow = Math.floor(py / CELL_SIZE);
  const minC = Math.max(0, centerCol - radCells);
  const maxC = Math.min(cols - 1, centerCol + radCells);
  const minR = Math.max(0, centerRow - radCells);
  const maxR = Math.min(rows - 1, centerRow + radCells);

  for (let r = minR; r <= maxR; r++) {
    const cy = r * CELL_SIZE + CELL_SIZE * 0.5;
    const rowOff = r * cols;
    for (let c = minC; c <= maxC; c++) {
      const cx = c * CELL_SIZE + CELL_SIZE * 0.5;
      const dist = Math.hypot(cx - px, cy - py);
      if (dist < BRUSH_RADIUS) {
        const idx = rowOff + c;
        const falloff = Math.pow(1 - dist / BRUSH_RADIUS, 1.55) * grain[idx] * boost;
        const clamped = Math.min(1, falloff);
        if (clamped > energy[idx]) {
          energy[idx] = clamped;
        }
      }
    }
  }
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;

  if (!pointer.hasLast) {
    pointer.lastX = x;
    pointer.lastY = y;
    pointer.hasLast = true;
    exciteAt(x, y, 1.05);
  } else {
    const dx = x - pointer.lastX;
    const dy = y - pointer.lastY;
    const dist = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.min(18, Math.ceil(dist / (CELL_SIZE * 0.55))));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      exciteAt(pointer.lastX + dx * t, pointer.lastY + dy * t, 1.05);
    }
    pointer.lastX = x;
    pointer.lastY = y;
  }

  pointer.x = x;
  pointer.y = y;
  pointer.active = true;
});

stage.addEventListener('pointerleave', () => {
  pointer.active = false;
  pointer.hasLast = false;
});

function render(nowSec, dt) {
  ctx.fillStyle = '#080a0f';
  ctx.fillRect(0, 0, width, height);

  if (pointer.active) {
    const pulse = IDLE_GLOW + Math.sin(nowSec * 3.2) * 0.08;
    exciteAt(pointer.x, pointer.y, pulse);
  }

  const decay = Math.exp(-DECAY_RATE * dt);
  const drawSize = CELL_SIZE - CELL_GAP;
  let litCount = 0;

  for (let r = 0; r < rows; r++) {
    const y = r * CELL_SIZE + CELL_GAP * 0.5;
    const rowOff = r * cols;
    for (let c = 0; c < cols; c++) {
      const idx = rowOff + c;
      let val = energy[idx] * decay;
      if (val < 0.004) val = 0;
      energy[idx] = val;

      const x = c * CELL_SIZE + CELL_GAP * 0.5;
      if (val > 0.01) {
        litCount++;
        // Interpolate deep slate -> electric teal -> bright mint-ice core
        const red = Math.round(16 + val * 125 + val * val * 85);
        const green = Math.round(24 + val * 195 + val * val * 30);
        const blue = Math.round(36 + val * 180 + val * val * 25);
        ctx.fillStyle = `rgb(${red}, ${green}, ${blue})`;
        ctx.fillRect(x, y, drawSize, drawSize);

        if (val > 0.32) {
          ctx.strokeStyle = `rgba(180, 255, 240, ${((val - 0.32) * 0.65).toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 0.5, y + 0.5, drawSize - 1, drawSize - 1);
        }
      } else {
        // Resting dark micro-grid cell with crisp matte contrast against the trench
        const subtle = (c + r) % 2 === 0 ? '#0e121b' : '#0c1018';
        ctx.fillStyle = subtle;
        ctx.fillRect(x, y, drawSize, drawSize);
      }
    }
  }

  litEl.textContent = String(litCount).padStart(3, '0');
}

new ResizeObserver(buildGrid).observe(stage);
buildGrid();
render(0, 0.016);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.08, Math.max(0.001, (now - last) / 1000));
  last = now;
  render(now / 1000, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
