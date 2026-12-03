/**
 * Hexagonal cellular automaton. Pre-computes a cycle of six-fold symmetric Generations-rule
 * states on an axial hex grid so any wall-clock timestamp renders a crisp crystal generation
 * with smooth facet interpolation between steps.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRID_RADIUS = 19; // axial hex rings from the center nucleus
const MAX_STATE = 5; // 5 = active crystal front, 4..1 = cooling facets, 0 = empty
const STEPS_PER_SEC = 2.6; // automaton generations per second
const CYCLE_START = 4; // first generation shown in the loop so crystal is already blooming
const CYCLE_END = 22; // final generation before the lattice recycles cleanly
const CENTER_X = 0.63; // lattice center x (fraction of viewport width)
const CENTER_Y = 0.5; // lattice center y (fraction of viewport height)
const PALETTE = [
  'rgba(20, 28, 43, 0)',
  '#c9d8e8',
  '#8eb4d6',
  '#4880b5',
  '#1d4e89',
  '#0f2442',
];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const genEl = document.querySelector('[data-gen]');
const liveEl = document.querySelector('[data-live]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Axial neighbor directions on a pointy-top hex grid.
const DIRS = [
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, 0],
  [-1, 1],
  [0, 1],
];

// Build flat index table for all hex cells within GRID_RADIUS.
const cells = [];
const indexMap = new Map();
const keyOf = (q, r) => `${q},${r}`;

for (let q = -GRID_RADIUS; q <= GRID_RADIUS; q++) {
  const r1 = Math.max(-GRID_RADIUS, -q - GRID_RADIUS);
  const r2 = Math.min(GRID_RADIUS, -q + GRID_RADIUS);
  for (let r = r1; r <= r2; r++) {
    const idx = cells.length;
    cells.push({
      q,
      r,
      ux: Math.sqrt(3) * (q + r * 0.5),
      uy: 1.5 * r,
      neighbors: [],
    });
    indexMap.set(keyOf(q, r), idx);
  }
}

for (let i = 0; i < cells.length; i++) {
  const c = cells[i];
  for (let d = 0; d < 6; d++) {
    const ni = indexMap.get(keyOf(c.q + DIRS[d][0], c.r + DIRS[d][1]));
    if (ni !== undefined) c.neighbors.push(ni);
  }
}

// Pre-compute every generation in [0..CYCLE_END] deterministically (B13 / S23 / 6 states).
const history = [];
let state = new Uint8Array(cells.length);
state[indexMap.get('0,0')] = MAX_STATE;
history.push(state);

for (let step = 1; step <= CYCLE_END; step++) {
  const next = new Uint8Array(cells.length);
  for (let i = 0; i < cells.length; i++) {
    const cur = state[i];
    let aliveN = 0;
    const ns = cells[i].neighbors;
    for (let j = 0; j < ns.length; j++) {
      if (state[ns[j]] === MAX_STATE) aliveN++;
    }
    if (cur === 0) {
      if (aliveN === 1 || aliveN === 3) next[i] = MAX_STATE;
    } else if (cur === MAX_STATE) {
      next[i] = aliveN === 2 || aliveN === 3 ? MAX_STATE : MAX_STATE - 1;
    } else {
      next[i] = cur - 1;
    }
  }
  history.push(next);
  state = next;
}

// Pre-compute unit pointy-top hex vertices.
const HEX_VX = new Float32Array(6);
const HEX_VY = new Float32Array(6);
for (let i = 0; i < 6; i++) {
  const a = (Math.PI / 3) * i - Math.PI / 6;
  HEX_VX[i] = Math.cos(a);
  HEX_VY[i] = Math.sin(a);
}

let width = 1;
let height = 1;
let hexSize = 12;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  hexSize = Math.min(width * 0.42, height * 0.46) / (GRID_RADIUS * 1.56);
}

function drawHex(cx, cy, r) {
  ctx.beginPath();
  ctx.moveTo(cx + HEX_VX[0] * r, cy + HEX_VY[0] * r);
  for (let k = 1; k < 6; k++) {
    ctx.lineTo(cx + HEX_VX[k] * r, cy + HEX_VY[k] * r);
  }
  ctx.closePath();
}

function render(elapsed) {
  const span = CYCLE_END - CYCLE_START;
  const fStep = CYCLE_START + ((elapsed * STEPS_PER_SEC) % span);
  const g0 = Math.floor(fStep);
  const g1 = Math.min(CYCLE_END, g0 + 1);
  const frac = fStep - g0;
  const ease = frac * frac * (3 - 2 * frac);

  const s0 = history[g0];
  const s1 = history[g1];
  const ox = width * CENTER_X;
  const oy = height * CENTER_Y;

  ctx.globalAlpha = 1;
  ctx.fillStyle = '#f3f0e8';
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural background lattice.
  ctx.strokeStyle = 'rgba(20, 28, 43, 0.065)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  const bgR = hexSize * 0.94;
  for (let i = 0; i < cells.length; i++) {
    const px = ox + cells[i].ux * hexSize;
    const py = oy + cells[i].uy * hexSize;
    ctx.moveTo(px + HEX_VX[0] * bgR, py + HEX_VY[0] * bgR);
    for (let k = 1; k < 6; k++) ctx.lineTo(px + HEX_VX[k] * bgR, py + HEX_VY[k] * bgR);
    ctx.closePath();
  }
  ctx.stroke();

  // Draw active and cooling crystal facets with smooth birth/decay scaling.
  let liveCount = 0;
  for (let i = 0; i < cells.length; i++) {
    const v0 = s0[i];
    const v1 = s1[i];
    if (v0 === 0 && v1 === 0) continue;

    const px = ox + cells[i].ux * hexSize;
    const py = oy + cells[i].uy * hexSize;
    const val = v0 + (v1 - v0) * ease;
    if (v1 === MAX_STATE) liveCount++;

    const stateIdx = Math.max(1, Math.min(MAX_STATE, Math.round(val)));
    const scale = v0 === 0 ? 0.25 + 0.7 * ease : v1 === 0 ? 0.95 * (1 - ease) : 0.72 + (val / MAX_STATE) * 0.24;
    if (scale < 0.05) continue;

    drawHex(px, py, hexSize * scale);
    ctx.fillStyle = PALETTE[stateIdx];
    ctx.fill();

    // Inner bevel highlight on crisp crystal front cells.
    if (stateIdx >= MAX_STATE - 1) {
      drawHex(px, py, hexSize * scale * 0.48);
      ctx.fillStyle = stateIdx === MAX_STATE ? '#7ec4f2' : 'rgba(243, 240, 232, 0.25)';
      ctx.fill();
    }
  }

  genEl.textContent = String(g0).padStart(3, '0');
  liveEl.textContent = String(liveCount).padStart(3, '0');
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

const start = performance.now();
function frame(now) {
  render((now - start) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
