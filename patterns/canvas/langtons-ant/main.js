/**
 * Langton's Ant (RL rule) emerging from chaotic symmetry into diagonal 104-step highways.
 *
 * Pre-warms right past the ~10,000-step transition so the dense chaotic nest and the freshly
 * forming diagonal highway are both on screen immediately, while rapid wall-clock stepping
 * extends the highway dramatically across every frame. A second mirrored ant builds an opposing
 * corridor for balanced full-stage composition.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL_SIZE = 5; // pixel pitch of each lattice cell
const STEPS_PER_SEC = 720; // simulation steps per second per ant
const WARMUP_STEPS = 10250; // initial steps so the chaotic nest & emerging highway are visible immediately
const RESET_STEPS = 18500; // restart cleanly once the highways reach the viewport edge
const PALETTE = {
  bg: '#0d0e12',
  grid: 'rgba(244, 239, 230, 0.035)',
  litA: '#d98c2b',
  litB: '#4bb8c4',
  fresh: '#ffe3a8',
  antA: '#ff5238',
  antB: '#7af0ff',
};
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stepsEl = document.querySelector('[data-steps]');
const regimeEl = document.querySelector('[data-regime]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];

let width = 1;
let height = 1;
let cols = 1;
let rows = 1;
// Cell value: 0 = unflipped, 1 = flipped by ant 0, 2 = flipped by ant 1.
let grid = new Uint8Array(1);
// Track step when each cell was last flipped to give newly built highway teeth a bright edge.
let stampStep = new Int32Array(1);
let totalSteps = 0;

const ants = [
  { x: 0, y: 0, dir: 0, id: 1 },
  { x: 0, y: 0, dir: 2, id: 2 },
];

function resetSimulation() {
  grid.fill(0);
  stampStep.fill(0);
  totalSteps = 0;

  // Place primary ant in the right-center stage; second ant offset diagonally so its opposing
  // highway frames the upper-right / lower-center corridor cleanly without early collision.
  ants[0].x = Math.floor(cols * 0.62);
  ants[0].y = Math.floor(rows * 0.56);
  ants[0].dir = 0;

  ants[1].x = Math.floor(cols * 0.78);
  ants[1].y = Math.floor(rows * 0.34);
  ants[1].dir = 2;

  advance(WARMUP_STEPS);
}

function advance(count) {
  for (let s = 0; s < count; s++) {
    totalSteps++;
    for (let a = 0; a < ants.length; a++) {
      const ant = ants[a];
      const idx = ant.y * cols + ant.x;
      const on = grid[idx] !== 0;
      ant.dir = on ? (ant.dir + 3) & 3 : (ant.dir + 1) & 3;
      grid[idx] = on ? 0 : ant.id;
      stampStep[idx] = totalSteps;
      ant.x = (ant.x + DX[ant.dir] + cols) % cols;
      ant.y = (ant.y + DY[ant.dir] + rows) % rows;
    }
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const nextCols = Math.max(120, Math.ceil(width / CELL_SIZE));
  const nextRows = Math.max(80, Math.ceil(height / CELL_SIZE));
  if (nextCols !== cols || nextRows !== rows) {
    cols = nextCols;
    rows = nextRows;
    grid = new Uint8Array(cols * rows);
    stampStep = new Int32Array(cols * rows);
    resetSimulation();
  }
}

function draw() {
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle coordinate blueprint lines every 16 cells.
  const major = CELL_SIZE * 16;
  ctx.strokeStyle = PALETTE.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x < width; x += major) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, height);
  }
  for (let y = 0; y < height; y += major) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(width, y + 0.5);
  }
  ctx.stroke();

  const recentWindow = 420;
  const pad = 0.6;
  const size = CELL_SIZE - pad;

  for (let y = 0; y < rows; y++) {
    const rowOff = y * cols;
    const py = y * CELL_SIZE;
    for (let x = 0; x < cols; x++) {
      const idx = rowOff + x;
      const val = grid[idx];
      if (!val) continue;
      const age = totalSteps - stampStep[idx];
      if (age < recentWindow) {
        ctx.fillStyle = PALETTE.fresh;
      } else {
        ctx.fillStyle = val === 1 ? PALETTE.litA : PALETTE.litB;
      }
      ctx.fillRect(x * CELL_SIZE, py, size, size);
    }
  }

  // Highlight both ants with crisp directional reticles so their highway building reads instantly.
  for (let a = 0; a < ants.length; a++) {
    const ant = ants[a];
    const ax = ant.x * CELL_SIZE + CELL_SIZE * 0.5;
    const ay = ant.y * CELL_SIZE + CELL_SIZE * 0.5;
    const color = a === 0 ? PALETTE.antA : PALETTE.antB;

    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ax, ay, CELL_SIZE * 2.3, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ax, ay, CELL_SIZE * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }

  stepsEl.textContent = String(totalSteps).padStart(5, '0');
  regimeEl.textContent = totalSteps < 9977 ? 'Chaotic Nest' : 'Highway';
}

new ResizeObserver(layout).observe(hero);
layout();
draw();

let lastTime = performance.now();
let carry = 0;

function frame(now) {
  const dtSec = Math.min(0.35, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  carry += dtSec * STEPS_PER_SEC;
  const steps = Math.floor(carry);
  if (steps > 0) {
    carry -= steps;
    advance(steps);
    if (totalSteps >= RESET_STEPS) {
      resetSimulation();
    }
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
