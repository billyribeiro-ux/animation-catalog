/**
 * Wave-function collapse over a pipe tile set, resolved live on canvas.
 *
 * Tiles are 4-bit connection masks (N|E|S|W); two neighbours agree if their shared edge bits
 * match. Every cell starts as a superposition of all 16 tiles and the grid resolves one
 * lowest-entropy cell at a time, propagating edge constraints outward. Uncollapsed cells draw
 * their remaining connection stubs, so the domain shrink is visible; collapsed cells draw the
 * pipe, and a completed circuit pulses a flowing dash before the grid re-seeds.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 26; // cells across
const ROWS = 14; // cells down
const COLLAPSE_RATE = 55; // cells resolved per second
const STEP_CAP = 22; // most collapses in a single frame
const FLOW_TIME = 2.6; // seconds the finished circuit pulses before reset
const FADE = 0.5; // seconds of the fade-out
// ---------------------------------------------------------------------------------------------

const EDGE = [1, 2, 4, 8]; // N E S W
const OPP = [2, 3, 0, 1];
const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readCollapsed = document.querySelector('[data-read-collapsed]');
const readEntropy = document.querySelector('[data-read-entropy]');
const readPhase = document.querySelector('[data-read-phase]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const TOTAL = COLS * ROWS;
let width = 1, height = 1, cell = 16, ox = 0, oy = 0;
const domain = new Uint16Array(TOTAL);
const queue = [];
let phase = 'collapse', phaseAt = 0, acc = 0, collapsedCount = 0, minEntropy = 16;
let rand = Math.random;
let lastCollapsed = '', lastEntropy = '', lastPhase = '';

// tile weights and per-direction compatibility masks
const POP = new Uint8Array(16);
for (let m = 1; m < 16; m++) POP[m] = POP[m >> 1] + (m & 1);
const POPD = new Uint8Array(65536); // popcount of a whole 16-bit domain
for (let v = 1; v < 65536; v++) POPD[v] = POPD[v >> 1] + (v & 1);
const WEIGHT = new Float32Array(16);
for (let m = 0; m < 16; m++) {
  const p = POP[m];
  const opposite = (m & 5) === 5 || (m & 10) === 10;
  if (p === 0) WEIGHT[m] = 12; // empty cells keep the circuit airy
  else if (p === 1) WEIGHT[m] = 0.8;
  else if (p === 2) WEIGHT[m] = opposite ? 1.1 : 0.85;
  else if (p === 3) WEIGHT[m] = 0.45;
  else WEIGHT[m] = 0.3;
}
const ALLOW = [new Uint16Array(2), new Uint16Array(2), new Uint16Array(2), new Uint16Array(2)];
for (let d = 0; d < 4; d++) {
  for (let m = 0; m < 16; m++) ALLOW[d][(m & EDGE[d]) ? 1 : 0] |= 1 << m;
}

function reset(now) {
  let seed = (Math.random() * 0xffffffff) >>> 0;
  rand = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  domain.fill(0xffff);
  collapsedCount = 0;
  acc = 0;
  // boundary cells may not point off the grid
  queue.length = 0;
  for (let i = 0; i < TOTAL; i++) queue.push(i);
  propagate();
  // the resolution wave starts from the centre of the grid
  collapseCell((ROWS >> 1) * COLS + (COLS >> 1), now);
  phase = 'collapse';
  phaseAt = now;
}

// Recompute one cell's domain from its neighbours; queue neighbours when it shrinks.
function propagate() {
  while (queue.length) {
    const i = queue.pop();
    const nd = constrain(i);
    if (nd === 0) return false;
    if (nd !== domain[i]) {
      if (POPD[domain[i]] > 1 && POPD[nd] === 1) collapsedCount++;
      domain[i] = nd;
      const x = i % COLS, y = (i / COLS) | 0;
      for (let d = 0; d < 4; d++) {
        const nx = x + DX[d], ny = y + DY[d];
        if (nx >= 0 && ny >= 0 && nx < COLS && ny < ROWS) queue.push(ny * COLS + nx);
      }
    }
  }
  return true;
}

function constrain(i) {
  const x = i % COLS, y = (i / COLS) | 0;
  let allowed = domain[i]; // never widen a cell back out; collapses stay collapsed
  for (let d = 0; d < 4; d++) {
    const nx = x + DX[d], ny = y + DY[d];
    if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) {
      allowed &= ALLOW[d][0];
    } else {
      const nd = domain[ny * COLS + nx];
      let has0 = false, has1 = false;
      for (let m = 0; m < 16 && !(has0 && has1); m++) {
        if (!(nd & (1 << m))) continue;
        if (m & EDGE[OPP[d]]) has1 = true;
        else has0 = true;
      }
      allowed &= (has0 ? ALLOW[d][0] : 0) | (has1 ? ALLOW[d][1] : 0);
    }
    if (!allowed) return 0;
  }
  return allowed;
}

function collapseCell(i, now) {
  let total = 0;
  for (let m = 0; m < 16; m++) if (domain[i] & (1 << m)) total += WEIGHT[m];
  let pick = rand() * total;
  let chosen = 15;
  for (let m = 0; m < 16; m++) {
    if (!(domain[i] & (1 << m))) continue;
    pick -= WEIGHT[m];
    if (pick <= 0) {
      chosen = m;
      break;
    }
  }
  domain[i] = 1 << chosen;
  collapsedCount++;
  queue.length = 0;
  const x = i % COLS, y = (i / COLS) | 0;
  for (let d = 0; d < 4; d++) {
    const nx = x + DX[d], ny = y + DY[d];
    if (nx >= 0 && ny >= 0 && nx < COLS && ny < ROWS) queue.push(ny * COLS + nx);
  }
  if (!propagate()) {
    phase = 'fade';
    phaseAt = now;
  }
}

function collapseStep(now) {
  let best = -1, bestE = 17;
  for (let i = 0; i < TOTAL; i++) {
    const e = POPD[domain[i]];
    if (e > 1 && e < bestE) {
      bestE = e;
      best = i;
    }
  }
  if (best === -1) {
    phase = 'flow';
    phaseAt = now;
    return;
  }
  collapseCell(best, now);
}

function update(now, dt) {
  if (phase === 'collapse') {
    acc = Math.min(acc + COLLAPSE_RATE * dt, 44);
    let steps = Math.min(Math.floor(acc), STEP_CAP);
    acc -= steps;
    while (steps-- > 0 && phase === 'collapse') collapseStep(now);
  } else if (phase === 'flow') {
    if (now - phaseAt >= FLOW_TIME) {
      phase = 'fade';
      phaseAt = now;
    }
  } else if (now - phaseAt >= FADE) {
    reset(now);
  }
}

function render(now) {
  let alpha = 1;
  if (phase === 'fade') alpha = Math.max(0, 1 - (now - phaseAt) / FADE);

  ctx.globalAlpha = 1;
  ctx.fillStyle = '#101216';
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.globalAlpha = alpha;

  // registration dots at the lattice crossings
  ctx.fillStyle = 'rgba(235, 238, 245, 0.08)';
  for (let y = 0; y <= ROWS; y++) {
    for (let x = 0; x <= COLS; x++) {
      ctx.fillRect(ox + x * cell - 0.7, oy + y * cell - 0.7, 1.4, 1.4);
    }
  }

  minEntropy = 16;
  for (let i = 0; i < TOTAL; i++) {
    const x = ox + (i % COLS) * cell;
    const y = oy + ((i / COLS) | 0) * cell;
    const cx = x + cell / 2, cy = y + cell / 2;
    const d = domain[i];
    const e = POPD[d];
    if (e === 1) {
      drawPipe(cx, cy, d);
    } else {
      if (e < minEntropy) minEntropy = e;
      let bits = 0;
      for (let m = 0; m < 16; m++) if (d & (1 << m)) bits |= m;
      const a = 0.08 + 0.26 / e;
      ctx.strokeStyle = `rgba(240, 240, 248, ${a})`;
      ctx.lineWidth = Math.max(1, cell * 0.08);
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (bits & 1) {
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx, y);
      }
      if (bits & 2) {
        ctx.moveTo(cx, cy);
        ctx.lineTo(x + cell, cy);
      }
      if (bits & 4) {
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx, y + cell);
      }
      if (bits & 8) {
        ctx.moveTo(cx, cy);
        ctx.lineTo(x, cy);
      }
      ctx.stroke();
      ctx.fillStyle = `rgba(240, 240, 248, ${a + 0.05})`;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(1.2, cell * 0.05), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // a finished circuit carries a flowing bright dash
  if (phase === 'flow') {
    const flowT = now - phaseAt;
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = Math.max(1.5, cell * 0.09);
    ctx.lineCap = 'round';
    ctx.setLineDash([cell * 0.34, cell * 0.72]);
    ctx.lineDashOffset = -flowT * cell * 2.1;
    ctx.globalAlpha = alpha * 0.9;
    ctx.beginPath();
    for (let i = 0; i < TOTAL; i++) {
      const d = domain[i];
      if (POP[d] !== 1) continue;
      const cx = ox + (i % COLS) * cell + cell / 2;
      const cy = oy + ((i / COLS) | 0) * cell + cell / 2;
      if (d & 1) {
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx, cy - cell / 2);
      }
      if (d & 2) {
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + cell / 2, cy);
      }
      if (d & 4) {
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx, cy + cell / 2);
      }
      if (d & 8) {
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx - cell / 2, cy);
      }
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();

  const label = phase === 'collapse' ? 'collapsing' : phase === 'flow' ? 'flowing' : 'resetting';
  const done = String(collapsedCount).padStart(3, '0');
  const ent = String(minEntropy === 16 ? 1 : minEntropy).padStart(2, '0');
  if (done !== lastCollapsed) {
    readCollapsed.textContent = `${done} / ${TOTAL}`;
    lastCollapsed = done;
  }
  if (ent !== lastEntropy) {
    readEntropy.textContent = ent;
    lastEntropy = ent;
  }
  if (label !== lastPhase) {
    readPhase.textContent = label;
    lastPhase = label;
  }
}

function drawPipe(cx, cy, mask) {
  const half = cell / 2;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#221a13';
  ctx.lineWidth = cell * 0.36;
  ctx.beginPath();
  if (mask & 1) {
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx, cy - half);
  }
  if (mask & 2) {
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + half, cy);
  }
  if (mask & 4) {
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx, cy + half);
  }
  if (mask & 8) {
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx - half, cy);
  }
  ctx.stroke();
  ctx.strokeStyle = '#ff7a54';
  ctx.lineWidth = cell * 0.17;
  ctx.stroke();
  ctx.fillStyle = '#ff7a54';
  ctx.beginPath();
  ctx.arc(cx, cy, cell * 0.1, 0, Math.PI * 2);
  ctx.fill();
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const pad = Math.min(width, height) * 0.055;
  cell = Math.max(10, Math.min((width - pad * 2) / COLS, (height - pad * 2) / ROWS));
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
