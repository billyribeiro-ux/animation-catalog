/**
 * Drunkard's-walk cave carving, drawn as a cave survey. Miners wander with momentum through
 * a rock grid, carving cells as they pass; on a slow cadence a cellular smoothing pass turns
 * any rock cell with five open neighbours into cave, widening passages into chambers. A
 * flood fill counts connected chambers as they merge. Fresh carving glows pale and cools
 * toward the paper, smoothing flashes gold, and once enough of the sector is open the survey
 * fades and starts over. Painted through one ImageData blit with smoothing on, for a soft
 * map look.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL = 8;            // css px per cell
const MINERS = 10;         // simultaneous walkers
const WALKER_SPEED = 14;   // cells per second
const TURN_CHANCE = 0.055; // chance of a turn per cell stepped
const SMOOTH_EVERY = 4.6;  // seconds between smoothing rounds
const SMOOTH_AT = 5;       // open neighbours that widen a rock cell
const AGE_COOL = 5.5;      // seconds a freshly carved cell stays bright
const GOLD_FADE = 1.6;     // seconds the smoothing highlight takes to fade
const RESET_AT = 0.52;     // carved share that ends the survey
const FADE_T = 1.4;        // seconds of fade before fresh rock
const WARMUP = 14;         // seconds of survey already run when the page opens
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const carvedReadout = document.querySelector('[data-carved]');
const chambersReadout = document.querySelector('[data-chambers]');
const roundReadout = document.querySelector('[data-round]');
const minersReadout = document.querySelector('[data-miners]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let unit = 1;
let GW = 0;
let GH = 0;
let open = null;
let age = null;
let gold = null;
let scratch = null;
let label = null;
let queue = null;
let noise = null;
let off = null;
let offCtx = null;
let img = null;

let simT = 0;
let nextRound = 0;
let round = 0;
let carvedCount = 0;
let chambers = 0;
let surveyEnd = -1;
let resetAt = -1;
let floodTimer = 0;
let domAcc = 0;

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

const miners = [];
function spawnMiners() {
  miners.length = 0;
  for (let i = 0; i < MINERS; i++) {
    miners.push({
      x: 2 + Math.floor(Math.random() * (GW - 4)),
      y: 2 + Math.floor(Math.random() * (GH - 4)),
      d: Math.floor(Math.random() * DIRS.length),
      rem: 0,
      trailX: new Float32Array(10),
      trailY: new Float32Array(10),
      ti: 0,
      ph: Math.random() * 6.28,
    });
  }
}

function allocate() {
  GW = Math.max(4, Math.ceil(W / CELL));
  GH = Math.max(4, Math.ceil(H / CELL));
  const n = GW * GH;
  open = new Uint8Array(n);
  age = new Float32Array(n).fill(-1e9);
  gold = new Float32Array(n).fill(-1e9);
  scratch = new Uint8Array(n);
  label = new Int32Array(n);
  queue = new Int32Array(n);
  noise = new Uint8Array(n);
  for (let i = 0; i < n; i++) noise[i] = Math.floor(Math.random() * 256);
  off = document.createElement('canvas');
  off.width = GW;
  off.height = GH;
  offCtx = off.getContext('2d');
  img = offCtx.createImageData(GW, GH);
  carvedCount = 0;
  chambers = 0;
  round = 0;
  surveyEnd = -1;
  resetAt = -1;
  spawnMiners();
  for (const m of miners) carve(m.x, m.y);
}

function carve(x, y) {
  const i = y * GW + x;
  if (!open[i]) {
    open[i] = 1;
    age[i] = simT;
    carvedCount++;
  }
}

function moveMiners(dt) {
  for (const m of miners) {
    m.rem += WALKER_SPEED * dt;
    while (m.rem >= 1) {
      m.rem -= 1;
      if (Math.random() < TURN_CHANCE) m.d = (m.d + (Math.random() < 0.5 ? 1 : DIRS.length - 1)) % DIRS.length;
      const [dx, dy] = DIRS[m.d];
      const nx = m.x + dx;
      const ny = m.y + dy;
      if (nx < 1 || nx >= GW - 1 || ny < 1 || ny >= GH - 1) {
        m.d = (m.d + 4) % DIRS.length;
        continue;
      }
      m.x = nx;
      m.y = ny;
      carve(nx, ny);
      m.trailX[m.ti] = nx;
      m.trailY[m.ti] = ny;
      m.ti = (m.ti + 1) % m.trailX.length;
    }
  }
}

function smoothingRound() {
  round++;
  let changed = 0;
  for (let y = 1; y < GH - 1; y++) {
    for (let x = 1; x < GW - 1; x++) {
      const i = y * GW + x;
      if (open[i]) continue;
      let n = 0;
      for (let k = 0; k < 8; k++) {
        const [dx, dy] = DIRS[k];
        if (open[i + dy * GW + dx]) n++;
      }
      if (n >= SMOOTH_AT) {
        scratch[i] = 1;
        changed++;
      }
    }
  }
  for (let i = 0; i < GW * GH; i++) {
    if (scratch[i]) {
      scratch[i] = 0;
      open[i] = 1;
      age[i] = simT;
      gold[i] = simT;
      carvedCount++;
    }
  }
}

function countChambers() {
  label.fill(-1);
  let next = 0;
  chambers = 0;
  for (let start = 0; start < GW * GH; start++) {
    if (!open[start] || label[start] >= 0) continue;
    let size = 0;
    let head = 0;
    let tail = 0;
    label[start] = next;
    queue[tail++] = start;
    while (head < tail) {
      const i = queue[head++];
      size++;
      const x = i % GW;
      const y = (i / GW) | 0;
      if (x > 0 && open[i - 1] && label[i - 1] < 0) {
        label[i - 1] = next;
        queue[tail++] = i - 1;
      }
      if (x < GW - 1 && open[i + 1] && label[i + 1] < 0) {
        label[i + 1] = next;
        queue[tail++] = i + 1;
      }
      if (y > 0 && open[i - GW] && label[i - GW] < 0) {
        label[i - GW] = next;
        queue[tail++] = i - GW;
      }
      if (y < GH - 1 && open[i + GW] && label[i + GW] < 0) {
        label[i + GW] = next;
        queue[tail++] = i + GW;
      }
    }
    next++;
    if (size >= 12) chambers++;
  }
}

function update(dt) {
  simT += dt;
  moveMiners(dt);
  if (simT >= nextRound) {
    nextRound = simT + SMOOTH_EVERY;
    smoothingRound();
  }
  floodTimer -= dt;
  if (floodTimer <= 0) {
    floodTimer = 2.5;
    countChambers();
  }
  const share = carvedCount / (GW * GH);
  if (surveyEnd < 0 && share >= RESET_AT) surveyEnd = simT;
  if (surveyEnd >= 0 && simT >= surveyEnd + FADE_T) {
    allocate();
    nextRound = simT + SMOOTH_EVERY;
    resetAt = simT;
  }
}

function makeGlow(size, r, g, b, inner) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g2 = c.getContext('2d');
  const grad = g2.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${inner})`);
  grad.addColorStop(0.4, `rgba(${r}, ${g}, ${b}, ${inner * 0.3})`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  g2.fillStyle = grad;
  g2.fillRect(0, 0, size, size);
  return c;
}
const minerGlow = makeGlow(48, 255, 209, 102, 0.75);

function paintGrid() {
  const d = img.data;
  const total = GW * GH;
  const cool = Math.max(0.001, AGE_COOL);
  for (let i = 0; i < total; i++) {
    const n = noise[i];
    let r;
    let g;
    let b;
    if (open[i]) {
      const t = Math.min(1, (simT - age[i]) / cool);
      r = 223 + (46 - 223) * t;
      g = 242 + (74 - 242) * t;
      b = 255 + (124 - 255) * t;
      const gt = 1 - (simT - gold[i]) / GOLD_FADE;
      if (gt > 0) {
        const k = gt * 0.85;
        r = r + (255 - r) * k;
        g = g + (209 - g) * k;
        b = b + (102 - b) * k;
      }
    } else {
      const j = (n >> 4) - 8;
      r = 15 + j * 0.6;
      g = 28 + j * 0.6;
      b = 56 + j;
    }
    const p = i * 4;
    d[p] = r;
    d[p + 1] = g;
    d[p + 2] = b;
    d[p + 3] = 255;
  }
  offCtx.putImageData(img, 0, 0);
}

function draw() {
  paintGrid();
  let alpha = 1;
  if (surveyEnd >= 0) alpha = Math.max(0, 1 - (simT - surveyEnd) / FADE_T);
  if (resetAt >= 0) alpha = Math.min(alpha, Math.min(1, (simT - resetAt) / 0.8));
  ctx.globalAlpha = alpha;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(off, 0, 0, GW, GH, 0, 0, GW * CELL, GH * CELL);

  // Survey grid ticks.
  ctx.globalAlpha = alpha * 0.1;
  ctx.strokeStyle = '#9fc0ff';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 10 * CELL; x < W; x += 10 * CELL) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
  }
  for (let y = 10 * CELL; y < H; y += 10 * CELL) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();

  // Miners: glow, dot, and a fading trail of last positions.
  for (const m of miners) {
    const px = m.x * CELL + CELL / 2;
    const py = m.y * CELL + CELL / 2;
    const s = 22 * unit;
    ctx.globalAlpha = alpha * 0.5;
    ctx.drawImage(minerGlow, px - s / 2, py - s / 2, s, s);
    ctx.globalAlpha = alpha * 0.8;
    ctx.fillStyle = '#ffd166';
    for (let k = 0; k < 9; k++) {
      const idx = (m.ti - 1 - k + 20) % 10;
      const a2 = (1 - k / 9) * 0.5;
      ctx.globalAlpha = alpha * a2;
      ctx.fillRect(m.trailX[idx] * CELL + CELL / 2 - 1, m.trailY[idx] * CELL + CELL / 2 - 1, 2, 2);
    }
    ctx.globalAlpha = alpha;
    ctx.fillRect(px - 1.6 * unit, py - 1.6 * unit, 3.2 * unit, 3.2 * unit);
  }
  ctx.globalAlpha = 1;

  domAcc += 1 / 60;
  if (domAcc > 0.25) {
    domAcc = 0;
    carvedReadout.textContent = `${Math.round((carvedCount / (GW * GH)) * 100)}%`;
    chambersReadout.textContent = String(chambers);
    roundReadout.textContent = String(round);
    minersReadout.textContent = String(miners.length);
  }
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.7, Math.min(1.3, Math.min(W / 1280, H / 720)));
  allocate();
  // Warm start: run the survey forward so the first frame shows live tunnels.
  const warmStep = 1 / 60;
  for (let i = 0; i < Math.round(WARMUP / warmStep); i++) {
    update(warmStep);
  }
  paintGrid();
}

new ResizeObserver(layout).observe(hero);
layout();
draw();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, Math.max(0.001, (now - last) / 1000));
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
