/**
 * Conway's Game of Life (B3/S23) on a toroidal lattice with phosphor decay trails.
 *
 * Pre-seeded with Gosper glider guns, r-pentominoes and pulsars positioned across the right
 * stage so iconic structures are immediately legible, while fixed wall-clock sub-steps keep
 * generations advancing steadily even under low frame rates.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL_SIZE = 10; // pixel pitch of each lattice cell
const STEP_HZ = 14; // generations simulated per second
const DECAY = 0.84; // phosphor persistence per generation for recently dead cells
const WARMUP_STEPS = 22; // generations stepped before the first frame paints
const PALETTE = {
  bg: '#090d10',
  grid: 'rgba(130, 185, 168, 0.065)',
  young: '#e8fff4',
  mature: '#5ee8ac',
  ancient: '#26a99a',
  trailR: 32,
  trailG: 148,
  trailB: 132,
};
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const genEl = document.querySelector('[data-gen]');
const aliveEl = document.querySelector('[data-alive]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let cols = 1;
let rows = 1;
let grid = new Uint8Array(1);
let nextGrid = new Uint8Array(1);
let age = new Uint8Array(1);
let trail = new Float32Array(1);
let generation = 0;
let liveCount = 0;

// Classic Game of Life patterns as [dx, dy] coordinate pairs.
const GOSPER_GUN = [
  [0,4],[0,5],[1,4],[1,5],
  [10,4],[10,5],[10,6],[11,3],[11,7],[12,2],[12,8],[13,2],[13,8],[14,5],[15,3],[15,7],[16,4],[16,5],[16,6],[17,5],
  [20,2],[20,3],[20,4],[21,2],[21,3],[21,4],[22,1],[22,5],[24,0],[24,1],[24,5],[24,6],
  [34,2],[34,3],[35,2],[35,3],
];
const PULSAR_QUAD = [
  [2,0],[3,0],[4,0],[0,2],[0,3],[0,4],[5,2],[5,3],[5,4],[2,5],[3,5],[4,5],
];
const R_PENTOMINO = [[1,0],[2,0],[0,1],[1,1],[1,2]];
const ACORN = [[1,0],[3,1],[0,2],[1,2],[4,2],[5,2],[6,2]];
const LWSS = [[1,0],[4,0],[0,1],[0,2],[4,2],[0,3],[1,3],[2,3],[3,3]];

function setCell(x, y) {
  const cx = ((x % cols) + cols) % cols;
  const cy = ((y % rows) + rows) % rows;
  const idx = cy * cols + cx;
  grid[idx] = 1;
  age[idx] = 1;
  trail[idx] = 1;
}

function stamp(pattern, ox, oy, flipX = false, flipY = false) {
  for (let i = 0; i < pattern.length; i++) {
    const dx = flipX ? -pattern[i][0] : pattern[i][0];
    const dy = flipY ? -pattern[i][1] : pattern[i][1];
    setCell(ox + dx, oy + dy);
  }
}

function stampPulsar(cx, cy) {
  for (let i = 0; i < PULSAR_QUAD.length; i++) {
    const [dx, dy] = PULSAR_QUAD[i];
    setCell(cx + dx, cy + dy);
    setCell(cx - dx, cy + dy);
    setCell(cx + dx, cy - dy);
    setCell(cx - dx, cy - dy);
  }
}

function seedWorld() {
  grid.fill(0);
  nextGrid.fill(0);
  age.fill(0);
  trail.fill(0);
  generation = 0;

  // Deterministic PRNG for ambient sparse soup in the background.
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  // Gosper glider gun firing diagonally across the right-center stage.
  stamp(GOSPER_GUN, Math.floor(cols * 0.44), Math.floor(rows * 0.14));
  // Mirrored gun on the lower right sending opposing gliders.
  stamp(GOSPER_GUN, Math.floor(cols * 0.92), Math.floor(rows * 0.78), true, true);

  // Iconic oscillators and methuselahs for rich evolving clusters.
  stampPulsar(Math.floor(cols * 0.84), Math.floor(rows * 0.25));
  stampPulsar(Math.floor(cols * 0.52), Math.floor(rows * 0.76));
  stamp(R_PENTOMINO, Math.floor(cols * 0.68), Math.floor(rows * 0.48));
  stamp(ACORN, Math.floor(cols * 0.76), Math.floor(rows * 0.62));
  stamp(LWSS, Math.floor(cols * 0.36), Math.floor(rows * 0.56));
  stamp(LWSS, Math.floor(cols * 0.60), Math.floor(rows * 0.32), true, false);

  // Light random colonies across the far edges for depth.
  for (let y = 2; y < rows - 2; y++) {
    for (let x = 2; x < cols - 2; x++) {
      const inStage = x > cols * 0.36 && x < cols * 0.96;
      if (!inStage && rand() < 0.08) setCell(x, y);
    }
  }

  for (let i = 0; i < WARMUP_STEPS; i++) step();
}

function step() {
  let count = 0;
  for (let y = 0; y < rows; y++) {
    const ym = (y === 0 ? rows - 1 : y - 1) * cols;
    const y0 = y * cols;
    const yp = (y === rows - 1 ? 0 : y + 1) * cols;
    for (let x = 0; x < cols; x++) {
      const xm = x === 0 ? cols - 1 : x - 1;
      const xp = x === cols - 1 ? 0 : x + 1;
      const n =
        grid[ym + xm] + grid[ym + x] + grid[ym + xp] +
        grid[y0 + xm] +                grid[y0 + xp] +
        grid[yp + xm] + grid[yp + x] + grid[yp + xp];
      const idx = y0 + x;
      const alive = grid[idx];
      const next = (n === 3 || (alive && n === 2)) ? 1 : 0;
      nextGrid[idx] = next;
      if (next) {
        count++;
        age[idx] = Math.min(255, age[idx] + 1);
        trail[idx] = 1;
      } else {
        age[idx] = 0;
        const t = trail[idx] * DECAY;
        trail[idx] = t < 0.03 ? 0 : t;
      }
    }
  }
  const swap = grid;
  grid = nextGrid;
  nextGrid = swap;
  generation++;
  liveCount = count;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const nextCols = Math.max(48, Math.ceil(width / CELL_SIZE));
  const nextRows = Math.max(32, Math.ceil(height / CELL_SIZE));
  if (nextCols !== cols || nextRows !== rows) {
    cols = nextCols;
    rows = nextRows;
    grid = new Uint8Array(cols * rows);
    nextGrid = new Uint8Array(cols * rows);
    age = new Uint8Array(cols * rows);
    trail = new Float32Array(cols * rows);
    seedWorld();
  }
}

function draw() {
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle crisp lattice lines.
  ctx.strokeStyle = PALETTE.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= cols; x += 2) {
    const px = x * CELL_SIZE + 0.5;
    ctx.moveTo(px, 0);
    ctx.lineTo(px, height);
  }
  for (let y = 0; y <= rows; y += 2) {
    const py = y * CELL_SIZE + 0.5;
    ctx.moveTo(0, py);
    ctx.lineTo(width, py);
  }
  ctx.stroke();

  const inset = 1.5;
  const size = CELL_SIZE - inset * 2;
  const { trailR, trailG, trailB } = PALETTE;

  // Draw phosphor decay trails and live cells grouped cleanly by state.
  for (let y = 0; y < rows; y++) {
    const rowOff = y * cols;
    const py = y * CELL_SIZE + inset;
    for (let x = 0; x < cols; x++) {
      const idx = rowOff + x;
      const alive = grid[idx];
      if (alive) {
        const a = age[idx];
        ctx.fillStyle = a <= 2 ? PALETTE.young : a <= 14 ? PALETTE.mature : PALETTE.ancient;
        ctx.fillRect(x * CELL_SIZE + inset, py, size, size);
      } else {
        const t = trail[idx];
        if (t > 0.04) {
          ctx.fillStyle = `rgba(${trailR}, ${trailG}, ${trailB}, ${(t * 0.42).toFixed(2)})`;
          ctx.fillRect(x * CELL_SIZE + inset + 0.8, py + 0.8, size - 1.6, size - 1.6);
        }
      }
    }
  }

  genEl.textContent = String(generation).padStart(4, '0');
  aliveEl.textContent = String(liveCount).padStart(4, '0');
}

// Interactive seeding on click or drag so visitors can inject gliders or clusters.
let painting = false;
function paintAt(event) {
  const rect = canvas.getBoundingClientRect();
  const cx = Math.floor((event.clientX - rect.left) / CELL_SIZE);
  const cy = Math.floor((event.clientY - rect.top) / CELL_SIZE);
  stamp(R_PENTOMINO, cx - 1, cy - 1);
}
canvas.addEventListener('pointerdown', (e) => {
  painting = true;
  paintAt(e);
});
window.addEventListener('pointermove', (e) => {
  if (painting) paintAt(e);
});
window.addEventListener('pointerup', () => {
  painting = false;
});

new ResizeObserver(layout).observe(hero);
layout();
draw();

let lastTime = performance.now();
let accumulator = 0;
const stepMs = 1000 / STEP_HZ;

function frame(now) {
  const dt = Math.min(400, Math.max(0, now - lastTime));
  lastTime = now;
  accumulator += dt;
  const maxSteps = 6;
  let stepsDone = 0;
  while (accumulator >= stepMs && stepsDone < maxSteps) {
    step();
    accumulator -= stepMs;
    stepsDone++;
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
