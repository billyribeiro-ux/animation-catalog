/**
 * Diffusion-limited aggregation, grown live. Five seed grains sit on a rock shelf; a cloud
 * of walkers random-walks through a coarse occupancy grid with a slight inward and upward
 * bias, and any walker that touches the colony freezes into it, one 2px grain at a time.
 * Stuck grains are painted once onto an accumulating offscreen canvas, coloured by their
 * distance from their seed (deep red core to pale tips), so the per-frame cost stays flat
 * no matter how large the colony grows. The most recent grains shimmer, plankton motes drift,
 * and the walker cloud itself stays visible as suspended dust.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL = 2; // px per occupancy cell (one grain)
const SEED_COUNT = 5; // seed grains along the rock shelf
const WALKERS = 90; // grains in suspension at any moment
const GROW_RATE = 95; // grains that freeze per second
const WARMUP_GRAINS = 7200; // colony size already grown when the page opens
const MAX_GRAINS = 26000; // growth stops for good at this size
const STICK_CHANCE = 0.86; // probability a touching grain actually sticks
const TIPS = 260; // recent grains that keep shimmering
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;

const RAMP_STOPS = [
  [84, 24, 14],
  [140, 44, 20],
  [194, 74, 32],
  [232, 119, 58],
  [255, 171, 110],
  [255, 217, 176],
];
const RAMP = [];
for (let i = 0; i < 32; i++) {
  const p = (i / 31) * (RAMP_STOPS.length - 1);
  const k = Math.min(RAMP_STOPS.length - 2, Math.floor(p));
  const f = p - k;
  const a = RAMP_STOPS[k];
  const b = RAMP_STOPS[k + 1];
  RAMP.push(`rgb(${Math.round(a[0] + (b[0] - a[0]) * f)}, ${Math.round(a[1] + (b[1] - a[1]) * f)}, ${Math.round(a[2] + (b[2] - a[2]) * f)})`);
}

const tipSprite = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 16;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(8, 8, 0, 8, 8, 8);
  grad.addColorStop(0, 'rgba(255, 226, 190, 0.9)');
  grad.addColorStop(1, 'rgba(255, 160, 90, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 16, 16);
  return c;
})();

let width = 1;
let height = 1;
let backdrop = null;
let growth = null;
let gctx = null;
let gw = 0;
let gh = 0;
let grid = null;
let seeds = [];
let walkers = [];
let wIdx = 0;
let grains = 0;
let tips = new Float32Array(TIPS * 3);
let tipIdx = 0;
let armPx = 0;

function respawn(i) {
  const w = walkers[i];
  const s = seeds[w.si];
  const maxRad = Math.min(gw, gh) * 0.46;
  for (let tries = 0; tries < 7; tries++) {
    const ang = Math.random() * TAU;
    const rad = Math.min(maxRad, s.r + 4 + Math.random() * 9);
    const x = Math.round(s.x + Math.cos(ang) * rad);
    const y = Math.round(s.y + Math.sin(ang) * rad);
    if (x > 1 && x < gw - 2 && y > 1 && y < gh - 2) {
      w.x = x;
      w.y = y;
      return;
    }
  }
  w.x = Math.min(gw - 2, Math.max(1, Math.round(s.x)));
  w.y = Math.min(gh - 2, Math.max(1, Math.round(s.y - 6)));
}

function deposit(x, y, si) {
  const idx = y * gw + x;
  if (grid[idx]) return;
  grid[idx] = 1;
  grains++;
  const s = seeds[si];
  const dist = Math.hypot(x - s.x, y - s.y);
  if (dist > s.r) s.r = dist;
  if (dist * CELL > armPx) armPx = Math.round(dist * CELL);
  const shade = Math.min(1, dist / Math.max(14, s.r));
  gctx.fillStyle = RAMP[(shade * 31) | 0];
  gctx.fillRect(x * CELL - 0.5, y * CELL - 0.5, CELL + 1, CELL + 1);
  const ti = tipIdx * 3;
  tips[ti] = x * CELL;
  tips[ti + 1] = y * CELL;
  tips[ti + 2] = grains;
  tipIdx = (tipIdx + 1) % TIPS;
}

function advance(i) {
  const w = walkers[i];
  const s = seeds[w.si];
  let x = w.x;
  let y = w.y;
  const r1 = Math.random();
  let dx;
  let dy;
  if (r1 < 0.34) {
    dx = Math.sign(s.x - x) || 1;
    dy = 0;
  } else if (r1 < 0.48) {
    dx = 0;
    dy = -1;
  } else {
    dx = ((Math.random() * 3) | 0) - 1;
    dy = ((Math.random() * 3) | 0) - 1;
    if (!dx && !dy) dx = 1;
  }
  x += dx;
  y += dy;
  if (x < 1 || x >= gw - 1 || y < 1 || y >= gh - 1) {
    respawn(i);
    return;
  }
  const row = y * gw;
  const rowUp = (y - 1) * gw;
  const rowDown = (y + 1) * gw;
  if (grid[rowUp + x - 1] || grid[rowUp + x] || grid[rowUp + x + 1] || grid[row + x - 1] || grid[row + x + 1] || grid[rowDown + x - 1] || grid[rowDown + x] || grid[rowDown + x + 1]) {
    if (Math.random() < STICK_CHANCE) {
      deposit(x, y, w.si);
      respawn(i);
      return;
    }
  }
  w.x = x;
  w.y = y;
}

function build() {
  gw = Math.ceil(width / CELL);
  gh = Math.ceil(height / CELL);
  grid = new Uint8Array(gw * gh);
  grains = 0;
  tipIdx = 0;
  tips = new Float32Array(TIPS * 3);
  armPx = 0;

  growth = document.createElement('canvas');
  growth.width = canvas.width;
  growth.height = canvas.height;
  gctx = growth.getContext('2d');
  gctx.scale(DPR, DPR);
  gctx.globalCompositeOperation = 'source-over';

  seeds = [];
  for (let i = 0; i < SEED_COUNT; i++) {
    const sx = Math.round(((0.14 + (i / (SEED_COUNT - 1)) * 0.72) * width) / CELL);
    const sy = Math.round((height * 0.855) / CELL);
    seeds.push({ x: sx, y: sy, r: 1 });
    grid[sy * gw + sx] = 1;
    grains++;
  }

  walkers = [];
  for (let i = 0; i < WALKERS; i++) {
    walkers.push({ si: i % SEED_COUNT, x: 0, y: 0 });
    respawn(i);
  }

  // Pre-grow the colony so the page opens on a living reef, not a bare rock.
  let guard = 6000000;
  while (grains < WARMUP_GRAINS && guard-- > 0) {
    advance(wIdx);
    wIdx = (wIdx + 1) % WALKERS;
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  backdrop = document.createElement('canvas');
  backdrop.width = canvas.width;
  backdrop.height = canvas.height;
  const g = backdrop.getContext('2d');
  g.scale(DPR, DPR);
  const deep = g.createLinearGradient(0, 0, 0, height);
  deep.addColorStop(0, '#0a2e3c');
  deep.addColorStop(0.55, '#062330');
  deep.addColorStop(1, '#031621');
  g.fillStyle = deep;
  g.fillRect(0, 0, width, height);
  for (let i = 0; i < 3; i++) {
    const bx = width * (0.2 + i * 0.3);
    const beam = g.createLinearGradient(0, 0, 0, height * 0.8);
    beam.addColorStop(0, 'rgba(150, 215, 235, 0.1)');
    beam.addColorStop(1, 'rgba(130, 195, 225, 0)');
    g.save();
    g.translate(bx, -20);
    g.rotate(0.2 + i * 0.06);
    g.fillStyle = beam;
    g.fillRect(-width * 0.03, 0, width * (0.05 + (i % 2) * 0.03), height * 0.8);
    g.restore();
  }
  // rock shelf the colony sits on
  g.fillStyle = '#04121a';
  g.beginPath();
  g.moveTo(0, height);
  g.lineTo(0, height * 0.9);
  for (let x = 0; x <= width; x += width / 9) {
    g.quadraticCurveTo(x + width / 18, height * (0.878 + ((i7(x) % 100) / 100) * 0.02), x + width / 9, height * 0.9);
  }
  g.lineTo(width, height);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(120, 190, 210, 0.05)';
  g.fillRect(0, height * 0.895, width, 1);

  build();
}

function i7(n) {
  let x = Math.imul(n ^ 0x9e3779b9, 374761393);
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296 * 100;
}

function frame(nowMs) {
  const t = nowMs / 1000;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(backdrop, 0, 0);
  ctx.drawImage(growth, 0, 0);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  // grow toward the schedule: GROW_RATE grains per second, capped for slow frames
  const target = Math.min(MAX_GRAINS, WARMUP_GRAINS + Math.floor(GROW_RATE * t));
  let need = target - grains;
  let guard = 26000;
  while (need > 0 && grains < MAX_GRAINS && guard-- > 0) {
    const before = grains;
    advance(wIdx);
    wIdx = (wIdx + 1) % WALKERS;
    if (grains > before) need--;
  }

  // the walker cloud, as pale motes still in suspension
  ctx.fillStyle = 'rgba(255, 208, 170, 0.34)';
  for (let i = 0; i < WALKERS; i += 2) {
    const w = walkers[i];
    ctx.fillRect(w.x * CELL - 0.7, w.y * CELL - 0.7, 1.6, 1.6);
  }

  // recent growth shimmers
  for (let i = 0; i < TIPS; i += 2) {
    const ti = i * 3;
    const order = tips[ti + 2];
    if (!order) continue;
    const b = 0.2 + 0.5 * (0.5 + 0.5 * Math.sin(t * 2.6 + order * 0.37));
    const size = 9;
    ctx.globalAlpha = b;
    ctx.drawImage(tipSprite, tips[ti] - size / 2, tips[ti + 1] - size / 2, size, size);
  }

  // marine snow
  ctx.fillStyle = '#9cc6d8';
  for (let i = 0; i < 60; i++) {
    const sx = i7(i * 13 + 5) / 100;
    const sy = i7(i * 17 + 9) / 100;
    const y = (((sy * height + (6 + sx * 14) * t) % height) + height) % height;
    const x = (((sx * width + Math.sin(t * 0.4 + i) * 16) % width) + width) % width;
    ctx.globalAlpha = 0.08 + 0.1 * Math.sin(t * 0.7 + i * 1.3);
    ctx.fillRect(x, y, 1.4, 1.4);
  }
  ctx.globalAlpha = 1;

  if (frame.readoutAt === undefined || t - frame.readoutAt > 0.25) {
    frame.readoutAt = t;
    grainsEl.textContent = String(grains).replace(/\B(?=(\d{3})+(?!\d))/g, '\u2009');
    armEl.textContent = String(armPx);
  }
  requestAnimationFrame(frame);
}

const grainsEl = document.querySelector('[data-grains]');
const armEl = document.querySelector('[data-arm]');

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
