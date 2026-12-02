/**
 * Animated breadth-first color flood fill launched from a click.
 *
 * Partitions a crisp architectural tile mosaic with dark mortar walls into large interlocking
 * chambers and meandering channels. Clicking any tile starts a wall-clock-paced BFS wavefront
 * that pours vibrant pigment around every barrier with a glowing leading edge.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL_SIZE = 14; // pixel size of each tile in the mosaic
const CELLS_PER_SEC = 1050; // BFS tiles flooded per second (paces a visible multi-frame wave)
const SWATCHES = ['#e04f2e', '#1b7a78', '#2552c8', '#d99b1e', '#8e3b76'];
const PALETTE = {
  paper: '#f5f2eb',
  tileA: '#ebe6dc',
  tileB: '#e3ddd1',
  wall: '#1c1b18',
  mortar: 'rgba(28, 27, 24, 0.1)',
  frontier: '#fff8ec',
};
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const swatchesEl = document.querySelector('[data-swatches]');
const filledEl = document.querySelector('[data-filled]');
const ringEl = document.querySelector('[data-ring]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let cols = 1;
let rows = 1;

// Grid codes: -1 = mortar wall, 0..N = color index in `colors`.
const colors = [PALETTE.tileA, PALETTE.tileB, ...SWATCHES];
let grid = new Int8Array(1);
let visited = new Uint8Array(1);
let flash = new Float32Array(1);

// Flat ring-buffer queue for zero-allocation BFS.
let queue = new Int32Array(1);
let qHead = 0;
let qTail = 0;
let activeFillColor = 2;
let activeTargetColor = 0;
let activeCount = 0;
let swatchIdx = 0;
let originX = -1;
let originY = -1;
let rippleAge = 99;

// Build pigment swatch buttons.
SWATCHES.forEach((hex, idx) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'swatch' + (idx === 0 ? ' active' : '');
  btn.style.background = hex;
  btn.setAttribute('aria-label', `Select color ${hex}`);
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    selectSwatch(idx);
  });
  swatchesEl.appendChild(btn);
});

function selectSwatch(idx) {
  swatchIdx = idx % SWATCHES.length;
  const nodes = swatchesEl.querySelectorAll('.swatch');
  nodes.forEach((el, i) => el.classList.toggle('active', i === swatchIdx));
}

function buildMosaic() {
  grid = new Int8Array(cols * rows);
  visited = new Uint8Array(cols * rows);
  flash = new Float32Array(cols * rows);
  queue = new Int32Array(cols * rows + 4);
  qHead = 0;
  qTail = 0;
  activeCount = 0;

  // Fill base canvas with light architectural tile region 0.
  grid.fill(0);

  const wall = (x, y) => {
    if (x >= 0 && x < cols && y >= 0 && y < rows) grid[y * cols + x] = -1;
  };
  const hWall = (x0, x1, y, gapStart = -1, gapEnd = -1) => {
    for (let x = x0; x <= x1; x++) {
      if (x >= gapStart && x <= gapEnd) continue;
      wall(x, y);
    }
  };
  const vWall = (x, y0, y1, gapStart = -1, gapEnd = -1) => {
    for (let y = y0; y <= y1; y++) {
      if (y >= gapStart && y <= gapEnd) continue;
      wall(x, y);
    }
  };

  // Outer architectural border.
  hWall(0, cols - 1, 0);
  hWall(0, cols - 1, rows - 1);
  vWall(0, 0, rows - 1);
  vWall(cols - 1, 0, rows - 1);

  // Interlocking baffles with wide channels so a single click at viewport center (or right-center)
  // snakes unmistakably around architectural walls and fills a huge sculptural basin.
  const c1 = Math.floor(cols * 0.22);
  const c2 = Math.floor(cols * 0.42);
  const c3 = Math.floor(cols * 0.58);
  const c4 = Math.floor(cols * 0.76);
  const r1 = Math.floor(rows * 0.24);
  const r2 = Math.floor(rows * 0.50);
  const r3 = Math.floor(rows * 0.76);

  // Vertical partitions with staggered archways so BFS weaves left, right, up and down.
  vWall(c1, 1, rows - 2, r2 - 4, r2 + 4);
  vWall(c2, 1, r3, r1 - 3, r1 + 3);
  vWall(c3, r1, rows - 2, r2 + 5, r2 + 12);
  vWall(c4, 1, rows - 2, r1 + 4, r1 + 11);

  // Horizontal baffles creating S-curves and courtyard alcoves.
  hWall(c1, c3, r1, c2 + 2, c2 + 8);
  hWall(c2, c4, r2, c3 - 7, c3 - 2);
  hWall(c1, c4, r3, c3 + 3, c3 + 9);

  // Isolated architectural courtyard blocks in alternate stone tone (tileB) for contrast.
  const drawIsland = (ix0, iy0, ix1, iy1) => {
    for (let y = iy0; y <= iy1; y++) {
      for (let x = ix0; x <= ix1; x++) {
        if (x === ix0 || x === ix1 || y === iy0 || y === iy1) {
          wall(x, y);
        } else if (x > 0 && x < cols - 1 && y > 0 && y < rows - 1) {
          grid[y * cols + x] = 1;
        }
      }
    }
  };
  drawIsland(Math.floor(cols * 0.46), Math.floor(rows * 0.28), Math.floor(cols * 0.54), Math.floor(rows * 0.44));
  drawIsland(Math.floor(cols * 0.80), Math.floor(rows * 0.54), Math.floor(cols * 0.92), Math.floor(rows * 0.70));
  drawIsland(Math.floor(cols * 0.62), Math.floor(rows * 0.06), Math.floor(cols * 0.72), Math.floor(rows * 0.18));

  // Ensure the center of the viewport (where the gate clicks) is guaranteed open tile 0.
  const midX = Math.floor(cols * 0.5);
  const midY = Math.floor(rows * 0.5);
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const cx = midX + dx;
      const cy = midY + dy;
      if (cx > 1 && cx < cols - 2 && cy > 1 && cy < rows - 2) {
        grid[cy * cols + cx] = 0;
      }
    }
  }
}

function startFloodAt(px, py) {
  let sx = Math.max(1, Math.min(cols - 2, Math.floor(px / CELL_SIZE)));
  let sy = Math.max(1, Math.min(rows - 2, Math.floor(py / CELL_SIZE)));

  // If the user clicked directly on a wall line, nudge to nearest open neighbor.
  if (grid[sy * cols + sx] === -1) {
    const offsets = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[2,0],[0,2]];
    for (let i = 0; i < offsets.length; i++) {
      const nx = sx + offsets[i][0];
      const ny = sy + offsets[i][1];
      if (nx > 0 && nx < cols - 1 && ny > 0 && ny < rows - 1 && grid[ny * cols + nx] !== -1) {
        sx = nx;
        sy = ny;
        break;
      }
    }
  }

  const startIdx = sy * cols + sx;
  const targetColor = grid[startIdx];
  if (targetColor === -1) return;

  let nextColor = 2 + swatchIdx;
  if (nextColor === targetColor) {
    selectSwatch(swatchIdx + 1);
    nextColor = 2 + swatchIdx;
  }

  visited.fill(0);
  qHead = 0;
  qTail = 0;
  activeTargetColor = targetColor;
  activeFillColor = nextColor;
  activeCount = 0;

  visited[startIdx] = 1;
  queue[qTail++] = startIdx;

  originX = (sx + 0.5) * CELL_SIZE;
  originY = (sy + 0.5) * CELL_SIZE;
  rippleAge = 0;
  ringEl.classList.add('hidden');

  // Advance swatch for subsequent clicks so repeated clicks cascade new colors.
  selectSwatch(swatchIdx + 1);
}

function stepFlood(budget) {
  let done = 0;
  while (qHead < qTail && done < budget) {
    const idx = queue[qHead++];
    grid[idx] = activeFillColor;
    flash[idx] = 1.0;
    activeCount++;
    done++;

    const x = idx % cols;
    const y = (idx - x) / cols;

    // 4-connected BFS neighbors.
    if (x + 1 < cols) {
      const n = idx + 1;
      if (!visited[n] && grid[n] === activeTargetColor) {
        visited[n] = 1;
        queue[qTail++] = n;
      }
    }
    if (x > 0) {
      const n = idx - 1;
      if (!visited[n] && grid[n] === activeTargetColor) {
        visited[n] = 1;
        queue[qTail++] = n;
      }
    }
    if (y + 1 < rows) {
      const n = idx + cols;
      if (!visited[n] && grid[n] === activeTargetColor) {
        visited[n] = 1;
        queue[qTail++] = n;
      }
    }
    if (y > 0) {
      const n = idx - cols;
      if (!visited[n] && grid[n] === activeTargetColor) {
        visited[n] = 1;
        queue[qTail++] = n;
      }
    }
  }
}

function layout() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const nextCols = Math.max(40, Math.ceil(width / CELL_SIZE));
  const nextRows = Math.max(24, Math.ceil(height / CELL_SIZE));
  if (nextCols !== cols || nextRows !== rows) {
    cols = nextCols;
    rows = nextRows;
    buildMosaic();
  }
}

function draw(dtSec) {
  ctx.fillStyle = PALETTE.paper;
  ctx.fillRect(0, 0, width, height);

  const gap = 1;
  const tile = CELL_SIZE - gap;
  const decay = Math.min(1, dtSec * 3.8);

  for (let y = 0; y < rows; y++) {
    const rowOff = y * cols;
    const py = y * CELL_SIZE;
    for (let x = 0; x < cols; x++) {
      const idx = rowOff + x;
      const code = grid[idx];
      const px = x * CELL_SIZE;

      if (code === -1) {
        ctx.fillStyle = PALETTE.wall;
        ctx.fillRect(px, py, CELL_SIZE, CELL_SIZE);
        continue;
      }

      ctx.fillStyle = colors[code];
      ctx.fillRect(px, py, tile, tile);

      // Luminous leading frontier shimmer on freshly flooded tiles.
      const f = flash[idx];
      if (f > 0.02) {
        ctx.fillStyle = PALETTE.frontier;
        ctx.globalAlpha = f * 0.58;
        ctx.fillRect(px, py, tile, tile);
        ctx.globalAlpha = 1;
        flash[idx] = Math.max(0, f - decay);
      }
    }
  }

  // Expanding click-origin pulse ring.
  if (rippleAge < 0.75 && originX >= 0) {
    rippleAge += dtSec;
    const p = Math.min(1, rippleAge / 0.75);
    const radius = 10 + p * 78;
    ctx.strokeStyle = PALETTE.wall;
    ctx.globalAlpha = (1 - p) * 0.65;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(originX, originY, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  filledEl.textContent = String(activeCount);
}

stage.addEventListener('click', (e) => {
  const rect = stage.getBoundingClientRect();
  startFloodAt(e.clientX - rect.left, e.clientY - rect.top);
});

new ResizeObserver(layout).observe(stage);
layout();
draw(0);

let lastTime = performance.now();
let carry = 0;

function frame(now) {
  const dtSec = Math.min(0.25, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  if (qHead < qTail) {
    carry += dtSec * CELLS_PER_SEC;
    const budget = Math.floor(carry);
    if (budget > 0) {
      carry -= budget;
      stepFlood(budget);
    }
  } else {
    carry = 0;
  }
  draw(dtSec);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
