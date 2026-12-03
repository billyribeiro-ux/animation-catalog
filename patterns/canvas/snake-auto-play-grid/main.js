/**
 * Autonomous snake grid with BFS pathfinding and tail-reachability safety.
 *
 * The snake plans a shortest path to food, verifies the resulting head can still reach its
 * tail (or chooses the neighbour with the largest reachable area), and interpolates smoothly
 * between discrete cells.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 22;
const ROWS = 16;
const STEPS_PER_SEC = 8.5; // discrete grid advances per second
const MAX_LENGTH = 56; // reset gracefully once the board gets packed
const WARMUP_STEPS = 42; // steps simulated before the first frame
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const lengthEl = document.querySelector('[data-length]');
const routeEl = document.querySelector('[data-route]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

let seed = 8821;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Offscreen glow sprite for food orb.
const foodGlow = (() => {
  const off = document.createElement('canvas');
  off.width = 96;
  off.height = 96;
  const gctx = off.getContext('2d');
  const g = gctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  g.addColorStop(0, 'rgba(255, 134, 92, 0.9)');
  g.addColorStop(0.45, 'rgba(255, 92, 58, 0.32)');
  g.addColorStop(1, 'rgba(255, 92, 58, 0)');
  gctx.fillStyle = g;
  gctx.fillRect(0, 0, 96, 96);
  return off;
})();

let width = 1280;
let height = 720;
let scale = 1;
const board = { x: 520, y: 60, w: 680, h: 600, cell: 30 };

let snake = [];
let prevSnake = [];
let food = { x: 14, y: 8 };
let plannedPath = [];
let bursts = [];
let pulsePhase = 0;
let eatFlash = 0;

const keyOf = (x, y) => y * COLS + x;
const inBounds = (x, y) => x >= 0 && x < COLS && y >= 0 && y < ROWS;

function spawnFood() {
  const occupied = new Set(snake.map((s) => keyOf(s.x, s.y)));
  const free = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (!occupied.has(keyOf(x, y))) free.push({ x, y });
    }
  }
  if (!free.length) return;
  food = free[Math.floor(rand() * free.length)];
}

function bfs(start, goal, blocked) {
  const queue = [start];
  const parent = new Map();
  const startKey = keyOf(start.x, start.y);
  const goalKey = keyOf(goal.x, goal.y);
  parent.set(startKey, -1);

  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const ck = keyOf(cur.x, cur.y);
    if (ck === goalKey) {
      const path = [];
      let k = goalKey;
      while (k !== startKey) {
        path.push({ x: k % COLS, y: Math.floor(k / COLS) });
        k = parent.get(k);
      }
      path.reverse();
      return path;
    }
    for (let i = 0; i < 4; i++) {
      const nx = cur.x + DIRS[i][0];
      const ny = cur.y + DIRS[i][1];
      if (!inBounds(nx, ny)) continue;
      const nk = keyOf(nx, ny);
      if (parent.has(nk) || (blocked.has(nk) && nk !== goalKey)) continue;
      parent.set(nk, ck);
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

function floodArea(start, blocked) {
  const seen = new Set([keyOf(start.x, start.y)]);
  const queue = [start];
  for (let i = 0; i < queue.length; i++) {
    const cur = queue[i];
    for (let d = 0; d < 4; d++) {
      const nx = cur.x + DIRS[d][0];
      const ny = cur.y + DIRS[d][1];
      if (!inBounds(nx, ny)) continue;
      const nk = keyOf(nx, ny);
      if (seen.has(nk) || blocked.has(nk)) continue;
      seen.add(nk);
      queue.push({ x: nx, y: ny });
    }
  }
  return seen.size;
}

function chooseNextCell() {
  const head = snake[0];
  const tail = snake[snake.length - 1];
  const blocked = new Set();
  for (let i = 0; i < snake.length - 1; i++) blocked.add(keyOf(snake[i].x, snake[i].y));

  const toFood = bfs(head, food, blocked);
  if (toFood && toFood.length > 0) {
    // Verify tail remains reachable after taking the first move.
    const next = toFood[0];
    const nextBlocked = new Set();
    nextBlocked.add(keyOf(next.x, next.y));
    const willEat = next.x === food.x && next.y === food.y;
    const keepCount = willEat ? snake.length - 1 : snake.length - 2;
    for (let i = 0; i < keepCount; i++) nextBlocked.add(keyOf(snake[i].x, snake[i].y));
    if (bfs(next, tail, nextBlocked)) {
      plannedPath = toFood;
      return next;
    }
  }

  // Fallback: chase tail or pick neighbour with largest open flood-fill area.
  plannedPath = [];
  let best = null;
  let bestScore = -1;
  for (let d = 0; d < 4; d++) {
    const nx = head.x + DIRS[d][0];
    const ny = head.y + DIRS[d][1];
    if (!inBounds(nx, ny) || blocked.has(keyOf(nx, ny))) continue;
    const area = floodArea({ x: nx, y: ny }, blocked);
    const distTail = Math.abs(nx - tail.x) + Math.abs(ny - tail.y);
    const score = area * 10 - distTail;
    if (score > bestScore) {
      bestScore = score;
      best = { x: nx, y: ny };
    }
  }
  return best;
}

function initSnake() {
  const cx = Math.floor(COLS * 0.35);
  const cy = Math.floor(ROWS * 0.5);
  snake = [];
  for (let i = 0; i < 6; i++) snake.push({ x: cx - i, y: cy });
  prevSnake = snake.map((s) => ({ ...s }));
  plannedPath = [];
  bursts = [];
  spawnFood();
}

function stepGrid() {
  prevSnake = snake.map((s) => ({ ...s }));
  const next = chooseNextCell();
  if (!next || snake.length >= MAX_LENGTH) {
    initSnake();
    return;
  }
  const ate = next.x === food.x && next.y === food.y;
  snake.unshift(next);
  if (ate) {
    prevSnake.push({ ...prevSnake[prevSnake.length - 1] });
    eatFlash = 1;
    bursts.push({ x: food.x, y: food.y, life: 1 });
    spawnFood();
  } else {
    snake.pop();
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.max(0.65, Math.min(1.25, Math.min(width / 1280, height / 720)));

  const margin = Math.round(44 * scale);
  const availX = Math.round(width * 0.41);
  const availW = Math.max(280, width - availX - margin);
  const availH = Math.max(240, height - margin * 2);
  board.cell = Math.floor(Math.min(availW / COLS, availH / ROWS));
  board.w = board.cell * COLS;
  board.h = board.cell * ROWS;
  board.x = Math.round(availX + (availW - board.w) * 0.5);
  board.y = Math.round((height - board.h) * 0.5);
}

function draw(alpha, timeSec) {
  ctx.fillStyle = '#07100e';
  ctx.fillRect(0, 0, width, height);

  const cell = board.cell;
  const cx = (gx) => board.x + (gx + 0.5) * cell;
  const cy = (gy) => board.y + (gy + 0.5) * cell;

  // Board surface and outer hairline.
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(board.x - 10, board.y - 10, board.w + 20, board.h + 20, 14 * scale);
  ctx.fillStyle = '#0b1815';
  ctx.fill();
  ctx.strokeStyle = 'rgba(78, 242, 161, 0.16)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Crisp grid lines & subtle intersection dots.
  ctx.strokeStyle = 'rgba(78, 242, 161, 0.06)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= COLS; x++) {
    const px = board.x + x * cell;
    ctx.moveTo(px, board.y);
    ctx.lineTo(px, board.y + board.h);
  }
  for (let y = 0; y <= ROWS; y++) {
    const py = board.y + y * cell;
    ctx.moveTo(board.x, py);
    ctx.lineTo(board.x + board.w, py);
  }
  ctx.stroke();

  // Planned BFS route dotted preview.
  if (plannedPath.length > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(78, 242, 161, 0.28)';
    ctx.lineWidth = 2 * scale;
    ctx.setLineDash([4 * scale, 6 * scale]);
    ctx.beginPath();
    const headX = prevSnake[0].x + (snake[0].x - prevSnake[0].x) * alpha;
    const headY = prevSnake[0].y + (snake[0].y - prevSnake[0].y) * alpha;
    ctx.moveTo(cx(headX), cy(headY));
    for (let i = 0; i < plannedPath.length; i++) {
      ctx.lineTo(cx(plannedPath[i].x), cy(plannedPath[i].y));
    }
    ctx.stroke();
    ctx.restore();
  }

  // Eat ripple rings.
  for (let i = bursts.length - 1; i >= 0; i--) {
    const b = bursts[i];
    ctx.save();
    ctx.strokeStyle = `rgba(255, 134, 92, ${Math.max(0, b.life * 0.85)})`;
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    ctx.arc(cx(b.x), cy(b.y), cell * (0.4 + (1 - b.life) * 1.5), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Pulsing food orb with pre-rendered glow.
  const fx = cx(food.x);
  const fy = cy(food.y);
  const pulse = 1 + 0.14 * Math.sin(timeSec * 6.5);
  const gSize = cell * 3.1 * pulse;
  ctx.drawImage(foodGlow, fx - gSize * 0.5, fy - gSize * 0.5, gSize, gSize);
  ctx.fillStyle = '#ff6b4a';
  ctx.beginPath();
  ctx.arc(fx, fy, cell * 0.28 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff0e6';
  ctx.beginPath();
  ctx.arc(fx - cell * 0.06, fy - cell * 0.06, cell * 0.09, 0, Math.PI * 2);
  ctx.fill();

  // Interpolated smooth snake spine.
  const pts = [];
  for (let i = 0; i < snake.length; i++) {
    const prev = prevSnake[Math.min(i, prevSnake.length - 1)];
    const cur = snake[i];
    pts.push({
      x: cx(prev.x + (cur.x - prev.x) * alpha),
      y: cy(prev.y + (cur.y - prev.y) * alpha),
    });
  }

  // Draw tapered body segments from tail to head.
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = pts.length - 1; i > 0; i--) {
    const t = 1 - i / Math.max(1, pts.length);
    const wave = Math.max(0, Math.sin(t * 7 - pulsePhase) * eatFlash);
    const r = Math.round(22 + 56 * t + 110 * wave);
    const g = Math.round(145 + 100 * t + 10 * wave);
    const b = Math.round(126 + 38 * t);
    ctx.strokeStyle = `rgb(${r},${g},${b})`;
    ctx.lineWidth = cell * (0.44 + 0.24 * t);
    ctx.beginPath();
    ctx.moveTo(pts[i].x, pts[i].y);
    ctx.lineTo(pts[i - 1].x, pts[i - 1].y);
    ctx.stroke();
  }

  // Head highlight and directional eyes.
  const head = pts[0];
  const neck = pts[1] || head;
  const dirAngle = Math.atan2(head.y - neck.y, head.x - neck.x);
  ctx.fillStyle = '#7affbe';
  ctx.beginPath();
  ctx.arc(head.x, head.y, cell * 0.36, 0, Math.PI * 2);
  ctx.fill();

  const eyeOff = cell * 0.14;
  const eyeFwd = cell * 0.12;
  const perpX = -Math.sin(dirAngle) * eyeOff;
  const perpY = Math.cos(dirAngle) * eyeOff;
  const fwdX = Math.cos(dirAngle) * eyeFwd;
  const fwdY = Math.sin(dirAngle) * eyeFwd;
  ctx.fillStyle = '#07100e';
  ctx.beginPath();
  ctx.arc(head.x + fwdX + perpX, head.y + fwdY + perpY, cell * 0.08, 0, Math.PI * 2);
  ctx.arc(head.x + fwdX - perpX, head.y + fwdY - perpY, cell * 0.08, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  lengthEl.textContent = String(snake.length).padStart(2, '0');
  routeEl.textContent = `${String(plannedPath.length).padStart(2, '0')} hops`;
}

initSnake();
for (let i = 0; i < WARMUP_STEPS; i++) stepGrid();
new ResizeObserver(layout).observe(hero);
layout();
draw(0, 0);

let lastTime = performance.now();
let stepAccum = 0;
const stepDur = 1 / STEPS_PER_SEC;

function frame(now) {
  const dt = Math.min(0.45, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  stepAccum += dt;
  while (stepAccum >= stepDur) {
    stepGrid();
    stepAccum -= stepDur;
  }
  pulsePhase += dt * 10;
  eatFlash = Math.max(0, eatFlash - dt * 1.4);
  for (let i = bursts.length - 1; i >= 0; i--) {
    bursts[i].life -= dt * 1.5;
    if (bursts[i].life <= 0) bursts.splice(i, 1);
  }
  draw(stepAccum / stepDur, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
