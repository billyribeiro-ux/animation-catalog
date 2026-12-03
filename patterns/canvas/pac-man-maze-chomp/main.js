/**
 * Pac-Man maze chomp with autonomous pellet navigation and BFS ghost pursuit.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PAC_SPEED = 5.4; // tiles per second for the yellow chomper
const GHOST_SPEED = 4.25; // tiles per second for pursuing ghosts
const CHOMP_RATE = 6.2; // chomp open/close cycles per second
const WARMUP_SECONDS = 2.6; // seconds simulated before the opening frame
// ---------------------------------------------------------------------------------------------

// 19x15 classic symmetric corridor maze (# = wall, . = pellet, o = power orb, space = empty)
const MAZE_TEMPLATE = [
  '###################',
  '#o.......#.......o#',
  '#.##.###.#.###.##.#',
  '#.................#',
  '#.##.#.#####.#.##.#',
  '#....#...#...#....#',
  '####.### # ###.####',
  '   #.#       #.#   ',
  '####.# ## ## #.####',
  '#........#........#',
  '#.##.###.#.###.##.#',
  '#o.#..... .....#.o#',
  '##.#.#.#####.#.#.##',
  '#....#...#...#....#',
  '###################',
];

const ROWS = MAZE_TEMPLATE.length;
const COLS = MAZE_TEMPLATE[0].length;
const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const pelletsEl = document.querySelector('[data-pellets]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const STEP = 1 / 60;

let width = 1280;
let height = 720;
let scale = 1;
const board = { x: 500, y: 48, w: 720, h: 580, cell: 36 };

let walls = [];
let pellets = [];
let totalPellets = 0;
let eatenPellets = 0;
let simTime = 0;
let crumbs = [];

const pac = { gx: 9, gy: 11, tx: 9, ty: 11, progress: 1, dx: 1, dy: 0, angle: 0 };
const ghosts = [
  { name: 'blinky', color: '#ef4444', gx: 9, gy: 7, tx: 9, ty: 7, progress: 1, dx: 1, dy: 0, lead: 0 },
  { name: 'pinky', color: '#f472b6', gx: 8, gy: 7, tx: 8, ty: 7, progress: 1, dx: -1, dy: 0, lead: 3 },
  { name: 'inky', color: '#22d3ee', gx: 10, gy: 7, tx: 10, ty: 7, progress: 1, dx: 0, dy: -1, lead: -2 },
  { name: 'clyde', color: '#fb923c', gx: 9, gy: 6, tx: 9, ty: 6, progress: 1, dx: 0, dy: 1, lead: 1 },
];

const isWall = (x, y) => x < 0 || x >= COLS || y < 0 || y >= ROWS || walls[y][x];
const keyOf = (x, y) => y * COLS + x;

function initMaze() {
  walls = [];
  pellets = [];
  totalPellets = 0;
  eatenPellets = 0;
  crumbs = [];
  for (let y = 0; y < ROWS; y++) {
    const wRow = [];
    const pRow = [];
    for (let x = 0; x < COLS; x++) {
      const ch = MAZE_TEMPLATE[y][x];
      wRow.push(ch === '#');
      const p = ch === '.' ? 1 : ch === 'o' ? 2 : 0;
      pRow.push(p);
      if (p > 0) totalPellets++;
    }
    walls.push(wRow);
    pellets.push(pRow);
  }
  pac.gx = 9;
  pac.gy = 11;
  pac.tx = 10;
  pac.ty = 11;
  pac.progress = 0;
  pac.dx = 1;
  pac.dy = 0;
  pac.angle = 0;

  const starts = [
    [9, 5],
    [7, 7],
    [11, 7],
    [9, 7],
  ];
  ghosts.forEach((g, idx) => {
    g.gx = starts[idx][0];
    g.gy = starts[idx][1];
    g.tx = g.gx;
    g.ty = g.gy;
    g.progress = 1;
  });
}

function bfsNextStep(sx, sy, goalFn, avoidSet) {
  const queue = [[sx, sy]];
  const firstStep = new Map();
  const seen = new Set([keyOf(sx, sy)]);

  for (let head = 0; head < queue.length; head++) {
    const [cx, cy] = queue[head];
    const ck = keyOf(cx, cy);
    if (head > 0 && goalFn(cx, cy)) return firstStep.get(ck);
    for (let d = 0; d < 4; d++) {
      const nx = cx + DIRS[d][0];
      const ny = cy + DIRS[d][1];
      if (isWall(nx, ny)) continue;
      const nk = keyOf(nx, ny);
      if (seen.has(nk) || (avoidSet && avoidSet.has(nk))) continue;
      seen.add(nk);
      firstStep.set(nk, head === 0 ? [nx, ny] : firstStep.get(ck));
      queue.push([nx, ny]);
    }
  }
  return null;
}

function choosePacNext() {
  const danger = new Set();
  for (let i = 0; i < ghosts.length; i++) {
    const g = ghosts[i];
    danger.add(keyOf(g.tx, g.ty));
    danger.add(keyOf(g.gx, g.gy));
  }

  // Prefer nearest pellet while avoiding cells occupied by ghosts.
  let next = bfsNextStep(pac.gx, pac.gy, (x, y) => pellets[y][x] > 0, danger);
  if (!next) {
    // Fallback: pick open neighbor farthest from the closest ghost.
    let best = null;
    let bestDist = -1;
    for (let d = 0; d < 4; d++) {
      const nx = pac.gx + DIRS[d][0];
      const ny = pac.gy + DIRS[d][1];
      if (isWall(nx, ny)) continue;
      let minG = Infinity;
      for (let i = 0; i < ghosts.length; i++) {
        minG = Math.min(minG, Math.hypot(nx - ghosts[i].tx, ny - ghosts[i].ty));
      }
      if (minG > bestDist) {
        bestDist = minG;
        best = [nx, ny];
      }
    }
    next = best;
  }
  if (next) {
    pac.dx = next[0] - pac.gx;
    pac.dy = next[1] - pac.gy;
    pac.tx = next[0];
    pac.ty = next[1];
    pac.angle = Math.atan2(pac.dy, pac.dx);
    pac.progress = 0;
  }
}

function chooseGhostNext(g) {
  // Aim slightly ahead of chomper depending on ghost personality lead offset.
  const aimX = Math.max(1, Math.min(COLS - 2, pac.tx + pac.dx * g.lead));
  const aimY = Math.max(1, Math.min(ROWS - 2, pac.ty + pac.dy * g.lead));
  let next = bfsNextStep(g.gx, g.gy, (x, y) => x === aimX && y === aimY, null);
  if (!next) next = bfsNextStep(g.gx, g.gy, (x, y) => x === pac.tx && y === pac.ty, null);
  if (!next) {
    for (let d = 0; d < 4; d++) {
      const nx = g.gx + DIRS[d][0];
      const ny = g.gy + DIRS[d][1];
      if (!isWall(nx, ny)) {
        next = [nx, ny];
        break;
      }
    }
  }
  if (next) {
    g.dx = next[0] - g.gx;
    g.dy = next[1] - g.gy;
    g.tx = next[0];
    g.ty = next[1];
    g.progress = 0;
  }
}

function step(dt) {
  simTime += dt;

  // Move Pac-Man smoothly between grid tiles.
  pac.progress += PAC_SPEED * dt;
  if (pac.progress >= 1) {
    pac.gx = pac.tx;
    pac.gy = pac.ty;
    if (pellets[pac.gy][pac.gx] > 0) {
      const power = pellets[pac.gy][pac.gx] === 2;
      pellets[pac.gy][pac.gx] = 0;
      eatenPellets++;
      crumbs.push({
        x: pac.gx,
        y: pac.gy,
        r: power ? 0.5 : 0.25,
        life: 1,
      });
      if (eatenPellets >= totalPellets - 4) {
        initMaze();
        return;
      }
    }
    choosePacNext();
  }

  // Move each ghost via BFS pursuit.
  const px = pac.gx + (pac.tx - pac.gx) * pac.progress;
  const py = pac.gy + (pac.ty - pac.gy) * pac.progress;

  for (let i = 0; i < ghosts.length; i++) {
    const g = ghosts[i];
    g.progress += GHOST_SPEED * (0.94 + i * 0.04) * dt;
    if (g.progress >= 1) {
      g.gx = g.tx;
      g.gy = g.ty;
      chooseGhostNext(g);
    }
    const gx = g.gx + (g.tx - g.gx) * g.progress;
    const gy = g.gy + (g.ty - g.gy) * g.progress;
    // If a ghost catches Pac-Man, cleanly teleport ghost back to the central house so chase never stalls.
    if (Math.hypot(gx - px, gy - py) < 0.45) {
      g.gx = 9;
      g.gy = 7;
      g.tx = 9;
      g.ty = 7;
      g.progress = 1;
    }
  }

  for (let i = crumbs.length - 1; i >= 0; i--) {
    crumbs[i].life -= dt * 2.5;
    if (crumbs[i].life <= 0) crumbs.splice(i, 1);
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.max(0.65, Math.min(1.25, Math.min(width / 1280, height / 720)));

  const margin = Math.round(42 * scale);
  const availX = Math.round(width * 0.39);
  const availW = Math.max(360, width - availX - margin);
  const availH = Math.max(300, height - margin * 2);
  board.cell = Math.floor(Math.min(availW / COLS, availH / ROWS));
  board.w = board.cell * COLS;
  board.h = board.cell * ROWS;
  board.x = Math.round(availX + (availW - board.w) * 0.5);
  board.y = Math.round((height - board.h) * 0.5);
}

function drawGhost(x, y, r, color, dx, dy) {
  ctx.save();
  ctx.translate(x, y);
  // Rounded dome + wavy hem.
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, -r * 0.12, r, Math.PI, 0, false);
  ctx.lineTo(r, r * 0.85);
  const wave = Math.sin(simTime * 14) * r * 0.14;
  ctx.lineTo(r * 0.5, r * 0.62 + wave);
  ctx.lineTo(0, r * 0.88);
  ctx.lineTo(-r * 0.5, r * 0.62 - wave);
  ctx.lineTo(-r, r * 0.85);
  ctx.closePath();
  ctx.fill();

  // Expressive directional eyes.
  const ex = r * 0.34;
  const ey = -r * 0.18;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-ex, ey, r * 0.28, 0, Math.PI * 2);
  ctx.arc(ex, ey, r * 0.28, 0, Math.PI * 2);
  ctx.fill();

  const lookX = dx * r * 0.12;
  const lookY = dy * r * 0.12;
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(-ex + lookX, ey + lookY, r * 0.14, 0, Math.PI * 2);
  ctx.arc(ex + lookX, ey + lookY, r * 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function draw() {
  ctx.fillStyle = '#060918';
  ctx.fillRect(0, 0, width, height);

  const cs = board.cell;
  const cx = (gx) => board.x + (gx + 0.5) * cs;
  const cy = (gy) => board.y + (gy + 0.5) * cs;

  // Maze housing panel.
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(board.x - 14, board.y - 14, board.w + 28, board.h + 28, 16 * scale);
  ctx.fillStyle = '#090f26';
  ctx.fill();
  ctx.strokeStyle = 'rgba(96, 165, 250, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Glowing maze wall blocks.
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (!walls[y][x]) continue;
      const wx = board.x + x * cs + 2;
      const wy = board.y + y * cs + 2;
      const ws = cs - 4;
      ctx.fillStyle = '#132458';
      ctx.beginPath();
      ctx.roundRect(wx, wy, ws, ws, 5 * scale);
      ctx.fill();
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }

  // Pellets & pulsing power orbs.
  const orbPulse = 1 + 0.24 * Math.sin(simTime * 7);
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const p = pellets[y][x];
      if (!p) continue;
      const px = cx(x);
      const py = cy(y);
      if (p === 1) {
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.arc(px, py, Math.max(2.2, cs * 0.09), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(255, 214, 10, 0.26)';
        ctx.beginPath();
        ctx.arc(px, py, cs * 0.32 * orbPulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff5b8';
        ctx.beginPath();
        ctx.arc(px, py, cs * 0.19 * orbPulse, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Chomped pellet rings.
  for (let i = 0; i < crumbs.length; i++) {
    const c = crumbs[i];
    ctx.strokeStyle = `rgba(255, 214, 10, ${Math.max(0, c.life * 0.7)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx(c.x), cy(c.y), cs * (c.r + (1 - c.life) * 0.45), 0, Math.PI * 2);
    ctx.stroke();
  }

  // Ghosts.
  for (let i = 0; i < ghosts.length; i++) {
    const g = ghosts[i];
    const gx = cx(g.gx + (g.tx - g.gx) * g.progress);
    const gy = cy(g.gy + (g.ty - g.gy) * g.progress);
    drawGhost(gx, gy, cs * 0.39, g.color, g.dx, g.dy);
  }

  // Yellow chomper with oscillating jaw wedge.
  const px = cx(pac.gx + (pac.tx - pac.gx) * pac.progress);
  const py = cy(pac.gy + (pac.ty - pac.gy) * pac.progress);
  const mouth = 0.08 + 0.44 * Math.abs(Math.sin(simTime * Math.PI * CHOMP_RATE));
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(pac.angle);
  ctx.fillStyle = '#ffd60a';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, cs * 0.41, mouth, Math.PI * 2 - mouth);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.restore();

  pelletsEl.textContent = `${String(eatenPellets).padStart(2, '0')} / ${totalPellets}`;
}

initMaze();
for (let i = 0; i < Math.round(WARMUP_SECONDS / STEP); i++) step(STEP);

new ResizeObserver(layout).observe(hero);
layout();
draw();

let lastTime = performance.now();
let accum = 0;

function frame(now) {
  const dt = Math.min(0.4, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  accum += dt;
  while (accum >= STEP) {
    step(STEP);
    accum -= STEP;
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
