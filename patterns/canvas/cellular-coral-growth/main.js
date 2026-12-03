/**
 * Cellular coral growth via diffusion-limited aggregation (DLA).
 *
 * Brownian particles drift inward toward a central seed and calcify when they contact an
 * existing cell on a spatial occupancy grid. An initial colony is grown on startup so the first
 * frame already displays delicate coral branching, then wall-clock-paced growth extends the
 * luminous tendrils outward in real time alongside drifting plankton walkers.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL_SIZE = 5; // grid spacing in CSS pixels for coral branches
const GRID_DIM = 128; // spatial occupancy grid width & height (centered on seed)
const INITIAL_CELLS = 280; // coral cells pre-grown before the first frame
const MAX_CELLS = 1450; // upper limit before colony resets gently
const GROWTH_RATE = 290; // target new calcified cells attached per second
const WALKER_COUNT = 180; // visible drifting Brownian particles around the colony
const CENTER_X_RATIO = 0.64; // horizontal colony center on wide screens
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const nodesEl = document.querySelector('[data-nodes]');
const walkersEl = document.querySelector('[data-walkers]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const HALF = GRID_DIM >> 1;

let width = 1;
let height = 1;
let cx = 0;
let cy = 0;
let scale = 1;
let startTime = -1;
let lastTime = 0;
let glowSprite = null;
let bgGrad = null;

// Deterministic PRNG for balanced, reproducible coral structure.
let seed = 8821;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const grid = new Int16Array(GRID_DIM * GRID_DIM);
const cells = [];
const walkers = [];
let maxRadius = 2;

function buildGlow() {
  const size = 48;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const g = off.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(130, 255, 236, 0.9)');
  grad.addColorStop(0.35, 'rgba(255, 132, 112, 0.35)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return off;
}
glowSprite = buildGlow();

function resetColony() {
  grid.fill(-1);
  cells.length = 0;
  maxRadius = 2;

  // Seed at grid center.
  const idx = HALF * GRID_DIM + HALF;
  grid[idx] = 0;
  cells.push({ gx: 0, gy: 0, px: 0, py: 0, dist: 0, born: 0 });
}

function findNeighbor(gx, gy) {
  const ix = gx + HALF;
  const iy = gy + HALF;
  for (let dy = -1; dy <= 1; dy++) {
    const ny = iy + dy;
    if (ny < 1 || ny >= GRID_DIM - 1) continue;
    const row = ny * GRID_DIM;
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      const nx = ix + dx;
      if (nx < 1 || nx >= GRID_DIM - 1) continue;
      const hit = grid[row + nx];
      if (hit !== -1) return hit;
    }
  }
  return -1;
}

function attachOneCell(nowSec) {
  if (cells.length >= MAX_CELLS) return false;
  const spawnR = Math.min(HALF - 4, maxRadius + 5);
  const killR = Math.min(HALF - 2, spawnR + 18);

  for (let attempt = 0; attempt < 24; attempt++) {
    const angle = rand() * Math.PI * 2;
    let x = Math.round(Math.cos(angle) * spawnR);
    let y = Math.round(Math.sin(angle) * spawnR);

    for (let step = 0; step < 360; step++) {
      const parentIdx = findNeighbor(x, y);
      if (parentIdx !== -1 && grid[(y + HALF) * GRID_DIM + (x + HALF)] === -1) {
        const parent = cells[parentIdx];
        const dist = Math.hypot(x, y);
        const cellIdx = cells.length;
        grid[(y + HALF) * GRID_DIM + (x + HALF)] = cellIdx;
        cells.push({
          gx: x,
          gy: y,
          px: parent.gx,
          py: parent.gy,
          dist,
          born: nowSec,
        });
        if (dist > maxRadius) maxRadius = dist;
        return true;
      }

      // Slight inward radial bias keeps DLA crisp and fast.
      const r = Math.hypot(x, y) || 1;
      const biasX = -x / r;
      const biasY = -y / r;
      const dir = rand();
      if (dir < 0.25) x += 1;
      else if (dir < 0.5) x -= 1;
      else if (dir < 0.75) y += 1;
      else y -= 1;

      if (rand() < 0.14) {
        x += Math.round(biasX);
        y += Math.round(biasY);
      }

      if (Math.hypot(x, y) > killR || Math.abs(x) >= HALF - 2 || Math.abs(y) >= HALF - 2) {
        break;
      }
    }
  }
  return false;
}

function initWalkers() {
  walkers.length = 0;
  for (let i = 0; i < WALKER_COUNT; i++) {
    const a = rand() * Math.PI * 2;
    const r = 16 + rand() * 44;
    walkers.push({
      x: Math.cos(a) * r,
      y: Math.sin(a) * r,
      vx: (rand() - 0.5) * 14,
      vy: (rand() - 0.5) * 14,
      size: 1.1 + rand() * 1.7,
      phase: rand() * Math.PI * 2,
    });
  }
}

resetColony();
for (let i = 0; i < INITIAL_CELLS; i++) attachOneCell(-2);
initWalkers();
if (walkersEl) walkersEl.textContent = String(WALKER_COUNT);

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  cx = width >= 900 ? width * CENTER_X_RATIO : width * 0.5;
  cy = height * 0.5;
  scale = Math.min(width / 1280, height / 720) * 1.05;

  bgGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.max(width, height) * 0.55);
  bgGrad.addColorStop(0, 'rgba(18, 56, 68, 0.45)');
  bgGrad.addColorStop(0.55, 'rgba(7, 22, 34, 0.25)');
  bgGrad.addColorStop(1, 'rgba(4, 11, 18, 0)');
}

function render(nowSec) {
  if (startTime < 0) {
    startTime = nowSec;
    lastTime = nowSec;
  }
  const elapsed = nowSec - startTime;
  const dt = Math.min(0.4, Math.max(0, nowSec - lastTime));
  lastTime = nowSec;

  // Grow coral proportionally to wall-clock elapsed time.
  const targetCells = Math.min(MAX_CELLS, INITIAL_CELLS + Math.floor(elapsed * GROWTH_RATE));
  let guard = 0;
  while (cells.length < targetCells && guard < 120) {
    if (!attachOneCell(nowSec)) break;
    guard++;
  }

  // Update visible drifting plankton walkers.
  const bound = Math.min(HALF - 2, maxRadius + 24);
  for (let i = 0; i < walkers.length; i++) {
    const w = walkers[i];
    w.vx += (Math.sin(nowSec * 1.9 + w.phase + i) * 18 - w.x * 0.28) * dt;
    w.vy += (Math.cos(nowSec * 1.6 + w.phase * 1.3) * 18 - w.y * 0.28) * dt;
    w.vx *= Math.pow(0.28, dt);
    w.vy *= Math.pow(0.28, dt);
    w.x += w.vx * dt;
    w.y += w.vy * dt;
    const d = Math.hypot(w.x, w.y);
    if (d < Math.max(8, maxRadius * 0.55) || d > bound) {
      const a = (i * 2.39996 + nowSec * 0.7) % (Math.PI * 2);
      const r = maxRadius + 6 + (i % 14);
      w.x = Math.cos(a) * r;
      w.y = Math.sin(a) * r;
    }
  }

  if (nodesEl) nodesEl.textContent = String(cells.length).padStart(4, '0');

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#040b12';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  const stepPx = CELL_SIZE * scale;

  // Faint current rings around growth boundary.
  ctx.strokeStyle = 'rgba(94, 234, 212, 0.1)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, (maxRadius + 5) * stepPx, 0, Math.PI * 2);
  ctx.stroke();

  // Draw coral skeleton branches with radial color gradient from warm coral heart to cyan tips.
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  const pulseR = ((nowSec * 22) % (maxRadius + 18));

  for (let i = 1; i < cells.length; i++) {
    const c = cells[i];
    const ratio = Math.min(1, c.dist / Math.max(18, maxRadius));
    const x1 = cx + c.px * stepPx;
    const y1 = cy + c.py * stepPx;
    const x2 = cx + c.gx * stepPx;
    const y2 = cy + c.gy * stepPx;

    const wave = Math.exp(-(((c.dist - pulseR) / 4.5) ** 2));
    const age = nowSec - c.born;
    const fresh = age >= 0 && age < 0.9 ? 1 - age / 0.9 : 0;

    // Color transitions from deep coral-amber (#ff6f61) at core to luminous aqua (#5ef2dc) at tips.
    const hue = 10 + ratio * 158;
    const light = 54 + wave * 24 + fresh * 22;
    const alpha = 0.56 + wave * 0.34 + fresh * 0.3;

    ctx.strokeStyle = `hsla(${hue}, 92%, ${light}%, ${Math.min(1, alpha)})`;
    ctx.lineWidth = Math.max(1.2, (3.1 - ratio * 1.65) * scale + fresh * 1.2);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    if (fresh > 0.25) {
      const gs = (14 + fresh * 14) * scale;
      ctx.globalAlpha = fresh * 0.85;
      ctx.drawImage(glowSprite, x2 - gs / 2, y2 - gs / 2, gs, gs);
      ctx.globalAlpha = 1;
    }
  }

  // Luminous seed core.
  const coreSize = 36 * scale;
  ctx.drawImage(glowSprite, cx - coreSize / 2, cy - coreSize / 2, coreSize, coreSize);

  // Drifting mineral walker particles.
  for (let i = 0; i < walkers.length; i++) {
    const w = walkers[i];
    const wx = cx + w.x * stepPx;
    const wy = cy + w.y * stepPx;
    const twinkle = 0.45 + 0.55 * Math.sin(nowSec * 3.1 + w.phase);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 168, 138, 0.72)' : 'rgba(110, 246, 228, 0.65)';
    ctx.globalAlpha = twinkle * 0.78;
    ctx.beginPath();
    ctx.arc(wx, wy, w.size * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
