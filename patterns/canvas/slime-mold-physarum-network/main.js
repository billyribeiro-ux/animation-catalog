/**
 * Slime Mold Physarum Network: high-resolution Jeff Jones chemotactic transport simulation
 * where 4,800 agents sense and deposit onto a fine 320x180 diffusing trail map anchored by
 * six nutrient oat nodes, condensing from gossamer mesh into crisp golden vascular veins.
 */

// --- Tunables ---------------------------------------------------------------------------------
const AGENT_COUNT = 4800; // chemotactic slime-mold particles (typed arrays, zero per-frame alloc)
const FIELD_W = 320; // fine trail-map width so intricate branching capillaries stay sharp
const FIELD_H = 180; // fine trail-map height
const SENSOR_ANGLE = 0.42; // radians offset of left & right chemoattractant sensors
const SENSOR_DIST = 8.5; // look-ahead distance in trail cells
const TURN_ANGLE = 0.46; // radians rotated toward strongest trail signal
const STEP_SIZE = 1.15; // cells advanced per simulation tick
const DECAY = 0.928; // trail retention per mild blur-and-decay pass
const TICKS_PER_SEC = 44; // simulation steps integrated per second
const WARMUP_TICKS = 48; // initial steps so feathery veins form and evolve across frames 0->2
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const nodesEl = document.querySelector('[data-nodes]');
const stepEl = document.querySelector('[data-step]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const simCanvas = document.createElement('canvas');
simCanvas.width = FIELD_W;
simCanvas.height = FIELD_H;
const sctx = simCanvas.getContext('2d');
const imgData = sctx.createImageData(FIELD_W, FIELD_H);
const px = imgData.data;

const fieldSize = FIELD_W * FIELD_H;
let trailA = new Float32Array(fieldSize);
let trailB = new Float32Array(fieldSize);

const ax = new Float32Array(AGENT_COUNT);
const ay = new Float32Array(AGENT_COUNT);
const aa = new Float32Array(AGENT_COUNT);

// Six nutrient oat nodes spaced naturally across the right & center petri field.
const NODES = [
  { x: FIELD_W * 0.43, y: FIELD_H * 0.24 },
  { x: FIELD_W * 0.67, y: FIELD_H * 0.16 },
  { x: FIELD_W * 0.89, y: FIELD_H * 0.3 },
  { x: FIELD_W * 0.61, y: FIELD_H * 0.52 },
  { x: FIELD_W * 0.86, y: FIELD_H * 0.76 },
  { x: FIELD_W * 0.47, y: FIELD_H * 0.82 },
];

// Bioluminescent Physarum LUT: midnight petri -> dim ochre capillaries -> vibrant gold veins -> pale cream trunk cores.
const lutR = new Uint8Array(256);
const lutG = new Uint8Array(256);
const lutB = new Uint8Array(256);
const stops = [
  [0.0, 6, 9, 14],
  [0.12, 24, 19, 12],
  [0.34, 126, 78, 12],
  [0.62, 232, 174, 28],
  [0.85, 255, 224, 96],
  [1.0, 255, 250, 212],
];
for (let i = 0; i < 256; i++) {
  const t = i / 255;
  let k = 0;
  while (k < stops.length - 2 && t > stops[k + 1][0]) k++;
  const a = stops[k];
  const b = stops[k + 1];
  const f = (t - a[0]) / Math.max(0.0001, b[0] - a[0]);
  lutR[i] = Math.round(a[1] + (b[1] - a[1]) * f);
  lutG[i] = Math.round(a[2] + (b[2] - a[2]) * f);
  lutB[i] = Math.round(a[3] + (b[3] - a[3]) * f);
}

let seed = 521;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

let cycles = 0;
let tickCarry = 0;
let lastMs = 0;
let width = 1280;
let height = 720;

function sample(x, y) {
  const gx = Math.floor(x);
  const gy = Math.floor(y);
  if (gx < 0 || gx >= FIELD_W || gy < 0 || gy >= FIELD_H) return -1;
  return trailA[gy * FIELD_W + gx];
}

function emitFoodAttractant() {
  for (let n = 0; n < NODES.length; n++) {
    const nd = NODES[n];
    const cx = Math.round(nd.x);
    const cy = Math.round(nd.y);
    for (let dy = -4; dy <= 4; dy++) {
      const py = cy + dy;
      if (py < 1 || py >= FIELD_H - 1) continue;
      for (let dx = -4; dx <= 4; dx++) {
        const px0 = cx + dx;
        if (px0 < 1 || px0 >= FIELD_W - 1) continue;
        const d = Math.hypot(dx, dy);
        if (d <= 4.2) {
          const idx = py * FIELD_W + px0;
          const cap = (1 - d / 4.6) * 1.45;
          if (trailA[idx] < cap) trailA[idx] += (cap - trailA[idx]) * 0.28;
        }
      }
    }
  }
}

function resetNetwork() {
  seed = 521;
  cycles = 0;
  trailA.fill(0);
  trailB.fill(0);

  // Seed 65% of agents spanning the region between adjacent food nodes + 35% evenly across the petri dish
  // so delicate branching networks rapidly interconnect all six nodes instead of collapsing to the rim.
  const pairs = [
    [0, 1], [1, 2], [0, 3], [1, 3], [2, 3], [2, 4], [3, 4], [3, 5], [4, 5], [0, 5],
  ];
  for (let i = 0; i < AGENT_COUNT; i++) {
    if (i < AGENT_COUNT * 0.65) {
      const [ia, ib] = pairs[i % pairs.length];
      const a = NODES[ia];
      const b = NODES[ib];
      const t = rand();
      const jitter = (rand() - 0.5) * 32;
      const jitterY = (rand() - 0.5) * 32;
      ax[i] = Math.max(4, Math.min(FIELD_W - 5, a.x + (b.x - a.x) * t + jitter));
      ay[i] = Math.max(4, Math.min(FIELD_H - 5, a.y + (b.y - a.y) * t + jitterY));
      aa[i] = Math.atan2(b.y - a.y, b.x - a.x) + (rand() < 0.5 ? 0 : Math.PI) + (rand() - 0.5) * 1.3;
    } else {
      ax[i] = FIELD_W * (0.28 + rand() * 0.68);
      ay[i] = FIELD_H * (0.06 + rand() * 0.88);
      aa[i] = rand() * Math.PI * 2;
    }
  }

  for (let i = 0; i < WARMUP_TICKS; i++) stepTick();
}

function stepTick() {
  emitFoodAttractant();

  const w = FIELD_W;
  const h = FIELD_H;
  for (let i = 0; i < AGENT_COUNT; i++) {
    let x = ax[i];
    let y = ay[i];
    let ang = aa[i];

    const fl = sample(x + Math.cos(ang - SENSOR_ANGLE) * SENSOR_DIST, y + Math.sin(ang - SENSOR_ANGLE) * SENSOR_DIST);
    const fc = sample(x + Math.cos(ang) * SENSOR_DIST, y + Math.sin(ang) * SENSOR_DIST);
    const fr = sample(x + Math.cos(ang + SENSOR_ANGLE) * SENSOR_DIST, y + Math.sin(ang + SENSOR_ANGLE) * SENSOR_DIST);

    if (fc >= fl && fc >= fr) {
      ang += (rand() - 0.5) * 0.16;
    } else if (fl > fr) {
      ang -= TURN_ANGLE * (0.75 + rand() * 0.45);
    } else if (fr > fl) {
      ang += TURN_ANGLE * (0.75 + rand() * 0.45);
    } else {
      ang += (rand() - 0.5) * TURN_ANGLE * 2;
    }

    x += Math.cos(ang) * STEP_SIZE;
    y += Math.sin(ang) * STEP_SIZE;

    if (x < 3 || x >= w - 4) {
      x = Math.max(3, Math.min(w - 4, x));
      ang = Math.PI - ang + (rand() - 0.5) * 0.6;
    }
    if (y < 3 || y >= h - 4) {
      y = Math.max(3, Math.min(h - 4, y));
      ang = -ang + (rand() - 0.5) * 0.6;
    }

    ax[i] = x;
    ay[i] = y;
    aa[i] = ang;

    const idx = Math.floor(y) * w + Math.floor(x);
    trailA[idx] = Math.min(1.9, trailA[idx] + 0.19);
  }

  // Crisp low-bleed diffusion + exponential decay preserves intricate filament branches
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    const rowM = row - w;
    const rowP = row + w;
    for (let x = 1; x < w - 1; x++) {
      const i = row + x;
      const sum =
        trailA[i] * 7 +
        trailA[i - 1] +
        trailA[i + 1] +
        trailA[rowM + x] +
        trailA[rowP + x] +
        (trailA[rowM + x - 1] + trailA[rowM + x + 1] + trailA[rowP + x - 1] + trailA[rowP + x + 1]) * 0.25;
      trailB[i] = (sum / 12) * DECAY;
    }
  }
  const tmp = trailA;
  trailA = trailB;
  trailB = tmp;
  cycles++;
}

