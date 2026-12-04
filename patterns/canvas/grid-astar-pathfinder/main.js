/**
 * A* pathfinder, expanded live on canvas.
 *
 * The board regenerates wall rectangles each round, then A* expands a fixed budget of nodes
 * per frame from wall-clock time: closed cells are tinted by their g-cost so the search reads
 * as a growing wave, the open set is the bright frontier. When the goal pops, the optimal
 * route is traced by a marker before the board fades and a new maze of walls is dealt.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 44; // cells across
const ROWS = 24; // cells down
const SEARCH_RATE = 190; // node expansions per second
const STEP_CAP = 55; // most expansions in a single frame
const TRACE_TIME = 1.5; // seconds the route marker takes to reach the goal
const HOLD = 1.5; // seconds the found route rests before the fade
const FADE = 0.55; // seconds of the fade-out
const OBSTACLES = 13; // wall rectangles dealt per round
// ---------------------------------------------------------------------------------------------

const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readExpanded = document.querySelector('[data-read-expanded]');
const readOpen = document.querySelector('[data-read-open]');
const readPhase = document.querySelector('[data-read-phase]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const TOTAL = COLS * ROWS;
const START_X = 1, START_Y = ROWS - 2;
const GOAL_X = COLS - 2, GOAL_Y = 1;
const START = START_Y * COLS + START_X;
const GOAL = GOAL_Y * COLS + GOAL_X;

let width = 1, height = 1, cell = 12, ox = 0, oy = 0;
const blocked = new Uint8Array(TOTAL);
const closed = new Uint8Array(TOTAL);
const inOpen = new Uint8Array(TOTAL);
const gScore = new Float32Array(TOTAL);
const fScore = new Float32Array(TOTAL);
const parent = new Int32Array(TOTAL);
const open = [];
let phase = 'search', phaseAt = 0, acc = 0;
let expansions = 0, maxG = 1, route = null;
let rand = Math.random;
let lastExpanded = '', lastOpen = '', lastPhase = '';

// g-cost ramp, quantised so the frame loop only assigns pre-built colour strings.
const RAMP = [];
for (let k = 0; k < 24; k++) {
  const t = k / 23;
  const r = Math.round(18 + t * 29);
  const g = Math.round(50 + t * 129);
  const b = Math.round(90 + t * 68);
  RAMP.push(`rgba(${r}, ${g}, ${b}, 0.62)`);
}

const glow = document.createElement('canvas');
glow.width = glow.height = 128;
{
  const g = glow.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 210, 130, 0.85)');
  grad.addColorStop(0.4, 'rgba(255, 178, 84, 0.25)');
  grad.addColorStop(1, 'rgba(255, 178, 84, 0)');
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
  dealWalls();
  beginSearch(now);
}

function dealWalls() {
  for (let attempt = 0; attempt < 24; attempt++) {
    blocked.fill(0);
    for (let k = 0; k < OBSTACLES; k++) {
      const w = 2 + ((rand() * 7) | 0);
      const h = 1 + ((rand() * 4) | 0);
      const x = (rand() * (COLS - w)) | 0;
      const y = (rand() * (ROWS - h)) | 0;
      for (let yy = y; yy < y + h; yy++) {
        for (let xx = x; xx < x + w; xx++) blocked[yy * COLS + xx] = 1;
      }
    }
    clearAround(START_X, START_Y);
    clearAround(GOAL_X, GOAL_Y);
    if (reachable()) return;
  }
  blocked.fill(0);
}

function clearAround(cx, cy) {
  for (let y = cy - 2; y <= cy + 2; y++) {
    for (let x = cx - 2; x <= cx + 2; x++) {
      if (x >= 0 && y >= 0 && x < COLS && y < ROWS) blocked[y * COLS + x] = 0;
    }
  }
}

function reachable() {
  const seen = new Uint8Array(TOTAL);
  const stack = [START];
  seen[START] = 1;
  while (stack.length) {
    const cur = stack.pop();
    if (cur === GOAL) return true;
    const cx = cur % COLS, cy = (cur / COLS) | 0;
    for (let d = 0; d < 4; d++) {
      const nx = cx + DX[d], ny = cy + DY[d];
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const ni = ny * COLS + nx;
      if (!blocked[ni] && !seen[ni]) {
        seen[ni] = 1;
        stack.push(ni);
      }
    }
  }
  return false;
}

function beginSearch(now) {
  gScore.fill(Infinity);
  fScore.fill(Infinity);
  closed.fill(0);
  inOpen.fill(0);
  parent.fill(-1);
  open.length = 0;
  gScore[START] = 0;
  fScore[START] = Math.abs(GOAL_X - START_X) + Math.abs(GOAL_Y - START_Y);
  open.push(START);
  inOpen[START] = 1;
  expansions = 0;
  maxG = 1;
  route = null;
  acc = 0;
  phase = 'search';
  phaseAt = now;
}

function buildRoute(now) {
  route = [];
  let cur = GOAL;
  while (cur !== START && cur !== -1) {
    route.push(cur);
    cur = parent[cur];
  }
  route.push(START);
  route.reverse();
  phase = 'trace';
  phaseAt = now;
}

function searchStep(now) {
  let bi = 0;
  for (let k = 1; k < open.length; k++) {
    if (fScore[open[k]] < fScore[open[bi]]) bi = k;
  }
  const cur = open[bi];
  open[bi] = open[open.length - 1];
  open.pop();
  inOpen[cur] = 0;
  if (closed[cur]) return; // stale duplicate
  closed[cur] = 1;
  expansions++;
  if (cur === GOAL) {
    buildRoute(now);
    return;
  }
  const g = gScore[cur];
  if (g > maxG) maxG = g;
  const cx = cur % COLS, cy = (cur / COLS) | 0;
  for (let d = 0; d < 4; d++) {
    const nx = cx + DX[d], ny = cy + DY[d];
    if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
    const ni = ny * COLS + nx;
    if (blocked[ni] || closed[ni]) continue;
    const ng = g + 1;
    if (ng < gScore[ni]) {
      gScore[ni] = ng;
      fScore[ni] = ng + Math.abs(GOAL_X - nx) + Math.abs(GOAL_Y - ny);
      parent[ni] = cur;
      if (!inOpen[ni]) {
        open.push(ni);
        inOpen[ni] = 1;
      }
    }
  }
}

function update(now, dt) {
  if (phase === 'search') {
    acc = Math.min(acc + SEARCH_RATE * dt, 96);
    let steps = Math.min(Math.floor(acc), STEP_CAP);
    acc -= steps;
    while (steps-- > 0 && phase === 'search') {
      if (!open.length) {
        dealWalls();
        beginSearch(now);
        return;
      }
      searchStep(now);
    }
  } else if (phase === 'trace') {
    if (now - phaseAt >= TRACE_TIME) {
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
  ctx.fillStyle = '#0a1524';
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.globalAlpha = alpha;

  // registration dots on free cells
  ctx.fillStyle = 'rgba(126, 168, 215, 0.15)';
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const i = y * COLS + x;
      if (blocked[i]) continue;
      ctx.fillRect(centerX(i) - 0.8, centerY(i) - 0.8, 1.6, 1.6);
    }
  }

  // walls
  ctx.fillStyle = '#e6ebf2';
  for (let i = 0; i < TOTAL; i++) {
    if (!blocked[i]) continue;
    ctx.fillRect(ox + (i % COLS) * cell - 0.5, oy + ((i / COLS) | 0) * cell - 0.5, cell + 1, cell + 1);
  }

  // closed cells, tinted by g-cost: the expanding wave
  for (let i = 0; i < TOTAL; i++) {
    if (!closed[i]) continue;
    const t = Math.min(1, gScore[i] / maxG);
    ctx.fillStyle = RAMP[(t * 23) | 0];
    ctx.fillRect(ox + (i % COLS) * cell + 1, oy + ((i / COLS) | 0) * cell + 1, cell - 2, cell - 2);
  }

  // open set: the bright frontier, tethered to its parent
  ctx.strokeStyle = 'rgba(255, 178, 84, 0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < TOTAL; i++) {
    if (!inOpen[i] || parent[i] < 0) continue;
    ctx.moveTo(centerX(parent[i]), centerY(parent[i]));
    ctx.lineTo(centerX(i), centerY(i));
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 178, 84, 0.95)';
  for (let i = 0; i < TOTAL; i++) {
    if (!inOpen[i]) continue;
    ctx.fillRect(ox + (i % COLS) * cell + cell * 0.2, oy + ((i / COLS) | 0) * cell + cell * 0.2, cell * 0.6, cell * 0.6);
  }

  // the traced route
  if (route && (phase === 'trace' || phase === 'hold')) {
    const p = phase === 'trace' ? Math.min(1, (now - phaseAt) / TRACE_TIME) : 1;
    const pe = p * p * (3 - 2 * p);
    const pos = pe * (route.length - 1);
    const full = Math.floor(pos);
    const tip = route[full];
    const next = route[Math.min(route.length - 1, full + 1)];
    const tx = centerX(tip) + (centerX(next) - centerX(tip)) * (pos - full);
    const ty = centerY(tip) + (centerY(next) - centerY(tip)) * (pos - full);
    ctx.strokeStyle = '#ffd23f';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(3, cell * 0.34);
    ctx.globalAlpha = alpha * 0.16;
    ctx.beginPath();
    for (let k = 0; k <= full; k++) {
      const i = route[k];
      if (k === 0) ctx.moveTo(centerX(i), centerY(i));
      else ctx.lineTo(centerX(i), centerY(i));
    }
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.globalAlpha = alpha;
    ctx.lineWidth = Math.max(1.5, cell * 0.16);
    ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha * 0.45;
    ctx.drawImage(glow, tx - cell * 1.7, ty - cell * 1.7, cell * 3.4, cell * 3.4);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#ffdf8a';
    ctx.beginPath();
    ctx.arc(tx, ty, Math.max(2.5, cell * 0.18), 0, Math.PI * 2);
    ctx.fill();
  }

  // depot and goal posts
  ctx.strokeStyle = '#4fd6c8';
  ctx.lineWidth = Math.max(1.5, cell * 0.1);
  ctx.strokeRect(centerX(START) - cell * 0.3, centerY(START) - cell * 0.3, cell * 0.6, cell * 0.6);
  ctx.strokeStyle = '#ffb84d';
  ctx.beginPath();
  ctx.arc(centerX(GOAL), centerY(GOAL), cell * (0.3 + 0.07 * Math.sin(now * 4.4)), 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  const label = phase === 'search' ? 'searching' : phase === 'trace' ? 'route found' : phase === 'hold' ? 'route found' : 'resetting';
  const exp = String(expansions).padStart(3, '0');
  const opn = String(open.length).padStart(3, '0');
  if (exp !== lastExpanded) {
    readExpanded.textContent = exp;
    lastExpanded = exp;
  }
  if (opn !== lastOpen) {
    readOpen.textContent = opn;
    lastOpen = opn;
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
  cell = Math.max(5, Math.min((width - pad * 2) / COLS, (height - pad * 2) / ROWS));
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
