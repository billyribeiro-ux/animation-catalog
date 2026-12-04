/**
 * A pinned Game of Life board, one generation per scroll step.
 *
 * The seed — a staggered fleet of gliders on parallel lanes plus a cluster of oscillators
 * and still-lifes — is simulated once at load for STEPS generations on a 96×54 torus, and
 * every generation is cached. Scroll progress is quantised into those steps, so scrubbing
 * advances the board discretely: gliders cross the grid between stepped states, newborn
 * cells flash coral and cells lost to the rule fade back. The page is a pure function of
 * progress and redraws only when the step or the size changes.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 96;
const ROWS = 54;
const STEPS = 240; // generations simulated and cached at load
const SEED = {
  // Gliders travel down-right; lanes are parallel and staggered, so the fleet never collides.
  glider: [[1, 0], [2, 1], [0, 2], [1, 2], [2, 2]],
  lanes: [
    { start: [3, 3], offsets: [0, 12, 24] },
    { start: [10, 1], offsets: [0, 16] },
    { start: [1, 12], offsets: [0, 10, 20] },
    { start: [18, 6], offsets: [0, 14] },
  ],
  // A humming corner: blinker, beacon, toad, beehive, boat, block — lanes avoid these rows.
  statics: [
    [6, 30], [7, 30], [8, 30],
    [2, 34], [3, 34], [2, 35], [5, 36], [4, 37], [5, 37],
    [9, 38], [10, 38], [11, 38], [8, 39], [9, 39], [10, 39],
    [4, 42], [5, 42], [3, 43], [6, 43], [4, 44], [5, 44],
    [11, 44], [12, 44], [11, 45], [13, 45], [12, 46],
    [1, 46], [2, 46], [1, 47], [2, 47],
  ],
};
const COLOR_ALIVE = '#1d4e89';
const COLOR_BORN = '#d94f30';
const COLOR_DYING = 'rgba(29, 78, 137, 0.28)';
const COLOR_BG = '#f7fafc';
const COLOR_GRID = 'rgba(29, 78, 137, 0.12)';
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const genReadout = document.querySelector('[data-gen]');
const popReadout = document.querySelector('[data-pop]');
const ticks = [...document.querySelectorAll('[data-ticks] span')];
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 2;
let height = 2;
let boardX = 0;
let boardY = 0;
let cell = 8;

function seedGrid() {
  const g = new Uint8Array(COLS * ROWS);
  const put = (x, y) => {
    g[((y % ROWS) + ROWS) % ROWS * COLS + ((x % COLS) + COLS) % COLS] = 1;
  };
  SEED.lanes.forEach(({ start, offsets }) => {
    offsets.forEach((o) => SEED.glider.forEach(([dx, dy]) => put(start[0] + dx + o, start[1] + dy + o)));
  });
  SEED.statics.forEach(([x, y]) => put(x, y));
  return g;
}

function stepGeneration(g) {
  const n = new Uint8Array(COLS * ROWS);
  for (let y = 0; y < ROWS; y++) {
    const ym = (y - 1 + ROWS) % ROWS;
    const yp = (y + 1) % ROWS;
    for (let x = 0; x < COLS; x++) {
      const xm = (x - 1 + COLS) % COLS;
      const xp = (x + 1) % COLS;
      const sum =
        g[ym * COLS + xm] + g[ym * COLS + x] + g[ym * COLS + xp] +
        g[y * COLS + xm] + g[y * COLS + xp] +
        g[yp * COLS + xm] + g[yp * COLS + x] + g[yp * COLS + xp];
      const i = y * COLS + x;
      n[i] = g[i] ? (sum === 2 || sum === 3 ? 1 : 0) : sum === 3 ? 1 : 0;
    }
  }
  return n;
}

// Simulate and cache every generation once.
const generations = [];
const populations = new Uint16Array(STEPS);
{
  let g = seedGrid();
  for (let gen = 0; gen < STEPS; gen++) {
    generations.push(g);
    let sum = 0;
    for (let i = 0; i < g.length; i++) sum += g[i];
    populations[gen] = sum;
    g = stepGeneration(g);
  }
}

function drawBoardFrame() {
  ctx.clearRect(0, 0, width, height);
  const bw = cell * COLS;
  const bh = cell * ROWS;
  ctx.fillStyle = COLOR_BG;
  ctx.fillRect(boardX, boardY, bw, bh);
  ctx.strokeStyle = COLOR_GRID;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= COLS; x++) {
    const px = Math.round(boardX + x * cell) + 0.5;
    ctx.moveTo(px, boardY);
    ctx.lineTo(px, boardY + bh);
  }
  for (let y = 0; y <= ROWS; y++) {
    const py = Math.round(boardY + y * cell) + 0.5;
    ctx.moveTo(boardX, py);
    ctx.lineTo(boardX + bw, py);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(20, 41, 63, 0.4)';
  ctx.strokeRect(boardX - 0.5, boardY - 0.5, bw + 1, bh + 1);
}

function drawGeneration(gen) {
  drawBoardFrame();
  const prev = gen > 0 ? generations[gen - 1] : generations[0];
  const now = generations[gen];
  const s = Math.max(2, cell - 1);
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const i = y * COLS + x;
      const alive = now[i];
      const was = prev[i];
      if (!alive && !was) continue;
      const px = boardX + x * cell;
      const py = boardY + y * cell;
      if (alive && was) {
        ctx.fillStyle = COLOR_ALIVE;
        ctx.fillRect(px + (cell - s) / 2, py + (cell - s) / 2, s, s);
      } else if (alive) {
        ctx.fillStyle = COLOR_BORN;
        ctx.fillRect(px + (cell - s) / 2, py + (cell - s) / 2, s, s);
      } else {
        ctx.fillStyle = COLOR_DYING;
        const d = Math.max(2, cell * 0.45);
        ctx.fillRect(px + (cell - d) / 2, py + (cell - d) / 2, d, d);
      }
    }
  }
}

function layout() {
  width = Math.max(2, window.innerWidth);
  height = Math.max(2, window.innerHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const left = Math.min(width * 0.36, 460);
  const availW = width - left - Math.max(60, width * 0.08);
  const availH = height * 0.68;
  cell = Math.max(3, Math.min(availW / COLS, availH / ROWS));
  boardX = Math.round(left + (availW - cell * COLS) / 2);
  boardY = Math.round((height - cell * ROWS) / 2);
}

let lastGen = -1;
let currentProgress = 0;
function render(p) {
  const gen = Math.min(STEPS - 1, Math.floor(p * STEPS));
  const tick = Math.min(ticks.length - 1, Math.floor(p * ticks.length));
  ticks.forEach((el, i) => el.classList.toggle('on', i === tick));
  genReadout.textContent = `${String(gen).padStart(3, '0')} / ${STEPS}`;
  popReadout.textContent = String(populations[gen]).padStart(3, '0');
  if (gen === lastGen) return;
  lastGen = gen;
  drawGeneration(gen);
}

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    currentProgress = self.progress;
    render(currentProgress);
  },
});

window.addEventListener('resize', () => {
  layout();
  lastGen = -1;
  render(currentProgress);
});

layout();
render(0);
