/**
 * Ant colony optimization on 2D canvas. Agents wander from a central nest depositing cool outbound
 * pheromone; upon reaching a seed cache they carry food back, laying vivid warm return trails that
 * diffuse, evaporate, and crystallize into curved shortest-path foraging highways around obstacles.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAP_W = 240; // pheromone grid width
const MAP_H = 150; // pheromone grid height
const ANT_COUNT = 720; // number of foraging agents
const ANT_SPEED = 24; // grid cells per second
const SENSOR_DIST = 6.2; // antennae lookahead distance in grid cells
const SENSOR_ANGLE = 0.56; // radians between center and side antennae
const TURN_RATE = 6.4; // steering responsiveness toward stronger scent
const WANDER = 1.9; // stochastic exploration jitter
const EVAPORATION = 0.992; // per-step pheromone decay factor
const STEPS_PER_SECOND = 150; // fixed simulation steps integrated per second
const WARMUP_STEPS = 75; // steps pre-run before first frame
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const deliveredEl = document.querySelector('[data-delivered]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const N = MAP_W * MAP_H;
const homePher = new Float32Array(N);
const foodPher = new Float32Array(N);
const homeTmp = new Float32Array(N);
const foodTmp = new Float32Array(N);

const off = document.createElement('canvas');
off.width = MAP_W;
off.height = MAP_H;
const offCtx = off.getContext('2d');
const img = offCtx.createImageData(MAP_W, MAP_H);
const pixels = new Uint32Array(img.data.buffer);

// Arena geography in normalized map coordinates (shifted right to balance left editorial column)
const NEST = { x: MAP_W * 0.62, y: MAP_H * 0.52, r: 7.5 };
const FOODS = [
  { x: MAP_W * 0.41, y: MAP_H * 0.24, r: 9.5 },
  { x: MAP_W * 0.87, y: MAP_H * 0.27, r: 10.5 },
  { x: MAP_W * 0.83, y: MAP_H * 0.80, r: 9.5 },
  { x: MAP_W * 0.44, y: MAP_H * 0.81, r: 8.5 },
];
const STONES = [
  { x: MAP_W * 0.74, y: MAP_H * 0.40, r: 11.5 },
  { x: MAP_W * 0.53, y: MAP_H * 0.69, r: 10.0 },
];

let seed = 48271;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Preallocated ant state arrays
const antX = new Float32Array(ANT_COUNT);
const antY = new Float32Array(ANT_COUNT);
const antAng = new Float32Array(ANT_COUNT);
const antCarry = new Uint8Array(ANT_COUNT); // 0 = searching, 1 = returning with food
const antPotency = new Float32Array(ANT_COUNT); // decays along path so shorter loops smell stronger

for (let i = 0; i < ANT_COUNT; i++) {
  const a = (i / ANT_COUNT) * Math.PI * 2 + rand() * 0.2;
  const dist = rand() * NEST.r * 0.85;
  antX[i] = NEST.x + Math.cos(a) * dist;
  antY[i] = NEST.y + Math.sin(a) * dist;
  antAng[i] = a;
  antCarry[i] = 0;
  antPotency[i] = 1;
}

let delivered = 0;
let stepCounter = 0;

function samplePher(arr, x, y) {
  const gx = Math.round(x);
  const gy = Math.round(y);
  if (gx < 1 || gx >= MAP_W - 1 || gy < 1 || gy >= MAP_H - 1) return -1;
  return arr[gy * MAP_W + gx];
}

function deposit(arr, x, y, amount) {
  const gx = Math.round(x);
  const gy = Math.round(y);
  if (gx < 1 || gx >= MAP_W - 1 || gy < 1 || gy >= MAP_H - 1) return;
  const idx = gy * MAP_W + gx;
  arr[idx] = Math.min(2.6, arr[idx] + amount);
}

function diffuseAndDecay(src, dst) {
  for (let y = 1; y < MAP_H - 1; y++) {
    const row = y * MAP_W;
    for (let x = 1; x < MAP_W - 1; x++) {
      const i = row + x;
      const sum =
        src[i] * 4 +
        src[i - 1] +
        src[i + 1] +
        src[i - MAP_W] +
        src[i + MAP_W];
      dst[i] = (sum * 0.125) * EVAPORATION;
    }
  }
  src.set(dst);
}

const FIXED_DT = 1 / 60;

function step() {
  stepCounter++;
  const move = ANT_SPEED * FIXED_DT;

  for (let i = 0; i < ANT_COUNT; i++) {
    let x = antX[i];
    let y = antY[i];
    let ang = antAng[i];
    const carry = antCarry[i];
    const senseMap = carry ? homePher : foodPher;

    // Three forward antennae sense pheromone gradients
    const sL = samplePher(senseMap, x + Math.cos(ang - SENSOR_ANGLE) * SENSOR_DIST, y + Math.sin(ang - SENSOR_ANGLE) * SENSOR_DIST);
    const sC = samplePher(senseMap, x + Math.cos(ang) * SENSOR_DIST, y + Math.sin(ang) * SENSOR_DIST);
    const sR = samplePher(senseMap, x + Math.cos(ang + SENSOR_ANGLE) * SENSOR_DIST, y + Math.sin(ang + SENSOR_ANGLE) * SENSOR_DIST);

    if (sC >= sL && sC >= sR && sC > 0.01) {
      ang += (rand() - 0.5) * WANDER * 0.35 * FIXED_DT;
    } else if (sL > sR && sL > 0.01) {
      ang -= TURN_RATE * FIXED_DT;
    } else if (sR > sL && sR > 0.01) {
      ang += TURN_RATE * FIXED_DT;
    } else {
      ang += (rand() - 0.5) * WANDER * 3.4 * FIXED_DT;
    }

    // Gentle path integration back toward nest when carrying food
    if (carry) {
      const toNest = Math.atan2(NEST.y - y, NEST.x - x);
      let diff = toNest - ang;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      ang += diff * 0.065;
    }

    let nx = x + Math.cos(ang) * move;
    let ny = y + Math.sin(ang) * move;

    // Keep within arena bounds (with left clearance for copy)
    if (nx < MAP_W * 0.25 || nx > MAP_W - 4) {
      ang = Math.PI - ang + (rand() - 0.5) * 0.4;
      nx = Math.max(MAP_W * 0.25, Math.min(MAP_W - 4, nx));
    }
    if (ny < 4 || ny > MAP_H - 4) {
      ang = -ang + (rand() - 0.5) * 0.4;
      ny = Math.max(4, Math.min(MAP_H - 4, ny));
    }

    // Steer around stone obstacles
    for (let s = 0; s < STONES.length; s++) {
      const st = STONES[s];
      const dx = nx - st.x;
      const dy = ny - st.y;
      const d2 = dx * dx + dy * dy;
      const minR = st.r + 1.2;
      if (d2 < minR * minR) {
        const d = Math.sqrt(d2) || 1;
        nx = st.x + (dx / d) * minR;
        ny = st.y + (dy / d) * minR;
        ang = Math.atan2(dy, dx) + (rand() < 0.5 ? 0.9 : -0.9);
      }
    }

    // Deposit trail
    const pot = antPotency[i];
    if (carry) {
      deposit(foodPher, nx, ny, 0.34 * pot);
    } else {
      deposit(homePher, nx, ny, 0.14 * pot);
    }
    antPotency[i] = Math.max(0.15, pot * 0.9965);

    // Check food pickup or nest delivery
    if (!carry) {
      for (let f = 0; f < FOODS.length; f++) {
        const fd = FOODS[f];
        const dx = nx - fd.x;
        const dy = ny - fd.y;
        if (dx * dx + dy * dy < fd.r * fd.r) {
          antCarry[i] = 1;
          antPotency[i] = 1.0;
          ang += Math.PI + (rand() - 0.5) * 0.4;
          break;
        }
      }
    } else {
      const dx = nx - NEST.x;
      const dy = ny - NEST.y;
      if (dx * dx + dy * dy < (NEST.r + 1.5) * (NEST.r + 1.5)) {
        antCarry[i] = 0;
        antPotency[i] = 1.0;
        ang += Math.PI + (rand() - 0.5) * 0.5;
        delivered++;
      }
    }

    antX[i] = nx;
    antY[i] = ny;
    antAng[i] = ang;
  }

  // Diffuse every 2 steps for crisp, persistent highway filaments
  if ((stepCounter & 1) === 0) {
    diffuseAndDecay(homePher, homeTmp);
    diffuseAndDecay(foodPher, foodTmp);
  }
}

let width = 1;
let height = 1;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function draw() {
  ctx.fillStyle = '#f5f1e6';
  ctx.fillRect(0, 0, width, height);

  // Faint botanical field-sheet grid
  ctx.strokeStyle = 'rgba(28, 26, 22, 0.045)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  const gridGap = 64;
  for (let x = gridGap; x < width; x += gridGap) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, height);
  }
  for (let y = gridGap; y < height; y += gridGap) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(width, y + 0.5);
  }
  ctx.stroke();

  // Render pheromone channels to offscreen canvas (parchment-blended sage + burnt sienna)
  for (let i = 0; i < N; i++) {
    const h = Math.min(1, homePher[i] * 0.9);
    const f = Math.min(1, foodPher[i] * 1.15);
    const a = Math.min(1, h * 0.42 + f * 0.92);
    if (a < 0.02) {
      pixels[i] = 0;
      continue;
    }
    const fw = f / (f + h * 0.55 + 0.0001);
    const r = Math.round(75 * (1 - fw) + 206 * fw);
    const g = Math.round(122 * (1 - fw) + 74 * fw);
    const b = Math.round(107 * (1 - fw) + 26 * fw);
    const alpha = Math.round(a * 235);
    pixels[i] = (alpha << 24) | (b << 16) | (g << 8) | r;
  }
  offCtx.putImageData(img, 0, 0);

  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(off, 0, 0, width, height);

  const sx = width / MAP_W;
  const sy = height / MAP_H;
  const sc = Math.min(sx, sy);

  // Draw stone obstacles with topographic contour line
  for (let i = 0; i < STONES.length; i++) {
    const st = STONES[i];
    const px = st.x * sx;
    const py = st.y * sy;
    const pr = st.r * sc;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fillStyle = '#e5decb';
    ctx.fill();
    ctx.strokeStyle = '#b9b09a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px, py, pr * 0.68, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(130, 120, 98, 0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Draw seed caches
  for (let i = 0; i < FOODS.length; i++) {
    const fd = FOODS[i];
    const px = fd.x * sx;
    const py = fd.y * sy;
    const pr = fd.r * sc;
    ctx.beginPath();
    ctx.arc(px, py, pr * 1.15, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(61, 94, 55, 0.14)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px, py, pr * 0.72, 0, Math.PI * 2);
    ctx.fillStyle = '#3d5e37';
    ctx.fill();
    ctx.strokeStyle = '#f5f1e6';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Draw central nest burrow
  const nx = NEST.x * sx;
  const ny = NEST.y * sy;
  const nr = NEST.r * sc;
  ctx.beginPath();
  ctx.arc(nx, ny, nr * 1.55, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(28, 26, 22, 0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(nx, ny, nr, 0, Math.PI * 2);
  ctx.fillStyle = '#25211b';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(nx, ny, nr * 0.42, 0, Math.PI * 2);
  ctx.fillStyle = '#c24b1c';
  ctx.fill();

  // Draw foraging ants as crisp oriented ink silhouettes
  ctx.lineWidth = 1.65;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#1e1b16';
  ctx.beginPath();
  for (let i = 0; i < ANT_COUNT; i++) {
    if (antCarry[i]) continue;
    const px = antX[i] * sx;
    const py = antY[i] * sy;
    const dx = Math.cos(antAng[i]) * 3.1;
    const dy = Math.sin(antAng[i]) * 3.1;
    ctx.moveTo(px - dx, py - dy);
    ctx.lineTo(px + dx, py + dy);
  }
  ctx.stroke();

  // Returning carriers in deep sienna with bright seed speck
  ctx.strokeStyle = '#8c2b0e';
  ctx.beginPath();
  for (let i = 0; i < ANT_COUNT; i++) {
    if (!antCarry[i]) continue;
    const px = antX[i] * sx;
    const py = antY[i] * sy;
    const dx = Math.cos(antAng[i]) * 3.3;
    const dy = Math.sin(antAng[i]) * 3.3;
    ctx.moveTo(px - dx, py - dy);
    ctx.lineTo(px + dx, py + dy);
  }
  ctx.stroke();

  ctx.fillStyle = '#4c7a3f';
  for (let i = 0; i < ANT_COUNT; i++) {
    if (!antCarry[i]) continue;
    const px = antX[i] * sx + Math.cos(antAng[i]) * 3.4;
    const py = antY[i] * sy + Math.sin(antAng[i]) * 3.4;
    ctx.fillRect(px - 1.2, py - 1.2, 2.4, 2.4);
  }

  // Soft left veil for clean editorial hierarchy
  const veil = ctx.createLinearGradient(0, 0, width * 0.36, 0);
  veil.addColorStop(0, 'rgba(245, 241, 230, 0.96)');
  veil.addColorStop(0.75, 'rgba(245, 241, 230, 0.72)');
  veil.addColorStop(1, 'rgba(245, 241, 230, 0)');
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, width * 0.38, height);

  deliveredEl.textContent = String(delivered).padStart(3, '0');
}

for (let i = 0; i < WARMUP_STEPS; i++) step();
new ResizeObserver(layout).observe(hero);
layout();
draw();

let lastNow = performance.now();
let stepCredit = 0;

function frame(now) {
  const dt = Math.min(0.28, Math.max(0, (now - lastNow) / 1000));
  lastNow = now;
  stepCredit += dt * STEPS_PER_SECOND;
  const run = Math.min(28, Math.floor(stepCredit));
  stepCredit -= run;
  for (let i = 0; i < run; i++) step();
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
