/**
 * Ant colony dual-pheromone simulation.
 *
 * Simulated ants alternate between foraging (depositing amber home-scent, following cyan
 * food-scent) and carrying food back to the nest (depositing cyan food-scent, following
 * amber home-scent). Both pheromone fields diffuse and evaporate on a low-res grid while
 * crisp ant bodies, the nest hub and pulsing resource nodes render on the display canvas.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ANT_COUNT = 280; // simulated colony workers
const GRID_W = 320; // pheromone field width
const GRID_H = 180; // pheromone field height
const ANT_SPEED = 1.65; // grid cells traveled per simulation tick
const SENSOR_DIST = 7.5; // antennae sampling reach in grid cells
const SENSOR_ANGLE = 0.52; // radians offset for left/right antennae
const TURN_RATE = 0.34; // steering radians per tick
const WANDER = 0.16; // stochastic exploration jitter
const EVAPORATION = 0.974; // per-tick pheromone retention
const WARMUP_STEPS = 190; // pre-run steps so glowing trails are active on frame 0
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const deliveredEl = document.querySelector('[data-delivered]');
const countEl = document.querySelector('[data-count]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

countEl.textContent = String(ANT_COUNT);

const phCanvas = document.createElement('canvas');
phCanvas.width = GRID_W;
phCanvas.height = GRID_H;
const phCtx = phCanvas.getContext('2d');
const imgData = phCtx.createImageData(GRID_W, GRID_H);
const px = imgData.data;

const cells = GRID_W * GRID_H;
let homeField = new Float32Array(cells);
let homeNext = new Float32Array(cells);
let foodField = new Float32Array(cells);
let foodNext = new Float32Array(cells);

let seed = 8271;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Nest sits in the lower-center-left clearing; three food nodes arc across the right side.
const nest = { x: GRID_W * 0.44, y: GRID_H * 0.68, r: 9 };
const foods = [
  { x: GRID_W * 0.82, y: GRID_H * 0.24, r: 10, phase: 0.0, name: 'NODE A' },
  { x: GRID_W * 0.86, y: GRID_H * 0.66, r: 10, phase: 2.1, name: 'NODE B' },
  { x: GRID_W * 0.62, y: GRID_H * 0.22, r: 9, phase: 4.2, name: 'NODE C' },
];

// Flat typed arrays for ant state.
const xArr = new Float32Array(ANT_COUNT);
const yArr = new Float32Array(ANT_COUNT);
const aArr = new Float32Array(ANT_COUNT);
const carryArr = new Uint8Array(ANT_COUNT);
const potencyArr = new Float32Array(ANT_COUNT);

let delivered = 0;

// Seed gentle initial trail arcs so early foraging immediately discovers all nodes.
function seedCorridor(x0, y0, x1, y1, bend) {
  const steps = 60;
  const mx = (x0 + x1) * 0.5 - (y1 - y0) * bend;
  const my = (y0 + y1) * 0.5 + (x1 - x0) * bend;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const inv = 1 - t;
    const cx = inv * inv * x0 + 2 * inv * t * mx + t * t * x1;
    const cy = inv * inv * y0 + 2 * inv * t * my + t * t * y1;
    const ix = Math.max(1, Math.min(GRID_W - 2, Math.round(cx)));
    const iy = Math.max(1, Math.min(GRID_H - 2, Math.round(cy)));
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const idx = (iy + dy) * GRID_W + (ix + dx);
        const w = 1 - Math.hypot(dx, dy) / 3.2;
        if (w > 0) {
          homeField[idx] = Math.min(1.5, homeField[idx] + w * 0.45 * (1 - t * 0.4));
          foodField[idx] = Math.min(1.5, foodField[idx] + w * 0.45 * (0.6 + t * 0.4));
        }
      }
    }
  }
}

seedCorridor(nest.x, nest.y, foods[0].x, foods[0].y, -0.14);
seedCorridor(nest.x, nest.y, foods[1].x, foods[1].y, 0.12);
seedCorridor(nest.x, nest.y, foods[2].x, foods[2].y, -0.1);

for (let i = 0; i < ANT_COUNT; i++) {
  const f = foods[i % foods.length];
  const t = rand();
  xArr[i] = nest.x + (f.x - nest.x) * t + (rand() - 0.5) * 18;
  yArr[i] = nest.y + (f.y - nest.y) * t + (rand() - 0.5) * 18;
  const returning = i % 2 === 0 ? 1 : 0;
  carryArr[i] = returning;
  const targetX = returning ? nest.x : f.x;
  const targetY = returning ? nest.y : f.y;
  aArr[i] = Math.atan2(targetY - yArr[i], targetX - xArr[i]) + (rand() - 0.5) * 0.7;
  potencyArr[i] = 0.5 + rand() * 0.5;
}

function sampleField(field, x, y) {
  const ix = Math.max(0, Math.min(GRID_W - 1, Math.round(x)));
  const iy = Math.max(0, Math.min(GRID_H - 1, Math.round(y)));
  return field[iy * GRID_W + ix];
}

function stepSim(clock) {
  // Subtle cyclic beacon at food nodes and nest so distant scouts can lock on.
  for (let i = 0; i < ANT_COUNT; i++) {
    let x = xArr[i];
    let y = yArr[i];
    let angle = aArr[i];
    const carrying = carryArr[i];
    let potency = potencyArr[i];

    const sense = carrying ? homeField : foodField;
    const deposit = carrying ? foodField : homeField;

    const sl = sampleField(sense, x + Math.cos(angle - SENSOR_ANGLE) * SENSOR_DIST, y + Math.sin(angle - SENSOR_ANGLE) * SENSOR_DIST);
    const sc = sampleField(sense, x + Math.cos(angle) * SENSOR_DIST, y + Math.sin(angle) * SENSOR_DIST);
    const sr = sampleField(sense, x + Math.cos(angle + SENSOR_ANGLE) * SENSOR_DIST, y + Math.sin(angle + SENSOR_ANGLE) * SENSOR_DIST);

    if (sc >= sl && sc >= sr) {
      angle += (rand() - 0.5) * WANDER;
    } else if (sl > sr) {
      angle -= TURN_RATE + (rand() - 0.5) * WANDER * 0.5;
    } else if (sr > sl) {
      angle += TURN_RATE + (rand() - 0.5) * WANDER * 0.5;
    } else {
      angle += (rand() - 0.5) * WANDER * 1.4;
    }

    // Gentle homing bias when close to target so trails stay crisp and busy.
    if (carrying) {
      const dx = nest.x - x;
      const dy = nest.y - y;
      const d = Math.hypot(dx, dy);
      if (d < 52) {
        const desired = Math.atan2(dy, dx);
        let diff = desired - angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        angle += diff * 0.12;
      }
      if (d < nest.r) {
        carryArr[i] = 0;
        angle += Math.PI + (rand() - 0.5) * 0.6;
        potency = 1.0;
        delivered++;
      }
    } else {
      for (let f = 0; f < foods.length; f++) {
        const node = foods[f];
        const dx = node.x - x;
        const dy = node.y - y;
        const d = Math.hypot(dx, dy);
        if (d < 42) {
          const desired = Math.atan2(dy, dx);
          let diff = desired - angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          angle += diff * 0.14;
        }
        if (d < node.r) {
          carryArr[i] = 1;
          angle += Math.PI + (rand() - 0.5) * 0.5;
          potency = 1.0;
          break;
        }
      }
    }

    x += Math.cos(angle) * ANT_SPEED;
    y += Math.sin(angle) * ANT_SPEED;

    // Keep ants inside the active map bounds (staying clear of far edges).
    if (x < 6 || x > GRID_W - 6) {
      x = Math.max(6, Math.min(GRID_W - 6, x));
      angle = Math.PI - angle;
    }
    if (y < 6 || y > GRID_H - 6) {
      y = Math.max(6, Math.min(GRID_H - 6, y));
      angle = -angle;
    }

    const ix = x | 0;
    const iy = y | 0;
    const idx = iy * GRID_W + ix;
    const nextVal = deposit[idx] + 0.34 * potency;
    deposit[idx] = nextVal > 2.2 ? 2.2 : nextVal;

    xArr[i] = x;
    yArr[i] = y;
    aArr[i] = angle;
    potencyArr[i] = Math.max(0.28, potency * 0.994);
  }

  // Diffuse & evaporate both pheromone maps.
  const w = GRID_W;
  const h = GRID_H;
  const evap = EVAPORATION;
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    const up = row - w;
    const dn = row + w;
    for (let x = 1; x < w - 1; x++) {
      const c = row + x;
      const hBlur = (homeField[c] * 4 + homeField[c - 1] + homeField[c + 1] + homeField[up + x] + homeField[dn + x]) * 0.125;
      const fBlur = (foodField[c] * 4 + foodField[c - 1] + foodField[c + 1] + foodField[up + x] + foodField[dn + x]) * 0.125;
      homeNext[c] = hBlur * evap;
      foodNext[c] = fBlur * evap;
    }
  }
  let tmp = homeField; homeField = homeNext; homeNext = tmp;
  tmp = foodField; foodField = foodNext; foodNext = tmp;

  // Keep subtle scent halos directly on nest & food nodes.
  for (let f = 0; f < foods.length; f++) {
    const node = foods[f];
    const pulse = 0.7 + 0.3 * Math.sin(clock * 2.4 + node.phase);
    const ix = node.x | 0;
    const iy = node.y | 0;
    foodField[iy * GRID_W + ix] = Math.max(foodField[iy * GRID_W + ix], 1.3 * pulse);
  }
  homeField[(nest.y | 0) * GRID_W + (nest.x | 0)] = 1.4;
}

// Pre-render soft glow sprites for nodes so we never allocate gradients in the render loop.
function makeGlowSprite(r, g, b, size) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const gctx = c.getContext('2d');
  const half = size / 2;
  const grad = gctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.75)`);
  grad.addColorStop(0.35, `rgba(${r}, ${g}, ${b}, 0.25)`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, size, size);
  return c;
}
const amberGlow = makeGlowSprite(245, 158, 11, 128);
const cyanGlow = makeGlowSprite(45, 226, 214, 128);

let width = 1;
let height = 1;

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

new ResizeObserver(resize).observe(hero);
resize();

let simClock = 0;
for (let i = 0; i < WARMUP_STEPS; i++) {
  simClock += 1 / 60;
  stepSim(simClock);
}

function render(clock) {
  // Bake dual pheromone fields into offscreen ImageData.
  for (let i = 0; i < cells; i++) {
    const hVal = Math.min(1, homeField[i] * 1.15);
    const fVal = Math.min(1, foodField[i] * 1.25);
    const r = Math.min(255, 11 + hVal * 238 + fVal * 26);
    const g = Math.min(255, 10 + hVal * 136 + fVal * 212);
    const b = Math.min(255, 9 + hVal * 18 + fVal * 204);
    const p = i << 2;
    px[p] = r;
    px[p + 1] = g;
    px[p + 2] = b;
    px[p + 3] = 255;
  }
  phCtx.putImageData(imgData, 0, 0);

  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(phCanvas, 0, 0, width, height);

  // Subtle cartographic grid lines.
  const sx = width / GRID_W;
  const sy = height / GRID_H;
  ctx.strokeStyle = 'rgba(243, 239, 230, 0.045)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  const stepX = width / 12;
  for (let gx = stepX; gx < width; gx += stepX) {
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, height);
  }
  const stepY = height / 7;
  for (let gy = stepY; gy < height; gy += stepY) {
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
  }
  ctx.stroke();

  // Draw Nest hub with pulsing rings.
  const nx = nest.x * sx;
  const ny = nest.y * sy;
  const nPulse = 0.5 + 0.5 * Math.sin(clock * 2.8);
  ctx.drawImage(amberGlow, nx - 64, ny - 64, 128, 128);
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.72)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(nx, ny, 14 + nPulse * 5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.25)';
  ctx.beginPath();
  ctx.arc(nx, ny, 28 + nPulse * 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(nx, ny, 5.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = '#f5c26b';
  ctx.textAlign = 'center';
  ctx.fillText('NEST HUB', nx, ny + 38);

  // Draw Food nodes with rotating harvest rings.
  for (let f = 0; f < foods.length; f++) {
    const node = foods[f];
    const fx = node.x * sx;
    const fy = node.y * sy;
    const pulse = 0.5 + 0.5 * Math.sin(clock * 2.6 + node.phase);
    ctx.drawImage(cyanGlow, fx - 58, fy - 58, 116, 116);

    ctx.strokeStyle = `rgba(45, 226, 214, ${(0.35 + pulse * 0.45).toFixed(3)})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(fx, fy, 13 + pulse * 6, clock * 0.7 + node.phase, clock * 0.7 + node.phase + Math.PI * 1.45);
    ctx.stroke();

    ctx.fillStyle = '#7bf5ec';
    ctx.beginPath();
    ctx.arc(fx, fy, 4.5 + pulse * 1.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#8ceae2';
    ctx.fillText(node.name, fx, fy + 30);
  }

  // Draw individual ants as crisp directional bodies; carriers glow with a cyan food crumb.
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  for (let i = 0; i < ANT_COUNT; i++) {
    const ax = xArr[i] * sx;
    const ay = yArr[i] * sy;
    const ca = Math.cos(aArr[i]);
    const sa = Math.sin(aArr[i]);
    const carrying = carryArr[i];

    ctx.strokeStyle = carrying ? '#9afcf4' : '#fde0a6';
    ctx.beginPath();
    ctx.moveTo(ax - ca * 3.4, ay - sa * 3.4);
    ctx.lineTo(ax + ca * 3.6, ay + sa * 3.6);
    ctx.stroke();

    if (carrying) {
      ctx.fillStyle = '#38f5e8';
      ctx.beginPath();
      ctx.arc(ax + ca * 4.5, ay + sa * 4.5, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  deliveredEl.textContent = String(delivered).padStart(3, '0');
}

render(simClock);

let lastTime = performance.now();
let accum = 0;
const STEP_DT = 1 / 50;

function frame(now) {
  const dt = Math.min(0.15, Math.max(0.01, (now - lastTime) / 1000));
  lastTime = now;
  accum += dt;
  let steps = 0;
  while (accum >= STEP_DT && steps < 7) {
    simClock += STEP_DT;
    stepSim(simClock);
    accum -= STEP_DT;
    steps++;
  }
  if (steps === 0) {
    simClock += dt;
    stepSim(simClock);
  }
  render(simClock);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
