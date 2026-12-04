/**
 * Recursive-backtracker maze, carved live on canvas.
 *
 * Walls live in a Uint8Array bitmask (N|E|S|W). The backtracker is advanced a budget of steps
 * per frame derived from wall-clock time, so a slow renderer still shows steady growth. The
 * active stack renders as the glowing frontier; when carving ends, BFS finds the true exit
 * corridor and a marker runs it before the maze fades and regenerates from a fresh seed.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 34; // cells across
const ROWS = 19; // cells down
const CARVE_RATE = 130; // cells the backtracker processes per second
const STEP_CAP = 48; // most carve steps in a single frame
const RUN_TIME = 2.4; // seconds the exit marker takes to traverse the maze
const HOLD = 1.6; // seconds the solved maze rests before the fade
const FADE = 0.6; // seconds of the fade-out
const HEAD_PULSE = 1.1; // cycles per second of the frontier head's glow pulse
// ---------------------------------------------------------------------------------------------

const N = 1, E = 2, S = 4, W = 8;
const DIRS = [
  { bit: N, dx: 0, dy: -1, opp: S },
  { bit: E, dx: 1, dy: 0, opp: W },
  { bit: S, dx: 0, dy: 1, opp: N },
  { bit: W, dx: -1, dy: 0, opp: E },
];

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readCarved = document.querySelector('[data-read-carved]');
const readStack = document.querySelector('[data-read-stack]');
const readPhase = document.querySelector('[data-read-phase]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const TOTAL = COLS * ROWS;
let width = 1, height = 1, cell = 12, ox = 0, oy = 0;
let walls, visited, onStack, stack, carvedCount;
let phase = 'carve', phaseAt = 0, runPath = null, acc = 0;
let rand = Math.random;
let lastCarved = '', lastStack = '', lastPhase = '';

// Pre-rendered glow sprite blitted for the frontier head and the exit marker.
const glow = document.createElement('canvas');
glow.width = glow.height = 128;
{
  const g = glow.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 190, 110, 0.9)');
  grad.addColorStop(0.35, 'rgba(255, 158, 66, 0.28)');
  grad.addColorStop(1, 'rgba(255, 158, 66, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
}

function reset(now) {
  let seed = (Math.random() * 0xffffffff) >>> 0;
  rand = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  walls = new Uint8Array(TOTAL).fill(15);
  visited = new Uint8Array(TOTAL);
  onStack = new Uint8Array(TOTAL);
  const startCell = TOTAL - 1; // carve from the corner away from the headline
  stack = [startCell];
  visited[startCell] = 1;
  onStack[startCell] = 1;
  carvedCount = 1;
  runPath = null;
  acc = 0;
  phase = 'carve';
  phaseAt = now;
}

function endCarve(now) {
  const parent = new Int32Array(TOTAL).fill(-1);
  const queue = new Int32Array(TOTAL);
  let head = 0, tail = 0;
  const startCell = TOTAL - 1;
  queue[tail++] = startCell;
  parent[startCell] = startCell;
  const goal = 0;
  while (head < tail) {
    const cur = queue[head++];
    if (cur === goal) break;
    const cx = cur % COLS, cy = (cur / COLS) | 0;
    for (let k = 0; k < 4; k++) {
      const d = DIRS[k];
      if (walls[cur] & d.bit) continue;
      const ni = (cy + d.dy) * COLS + cx + d.dx;
      if (parent[ni] === -1) {
        parent[ni] = cur;
        queue[tail++] = ni;
      }
    }
  }
  runPath = [];
  let cur = goal;
  while (cur !== startCell && cur !== -1) {
    runPath.push(cur);
    cur = parent[cur];
  }
  runPath.push(startCell);
  runPath.reverse();
  phase = 'run';
  phaseAt = now;
}

function carveStep(now) {
  const cur = stack[stack.length - 1];
  const cx = cur % COLS, cy = (cur / COLS) | 0;
  const options = [];
  for (let k = 0; k < 4; k++) {
    const d = DIRS[k];
    const nx = cx + d.dx, ny = cy + d.dy;
    if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
    const ni = ny * COLS + nx;
    if (!visited[ni]) options.push([ni, d]);
  }
  if (options.length) {
    const pick = options[(rand() * options.length) | 0];
    const ni = pick[0], d = pick[1];
    walls[cur] &= ~d.bit;
    walls[ni] &= ~d.opp;
    visited[ni] = 1;
    onStack[ni] = 1;
    stack.push(ni);
    carvedCount++;
  } else {
    const popped = stack.pop();
    onStack[popped] = 0;
    if (!stack.length) endCarve(now);
  }
}

function update(now, dt) {
  if (phase === 'carve') {
    acc = Math.min(acc + CARVE_RATE * dt, 96);
    let steps = Math.min(Math.floor(acc), STEP_CAP);
    acc -= steps;
    while (steps-- > 0 && phase === 'carve') carveStep(now);
  } else if (phase === 'run') {
    if (now - phaseAt >= RUN_TIME) {
      phase = 'hold';
      phaseAt = now;
    }
  } else if (phase === 'hold') {
    if (now - phaseAt >= HOLD) {
      phase = 'fade';
      phaseAt = now;
    }
  } else if (now - phaseAt >= FADE) {
    reset(now);
  }
}

function render(now) {
  const centerX = (i) => ox + (i % COLS) * cell + cell / 2;
  const centerY = (i) => oy + ((i / COLS) | 0) * cell + cell / 2;
  let alpha = 1;
  if (phase === 'fade') alpha = Math.max(0, 1 - (now - phaseAt) / FADE);

  ctx.globalAlpha = 1;
  ctx.fillStyle = '#0a0e16';
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.globalAlpha = alpha;

  // visited cells and the glowing frontier stack
  for (let i = 0; i < TOTAL; i++) {
    if (!visited[i]) continue;
    const x = ox + (i % COLS) * cell;
    const y = oy + ((i / COLS) | 0) * cell;
    ctx.fillStyle = onStack[i] ? 'rgba(255, 168, 82, 0.13)' : 'rgba(120, 146, 210, 0.05)';
    ctx.fillRect(x, y, cell, cell);
  }

  // the exit corridor and its running marker
  if (runPath && (phase === 'run' || phase === 'hold')) {
    const p = phase === 'run' ? Math.min(1, (now - phaseAt) / RUN_TIME) : 1;
    const pe = p * p * (3 - 2 * p);
    const pos = pe * (runPath.length - 1);
    const full = Math.floor(pos);
    const tip = runPath[full];
    const next = runPath[Math.min(runPath.length - 1, full + 1)];
    const tx = centerX(tip) + (centerX(next) - centerX(tip)) * (pos - full);
    const ty = centerY(tip) + (centerY(next) - centerY(tip)) * (pos - full);
    ctx.strokeStyle = '#f4f1ea';
    ctx.lineWidth = Math.max(2, cell * 0.24);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let k = 0; k <= full; k++) {
      const i = runPath[k];
      if (k === 0) ctx.moveTo(centerX(i), centerY(i));
      else ctx.lineTo(centerX(i), centerY(i));
    }
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha * 0.4;
    ctx.drawImage(glow, tx - cell * 1.7, ty - cell * 1.7, cell * 3.4, cell * 3.4);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#ffb85c';
    ctx.beginPath();
    ctx.arc(tx, ty, Math.max(2.5, cell * 0.2), 0, Math.PI * 2);
    ctx.fill();
  }

  // walls
  ctx.strokeStyle = 'rgba(224, 230, 242, 0.55)';
  ctx.lineWidth = Math.max(1, cell * 0.09);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const i = y * COLS + x;
      const px = ox + x * cell;
      const py = oy + y * cell;
      if (walls[i] & N) {
        ctx.moveTo(px, py);
        ctx.lineTo(px + cell, py);
      }
      if (walls[i] & W) {
        ctx.moveTo(px, py);
        ctx.lineTo(px, py + cell);
      }
      if (x === COLS - 1) {
        ctx.moveTo(px + cell, py);
        ctx.lineTo(px + cell, py + cell);
      }
      if (y === ROWS - 1) {
        ctx.moveTo(px, py + cell);
        ctx.lineTo(px + cell, py + cell);
      }
    }
  }
  ctx.stroke();

  // frontier head with its pulsing glow
  if (phase === 'carve' && stack.length) {
    const head = stack[stack.length - 1];
    const hx = centerX(head), hy = centerY(head);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha * (0.55 + 0.3 * Math.sin(now * HEAD_PULSE * Math.PI * 2));
    ctx.drawImage(glow, hx - cell * 2.4, hy - cell * 2.4, cell * 4.8, cell * 4.8);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#ffb85c';
    ctx.fillRect(hx - cell * 0.16, hy - cell * 0.16, cell * 0.32, cell * 0.32);
  }

  // entry and exit posts
  ctx.fillStyle = '#ffb85c';
  ctx.fillRect(centerX(TOTAL - 1) - cell * 0.18, centerY(TOTAL - 1) - cell * 0.18, cell * 0.36, cell * 0.36);
  ctx.strokeStyle = '#f4f1ea';
  ctx.lineWidth = Math.max(1.5, cell * 0.1);
  ctx.strokeRect(centerX(0) - cell * 0.3, centerY(0) - cell * 0.3, cell * 0.6, cell * 0.6);
  ctx.restore();

  const label = phase === 'carve' ? 'carving' : phase === 'run' ? 'tracing exit' : phase === 'hold' ? 'solved' : 'resetting';
  const carved = String(carvedCount).padStart(3, '0');
  const depth = String(stack.length).padStart(3, '0');
  if (carved !== lastCarved) {
    readCarved.textContent = `${carved} / ${TOTAL}`;
    lastCarved = carved;
  }
  if (depth !== lastStack) {
    readStack.textContent = depth;
    lastStack = depth;
  }
  if (label !== lastPhase) {
    readPhase.textContent = label;
    lastPhase = label;
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const pad = Math.min(width, height) * 0.055;
  cell = Math.max(4, Math.min((width - pad * 2) / COLS, (height - pad * 2) / ROWS));
  ox = (width - cell * COLS) / 2;
  oy = (height - cell * ROWS) / 2;
}

new ResizeObserver(layout).observe(hero);
layout();
reset(performance.now() / 1000);
render(performance.now() / 1000);

let lastMs = performance.now();
function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.34, Math.max(0, (nowMs - lastMs) / 1000));
  lastMs = nowMs;
  update(now, dt);
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
