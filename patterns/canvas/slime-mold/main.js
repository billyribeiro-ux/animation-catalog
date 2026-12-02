/**
 * Physarum slime mold simulation. Thousands of chemotactic agents expand outward from a central
 * inoculation spore, sensing both their own diffused trail map and pre-baked attractant fields
 * around six nutrient targets until branching bioluminescent transport veins bridge the graph.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAP_W = 280; // trail field width in simulation cells
const MAP_H = 175; // trail field height in simulation cells
const AGENT_COUNT = 3400; // active physarum plasma tips
const MOVE_SPEED = 1.48; // grid cells moved per simulation step
const SENSOR_DIST = 6.5; // forward sensor reach in grid cells
const SENSOR_ANGLE = 0.46; // radians offset for left and right chemo-sensors
const TURN_ANGLE = 0.42; // steering increment per step
const ATTRACT_WEIGHT = 0.95; // sensitivity to distant nutrient target gradients
const DECAY = 0.974; // trail persistence per diffusion step
const STEPS_PER_SECOND = 96; // simulation steps integrated per wall-clock second
const CYCLE_STEPS = 720; // steps before resetting to a fresh culture expansion
const WARMUP_STEPS = 24; // initial steps run so the first tendrils are visible on load
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const linkedEl = document.querySelector('[data-linked]');
const densityEl = document.querySelector('[data-density]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const N = MAP_W * MAP_H;
const trail = new Float32Array(N);
const trailTmp = new Float32Array(N);
const attract = new Float32Array(N);

const off = document.createElement('canvas');
off.width = MAP_W;
off.height = MAP_H;
const offCtx = off.getContext('2d');
const img = offCtx.createImageData(MAP_W, MAP_H);
const pixels = new Uint32Array(img.data.buffer);

// Inoculum center and six nutrient targets placed on the right two-thirds of the petri stage
const ORIGIN = { x: MAP_W * 0.63, y: MAP_H * 0.51 };
const TARGETS = [
  { id: 'N-01', x: MAP_W * 0.48, y: MAP_H * 0.25, reached: 0 },
  { id: 'N-02', x: MAP_W * 0.76, y: MAP_H * 0.21, reached: 0 },
  { id: 'N-03', x: MAP_W * 0.89, y: MAP_H * 0.46, reached: 0 },
  { id: 'N-04', x: MAP_W * 0.81, y: MAP_H * 0.79, reached: 0 },
  { id: 'N-05', x: MAP_W * 0.54, y: MAP_H * 0.81, reached: 0 },
  { id: 'N-06', x: MAP_W * 0.41, y: MAP_H * 0.54, reached: 0 },
];

// Precompute smooth chemoattractant gradient radiating from all nutrient targets
function buildAttractField() {
  attract.fill(0);
  for (let y = 0; y < MAP_H; y++) {
    const row = y * MAP_W;
    for (let x = 0; x < MAP_W; x++) {
      let best = 0;
      for (let t = 0; t < TARGETS.length; t++) {
        const tg = TARGETS[t];
        const dx = x - tg.x;
        const dy = y - tg.y;
        const dist = Math.hypot(dx, dy);
        // Broad chemotactic halo pulls extending tendrils directly toward each nutrient node
        const pull = Math.exp(-dist * 0.022) + 0.55 * Math.exp(-(dist * dist) / 220);
        if (pull > best) best = pull;
      }
      // Subtle ring corridor encourages inter-target bridging once nodes are reached
      const ox = x - ORIGIN.x;
      const oy = y - ORIGIN.y;
      const r = Math.hypot(ox, oy);
      const ring = 0.24 * Math.exp(-(((r - 58) / 14) ** 2));
      attract[row + x] = best + ring;
    }
  }
}

let seed = 91827;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

const ax = new Float32Array(AGENT_COUNT);
const ay = new Float32Array(AGENT_COUNT);
const aa = new Float32Array(AGENT_COUNT);
let simStep = 0;
let activeMass = 0;

function resetCulture() {
  trail.fill(0);
  simStep = 0;
  for (let t = 0; t < TARGETS.length; t++) TARGETS[t].reached = 0;
  for (let i = 0; i < AGENT_COUNT; i++) {
    // Emit agents outward in radial filaments aimed across all 360 degrees
    const angle = (i / AGENT_COUNT) * Math.PI * 2 + (rand() - 0.5) * 0.18;
    const radius = rand() * 7.5;
    ax[i] = ORIGIN.x + Math.cos(angle) * radius;
    ay[i] = ORIGIN.y + Math.sin(angle) * radius;
    aa[i] = angle;
  }
}

function sampleField(x, y) {
  const gx = x | 0;
  const gy = y | 0;
  if (gx < 2 || gx >= MAP_W - 2 || gy < 2 || gy >= MAP_H - 2) return -1;
  const idx = gy * MAP_W + gx;
  return trail[idx] + attract[idx] * ATTRACT_WEIGHT;
}

function step() {
  simStep++;
  if (simStep > CYCLE_STEPS) {
    resetCulture();
    for (let w = 0; w < WARMUP_STEPS; w++) step();
    return;
  }

  for (let i = 0; i < AGENT_COUNT; i++) {
    let x = ax[i];
    let y = ay[i];
    let ang = aa[i];

    const fL = sampleField(x + Math.cos(ang - SENSOR_ANGLE) * SENSOR_DIST, y + Math.sin(ang - SENSOR_ANGLE) * SENSOR_DIST);
    const fC = sampleField(x + Math.cos(ang) * SENSOR_DIST, y + Math.sin(ang) * SENSOR_DIST);
    const fR = sampleField(x + Math.cos(ang + SENSOR_ANGLE) * SENSOR_DIST, y + Math.sin(ang + SENSOR_ANGLE) * SENSOR_DIST);

    if (fC > fL && fC > fR) {
      ang += (rand() - 0.5) * 0.08;
    } else if (fC < fL && fC < fR) {
      ang += (rand() < 0.5 ? -TURN_ANGLE : TURN_ANGLE) * (0.7 + rand() * 0.5);
    } else if (fL > fR) {
      ang -= TURN_ANGLE;
    } else if (fR > fL) {
      ang += TURN_ANGLE;
    }

    let nx = x + Math.cos(ang) * MOVE_SPEED;
    let ny = y + Math.sin(ang) * MOVE_SPEED;

    // Soft containment inside petri boundary (leaving left margin clear for typography)
    const minX = MAP_W * 0.30;
    if (nx < minX || nx > MAP_W - 4 || ny < 4 || ny > MAP_H - 4) {
      nx = Math.max(minX, Math.min(MAP_W - 4, nx));
      ny = Math.max(4, Math.min(MAP_H - 4, ny));
      ang = Math.atan2(ORIGIN.y - ny, ORIGIN.x - nx) + (rand() - 0.5) * 1.4;
    }

    ax[i] = nx;
    ay[i] = ny;
    aa[i] = ang;

    const idx = (ny | 0) * MAP_W + (nx | 0);
    trail[idx] = Math.min(2.2, trail[idx] + 0.42);
  }

  // 3x3 weighted blur + exponential decay + nutrient reinforcement at colonized targets
  let litCells = 0;
  for (let y = 1; y < MAP_H - 1; y++) {
    const row = y * MAP_W;
    for (let x = 1; x < MAP_W - 1; x++) {
      const i = row + x;
      const blurred =
        (trail[i] * 4 +
          trail[i - 1] +
          trail[i + 1] +
          trail[i - MAP_W] +
          trail[i + MAP_W]) *
        0.125;
      const val = blurred * DECAY;
      trailTmp[i] = val;
      if (val > 0.14) litCells++;
    }
  }
  trail.set(trailTmp);
  activeMass = litCells / (N * 0.42);

  // Reinforce central spore and check which nutrient targets have been colonized
  const oIdx = (ORIGIN.y | 0) * MAP_W + (ORIGIN.x | 0);
  trail[oIdx] = Math.max(trail[oIdx], 1.5);
  for (let t = 0; t < TARGETS.length; t++) {
    const tg = TARGETS[t];
    const tIdx = (tg.y | 0) * MAP_W + (tg.x | 0);
    if (trail[tIdx] > 0.25) {
      tg.reached = Math.min(1, tg.reached + 0.08);
      trail[tIdx] = Math.min(2.0, trail[tIdx] + 0.22);
    }
  }
}

// Color ramp lookup table (256 entries): deep emerald-noir -> jade -> luminous chartreuse -> warm cream core
const LUT = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  const t = i / 255;
  let r, g, b;
  if (t < 0.35) {
    const k = t / 0.35;
    r = Math.round(7 + k * 24);
    g = Math.round(11 + k * 84);
    b = Math.round(10 + k * 56);
  } else if (t < 0.72) {
    const k = (t - 0.35) / 0.37;
    r = Math.round(31 + k * 158);
    g = Math.round(95 + k * 145);
    b = Math.round(66 - k * 10);
  } else {
    const k = (t - 0.72) / 0.28;
    r = Math.round(189 + k * 63);
    g = Math.round(240 + k * 15);
    b = Math.round(56 + k * 142);
  }
  LUT[i] = (255 << 24) | (b << 16) | (g << 8) | r;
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
  for (let i = 0; i < N; i++) {
    const v = Math.min(1, trail[i] * 0.72);
    const idx = Math.min(255, (Math.pow(v, 0.78) * 255) | 0);
    pixels[i] = LUT[idx];
  }
  offCtx.putImageData(img, 0, 0);

  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(off, 0, 0, width, height);

  const sx = width / MAP_W;
  const sy = height / MAP_H;
  const sc = Math.min(sx, sy);

  // Subtle concentric petri dish calibration rings around the central inoculum
  const ox = ORIGIN.x * sx;
  const oy = ORIGIN.y * sy;
  ctx.strokeStyle = 'rgba(130, 185, 168, 0.11)';
  ctx.lineWidth = 1;
  for (let ring = 1; ring <= 3; ring++) {
    ctx.beginPath();
    ctx.arc(ox, oy, ring * 26 * sc, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Draw inoculum ring
  ctx.beginPath();
  ctx.arc(ox, oy, 7 * sc, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(214, 255, 92, 0.75)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Draw the six nutrient target markers and coordinate tags
  let linkedCount = 0;
  ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'left';
  for (let t = 0; t < TARGETS.length; t++) {
    const tg = TARGETS[t];
    const px = tg.x * sx;
    const py = tg.y * sy;
    const active = tg.reached > 0.25;
    if (active) linkedCount++;

    ctx.beginPath();
    ctx.arc(px, py, (active ? 11.5 : 8.5) * sc * 0.45, 0, Math.PI * 2);
    ctx.strokeStyle = active ? 'rgba(214, 255, 92, 0.92)' : 'rgba(116, 178, 168, 0.46)';
    ctx.lineWidth = active ? 1.8 : 1.1;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(px, py, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = active ? '#f6ffba' : '#65a89d';
    ctx.fill();

    ctx.fillStyle = active ? 'rgba(235, 248, 198, 0.88)' : 'rgba(136, 176, 168, 0.65)';
    ctx.fillText(tg.id, px + 10, py + 3);
  }

  // Soft left scrim behind typography
  const veil = ctx.createLinearGradient(0, 0, width * 0.38, 0);
  veil.addColorStop(0, 'rgba(7, 11, 10, 0.96)');
  veil.addColorStop(0.7, 'rgba(7, 11, 10, 0.74)');
  veil.addColorStop(1, 'rgba(7, 11, 10, 0)');
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, width * 0.4, height);

  linkedEl.textContent = `${linkedCount} / ${TARGETS.length}`;
  densityEl.textContent = `${Math.min(99, Math.round(activeMass * 100))}%`;
}

buildAttractField();
resetCulture();
for (let w = 0; w < WARMUP_STEPS; w++) step();

new ResizeObserver(layout).observe(hero);
layout();
draw();

let lastNow = performance.now();
let stepCredit = 0;

function frame(now) {
  const dt = Math.min(0.28, Math.max(0, (now - lastNow) / 1000));
  lastNow = now;
  stepCredit += dt * STEPS_PER_SECOND;
  const run = Math.min(18, Math.floor(stepCredit));
  stepCredit -= run;
  for (let i = 0; i < run; i++) step();
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
