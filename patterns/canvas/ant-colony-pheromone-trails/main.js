/**
 * Ant Colony Pheromone Trails: autonomous foraging agents navigate between a central nest
 * and three food clusters using dual saturating, evaporating pheromone fields (amber home
 * scent and emerald food scent), forming living branching highways straight to every source.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ANT_COUNT = 280; // active foraging ants
const FIELD_W = 160; // pheromone field grid width
const FIELD_H = 96; // pheromone field grid height
const ANT_SPEED = 0.28; // normalized field-heights per second
const SENSOR_ANGLE = 0.52; // radians offset for left/right antennae sensors
const SENSOR_DIST = 6.5; // pheromone grid cells ahead of each ant
const TURN_RATE = 6.4; // steering responsiveness in radians/sec
const EVAPORATION = 0.992; // per-tick pheromone retention factor
const WARMUP_SECONDS = 3.2; // pre-simulated seconds so active highways span nest to all food
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const foodEl = document.querySelector('[data-food]');
const carryEl = document.querySelector('[data-carry]');
const antsEl = document.querySelector('[data-ants]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const trailCanvas = document.createElement('canvas');
trailCanvas.width = FIELD_W;
trailCanvas.height = FIELD_H;
const tctx = trailCanvas.getContext('2d');
const imgData = tctx.createImageData(FIELD_W, FIELD_H);
const px = imgData.data;

const fieldSize = FIELD_W * FIELD_H;
const homePher = new Float32Array(fieldSize);
const foodPher = new Float32Array(fieldSize);
const tempPher = new Float32Array(fieldSize);

const NEST = { x: FIELD_W * 0.41, y: FIELD_H * 0.52, r: 7.0 };
const FOODS = [
  { x: FIELD_W * 0.72, y: FIELD_H * 0.22, r: 7.8 },
  { x: FIELD_W * 0.85, y: FIELD_H * 0.52, r: 7.8 },
  { x: FIELD_W * 0.72, y: FIELD_H * 0.82, r: 7.8 },
];

let seed = 823;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const ants = [];
let delivered = 0;
let lastMs = 0;
let width = 1280;
let height = 720;

// Asymptotic saturating deposit prevents overlapping return trails near the nest from creating
// false pheromone peaks higher than the actual food cluster.
function depositGrad(field, fx, fy, cap, rate) {
  const gx = Math.floor(fx);
  const gy = Math.floor(fy);
  if (gx < 1 || gx >= FIELD_W - 1 || gy < 1 || gy >= FIELD_H - 1) return;
  const i = gy * FIELD_W + gx;
  if (field[i] < cap) field[i] += (cap - field[i]) * rate;
  const sideCap = cap * 0.78;
  const sideRate = rate * 0.42;
  if (field[i - 1] < sideCap) field[i - 1] += (sideCap - field[i - 1]) * sideRate;
  if (field[i + 1] < sideCap) field[i + 1] += (sideCap - field[i + 1]) * sideRate;
  if (field[i - FIELD_W] < sideCap) field[i - FIELD_W] += (sideCap - field[i - FIELD_W]) * sideRate;
  if (field[i + FIELD_W] < sideCap) field[i + FIELD_W] += (sideCap - field[i + FIELD_W]) * sideRate;
}

function sampleField(field, fx, fy) {
  const gx = Math.round(fx);
  const gy = Math.round(fy);
  if (gx < 0 || gx >= FIELD_W || gy < 0 || gy >= FIELD_H) return 0;
  return field[gy * FIELD_W + gx];
}

function initColony() {
  seed = 823;
  delivered = 0;
  homePher.fill(0);
  foodPher.fill(0);
  ants.length = 0;

  // Seed initial organic curved foraging highways with monotonic gradients toward each food cluster.
  for (let f = 0; f < FOODS.length; f++) {
    const fd = FOODS[f];
    const steps = 60;
    const bendX = f === 1 ? 0 : -4;
    const bendY = f === 0 ? -7 : f === 1 ? 6 : 7;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const mx = NEST.x + (fd.x - NEST.x) * t + Math.sin(t * Math.PI) * bendX;
      const my = NEST.y + (fd.y - NEST.y) * t + Math.sin(t * Math.PI) * bendY;
      depositGrad(homePher, mx, my, 0.95 * (1 - t * 0.72), 0.75);
      depositGrad(foodPher, mx, my, 0.95 * (0.22 + t * 0.78), 0.75);
    }
  }

  for (let i = 0; i < ANT_COUNT; i++) {
    const f = i % FOODS.length;
    const fd = FOODS[f];
    const t = 0.08 + rand() * 0.84;
    const bendY = f === 0 ? -7 : f === 1 ? 6 : 7;
    const cx = NEST.x + (fd.x - NEST.x) * t + (rand() - 0.5) * 7;
    const cy = NEST.y + (fd.y - NEST.y) * t + Math.sin(t * Math.PI) * bendY + (rand() - 0.5) * 7;
    const hasFood = i % 2 === 0;
    const target = hasFood ? NEST : fd;
    ants.push({
      x: cx,
      y: cy,
      angle: Math.atan2(target.y - cy, target.x - cx) + (rand() - 0.5) * 0.4,
      hasFood,
      strength: hasFood ? Math.max(0.25, t) : Math.max(0.25, 1 - t),
      targetIdx: f,
    });
  }

  const warmSteps = Math.round(WARMUP_SECONDS * 60);
  for (let i = 0; i < warmSteps; i++) step(1 / 60);
}

function diffuseAndDecay(field) {
  const w = FIELD_W;
  const h = FIELD_H;
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const i = row + x;
      const avg = (field[i] * 7 + field[i - 1] + field[i + 1] + field[i - w] + field[i + w]) / 11;
      tempPher[i] = avg * EVAPORATION;
    }
  }
  field.set(tempPher);
}

function step(dt) {
  const speed = ANT_SPEED * FIELD_H;

  // Anchor strong chemical maxima directly at the nest and at each food cluster.
  depositGrad(homePher, NEST.x, NEST.y, 1.0, 0.5);
  for (let f = 0; f < FOODS.length; f++) {
    depositGrad(foodPher, FOODS[f].x, FOODS[f].y, 1.0, 0.5);
  }

  for (let i = 0; i < ants.length; i++) {
    const a = ants[i];
    const targetField = a.hasFood ? homePher : foodPher;

    const sl = sampleField(targetField, a.x + Math.cos(a.angle - SENSOR_ANGLE) * SENSOR_DIST, a.y + Math.sin(a.angle - SENSOR_ANGLE) * SENSOR_DIST);
    const sc = sampleField(targetField, a.x + Math.cos(a.angle) * SENSOR_DIST, a.y + Math.sin(a.angle) * SENSOR_DIST);
    const sr = sampleField(targetField, a.x + Math.cos(a.angle + SENSOR_ANGLE) * SENSOR_DIST, a.y + Math.sin(a.angle + SENSOR_ANGLE) * SENSOR_DIST);

    const maxS = Math.max(sl, sc, sr);
    if (maxS > 0.03) {
      if (sc >= sl && sc >= sr) {
        a.angle += (rand() - 0.5) * 1.4 * dt;
      } else if (sl > sr) {
        a.angle -= TURN_RATE * dt;
      } else {
        a.angle += TURN_RATE * dt;
      }
    } else {
      a.angle += (rand() - 0.5) * 4.2 * dt;
    }

    // Subtle path-integration bearing keeps trails anchored cleanly between nest and food sources.
    const goal = a.hasFood ? NEST : FOODS[a.targetIdx % FOODS.length];
    const dxG = goal.x - a.x;
    const dyG = goal.y - a.y;
    const distG = Math.hypot(dxG, dyG);
    const toGoal = Math.atan2(dyG, dxG);
    const diff = ((toGoal - a.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    const pull = distG < 22 ? 4.4 : 1.15;
    a.angle += diff * pull * dt;

    a.x += Math.cos(a.angle) * speed * dt;
    a.y += Math.sin(a.angle) * speed * dt;

    if (a.x < 4) {
      a.x = 4;
      a.angle = Math.PI - a.angle;
    } else if (a.x > FIELD_W - 5) {
      a.x = FIELD_W - 5;
      a.angle = Math.PI - a.angle;
    }
    if (a.y < 4) {
      a.y = 4;
      a.angle = -a.angle;
    } else if (a.y > FIELD_H - 5) {
      a.y = FIELD_H - 5;
      a.angle = -a.angle;
    }

    // Monotonic gradient strength based on distance from the origin of the current leg.
    a.strength = Math.max(0.18, a.strength * Math.exp(-dt * 0.36));

    if (a.hasFood) {
      const distNest = Math.hypot(a.x - NEST.x, a.y - NEST.y);
      if (distNest > NEST.r + 3) {
        depositGrad(foodPher, a.x, a.y, a.strength, 0.24);
      }
      if (distNest < NEST.r) {
        a.hasFood = false;
        a.strength = 1;
        a.targetIdx = (a.targetIdx + (rand() < 0.35 ? 1 : 0)) % FOODS.length;
        const fd = FOODS[a.targetIdx];
        a.angle = Math.atan2(fd.y - NEST.y, fd.x - NEST.x) + (rand() - 0.5) * 0.65;
        delivered++;
      }
    } else {
      depositGrad(homePher, a.x, a.y, a.strength, 0.2);
      for (let f = 0; f < FOODS.length; f++) {
        const fd = FOODS[f];
        if (Math.hypot(a.x - fd.x, a.y - fd.y) < fd.r) {
          a.hasFood = true;
          a.strength = 1;
          a.targetIdx = f;
          a.angle = Math.atan2(NEST.y - a.y, NEST.x - a.x) + (rand() - 0.5) * 0.45;
          break;
        }
      }
    }
  }

  diffuseAndDecay(homePher);
  diffuseAndDecay(foodPher);
}

function render() {
  for (let i = 0; i < fieldSize; i++) {
    const hVal = Math.min(1, Math.pow(homePher[i] * 0.95, 0.9));
    const fVal = Math.min(1, Math.pow(foodPher[i] * 1.05, 0.9));
    const p = i * 4;
    px[p] = Math.min(255, Math.round(17 + hVal * 204 + fVal * 28));
    px[p + 1] = Math.min(255, Math.round(14 + hVal * 126 + fVal * 184));
    px[p + 2] = Math.min(255, Math.round(11 + hVal * 28 + fVal * 118));
    px[p + 3] = 255;
  }
  tctx.putImageData(imgData, 0, 0);

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(trailCanvas, 0, 0, width, height);

  const sx = width / FIELD_W;
  const sy = height / FIELD_H;
  const unit = Math.min(sx, sy);

  // Subterranean nest entrance
  const nx = NEST.x * sx;
  const ny = NEST.y * sy;
  ctx.strokeStyle = 'rgba(245, 170, 60, 0.34)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(nx, ny, NEST.r * unit * 1.5, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#2d1e12';
  ctx.beginPath();
  ctx.arc(nx, ny, NEST.r * unit, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f5aa3c';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  ctx.fillStyle = '#0d0906';
  ctx.beginPath();
  ctx.arc(nx, ny, NEST.r * unit * 0.42, 0, Math.PI * 2);
  ctx.fill();

  // Botanical food clusters
  for (let f = 0; f < FOODS.length; f++) {
    const fd = FOODS[f];
    const fx = fd.x * sx;
    const fy = fd.y * sy;
    const fr = fd.r * unit;

    ctx.strokeStyle = 'rgba(63, 224, 158, 0.42)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(fx, fy, fr * 1.32, 0, Math.PI * 2);
    ctx.stroke();

    for (let k = 0; k < 11; k++) {
      const ang = (k / 11) * Math.PI * 2 + f;
      const rad = (k % 3) * fr * 0.25;
      ctx.fillStyle = k % 2 === 0 ? '#3fe09e' : '#a7f3d0';
      ctx.beginPath();
      ctx.arc(fx + Math.cos(ang) * rad, fy + Math.sin(ang) * rad, fr * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  let carrying = 0;
  for (let i = 0; i < ants.length; i++) {
    const a = ants[i];
    if (a.hasFood) carrying++;
    const ax = a.x * sx;
    const ay = a.y * sy;
    const cos = Math.cos(a.angle);
    const sin = Math.sin(a.angle);

    ctx.strokeStyle = a.hasFood ? '#fff7dc' : '#ddb98f';
    ctx.lineWidth = Math.max(2.0, unit * 0.36);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ax - cos * unit * 0.74, ay - sin * unit * 0.74);
    ctx.lineTo(ax + cos * unit * 0.64, ay + sin * unit * 0.64);
    ctx.stroke();

    if (a.hasFood) {
      ctx.fillStyle = '#5ef2b6';
      ctx.beginPath();
      ctx.arc(ax + cos * unit * 0.92, ay + sin * unit * 0.92, Math.max(1.7, unit * 0.28), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  foodEl.textContent = String(delivered).padStart(3, '0');
  carryEl.textContent = String(carrying).padStart(3, '0');
  antsEl.textContent = String(ANT_COUNT);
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
  const fx = ((e.clientX - rect.left) / rect.width) * FIELD_W;
  const fy = ((e.clientY - rect.top) / rect.height) * FIELD_H;
  if (FOODS.length >= 6) FOODS.shift();
  FOODS.push({ x: fx, y: fy, r: 7.8 });
});

new ResizeObserver(layout).observe(hero);
layout();
initColony();
render();

function frame(now) {
  if (!lastMs) lastMs = now;
  const elapsed = Math.min(0.25, Math.max(0, (now - lastMs) / 1000));
  lastMs = now;
  let rem = elapsed;
  while (rem > 0.0005) {
    const dt = Math.min(1 / 60, rem);
    step(dt);
    rem -= dt;
  }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