function render() {
  for (let i = 0; i < fieldSize; i++) {
    const v = Math.min(1, Math.pow(trailA[i] * 0.85, 0.72));
    const lutIdx = Math.floor(v * 255);
    const p = i * 4;
    px[p] = lutR[lutIdx];
    px[p + 1] = lutG[lutIdx];
    px[p + 2] = lutB[lutIdx];
    px[p + 3] = 255;
  }
  sctx.putImageData(imgData, 0, 0);

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(simCanvas, 0, 0, width, height);

  const sx = width / FIELD_W;
  const sy = height / FIELD_H;
  const unit = Math.min(sx, sy);

  for (let n = 0; n < NODES.length; n++) {
    const nd = NODES[n];
    const nx = nd.x * sx;
    const ny = nd.y * sy;
    const r = unit * 3.2;

    ctx.strokeStyle = 'rgba(255, 240, 168, 0.5)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(nx, ny, r * 1.95, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#fff5cc';
    ctx.beginPath();
    ctx.arc(nx, ny, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#cc8e14';
    ctx.beginPath();
    ctx.arc(nx, ny, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  nodesEl.textContent = String(NODES.length).padStart(2, '0');
  stepEl.textContent = String(cycles).padStart(4, '0');
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

canvas.addEventListener('pointerdown', (e) => {
  const rect = canvas.getBoundingClientRect();
  const nx = ((e.clientX - rect.left) / rect.width) * FIELD_W;
  const ny = ((e.clientY - rect.top) / rect.height) * FIELD_H;
  if (NODES.length >= 10) NODES.shift();
  NODES.push({ x: nx, y: ny });
});

new ResizeObserver(layout).observe(hero);
layout();
resetNetwork();
render();

function frame(now) {
  if (!lastMs) lastMs = now;
  const elapsed = Math.min(0.25, Math.max(0, (now - lastMs) / 1000));
  lastMs = now;
  tickCarry += elapsed * TICKS_PER_SEC;
  const todo = Math.min(8, Math.floor(tickCarry));
  if (todo > 0) {
    tickCarry -= todo;
    for (let i = 0; i < todo; i++) stepTick();
    if (cycles > 540) resetNetwork();
  }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
