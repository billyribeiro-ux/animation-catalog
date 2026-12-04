/**
 * 2D Physarum polycephalum slime-mold transport network.
 *
 * Agents navigate a low-resolution scalar trail map by sampling three forward sensors
 * (left, center, right), steering toward the strongest chemical deposit and reinforcing
 * shared veins. A box-diffusion and evaporation pass runs every step, while a harmonic
 * nutrient wave pulses through the filaments and a 256-entry color LUT renders the buffer.
 */

// --- Tunables ---------------------------------------------------------------------------------
const AGENT_COUNT = 4200; // active slime-mold agents
const SIM_WIDTH = 420; // offscreen simulation width in cells
const SIM_HEIGHT = 236; // offscreen simulation height in cells
const SENSOR_ANGLE = 0.44; // radians offset for left/right chemo-sensors
const SENSOR_DIST = 9.5; // look-ahead distance in simulation cells
const TURN_SPEED = 0.42; // radians turned per step toward strongest scent
const MOVE_SPEED = 1.45; // cells traveled per simulation step
const DEPOSIT = 0.48; // chemical trail deposited by each agent per step
const DECAY = 0.93; // trail retention per step after diffusion
const PULSE_SPEED = 2.6; // radians/sec for organic vascular pulse wave
const WARMUP_STEPS = 135; // pre-simulation steps so veins are mature on first frame
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const agentsLabel = document.querySelector('[data-agents]');
const fluxLabel = document.querySelector('[data-flux]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

agentsLabel.textContent = AGENT_COUNT.toLocaleString('en-US');

// Offscreen simulation canvas for fast pixel-buffer rendering and smooth CSS/canvas scaling.
const simCanvas = document.createElement('canvas');
simCanvas.width = SIM_WIDTH;
simCanvas.height = SIM_HEIGHT;
const simCtx = simCanvas.getContext('2d');
const imgData = simCtx.createImageData(SIM_WIDTH, SIM_HEIGHT);
const pixels = imgData.data;

const totalCells = SIM_WIDTH * SIM_HEIGHT;
let trail = new Float32Array(totalCells);
let trailNext = new Float32Array(totalCells);

// Deterministic PRNG for reproducible organic structures.
let seed = 41923;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Nutrient anchor nodes arranged in the center-right field so veins frame the editorial copy.
const nodes = [
  { x: SIM_WIDTH * 0.64, y: SIM_HEIGHT * 0.46, phase: 0.0, r: 9 },
  { x: SIM_WIDTH * 0.84, y: SIM_HEIGHT * 0.24, phase: 1.7, r: 7 },
  { x: SIM_WIDTH * 0.86, y: SIM_HEIGHT * 0.74, phase: 3.1, r: 7.5 },
  { x: SIM_WIDTH * 0.46, y: SIM_HEIGHT * 0.22, phase: 4.5, r: 6.5 },
  { x: SIM_WIDTH * 0.48, y: SIM_HEIGHT * 0.79, phase: 2.4, r: 6.5 },
];

// Flat typed arrays for agents (zero per-frame allocations).
const ax = new Float32Array(AGENT_COUNT);
const ay = new Float32Array(AGENT_COUNT);
const aa = new Float32Array(AGENT_COUNT);

for (let i = 0; i < AGENT_COUNT; i++) {
  const hub = nodes[i % nodes.length];
  const r = Math.sqrt(rand()) * 68;
  const theta = rand() * Math.PI * 2;
  ax[i] = (hub.x + Math.cos(theta) * r + SIM_WIDTH) % SIM_WIDTH;
  ay[i] = (hub.y + Math.sin(theta) * r + SIM_HEIGHT) % SIM_HEIGHT;
  aa[i] = theta + Math.PI + (rand() - 0.5) * 0.9;
}

// Precompute 256-entry RGB color ramp: abyssal green -> teal -> emerald -> chartreuse -> gold-white.
const lutR = new Uint8Array(256);
const lutG = new Uint8Array(256);
const lutB = new Uint8Array(256);
const stops = [
  [0.0, 5, 8, 7],
  [0.18, 9, 34, 30],
  [0.44, 24, 112, 92],
  [0.72, 134, 214, 108],
  [0.9, 218, 246, 130],
  [1.0, 252, 250, 214],
];
for (let i = 0; i < 256; i++) {
  const t = Math.pow(i / 255, 0.82);
  let s = 0;
  while (s < stops.length - 2 && t > stops[s + 1][0]) s++;
  const [t0, r0, g0, b0] = stops[s];
  const [t1, r1, g1, b1] = stops[s + 1];
  const u = (t - t0) / Math.max(0.0001, t1 - t0);
  lutR[i] = Math.round(r0 + (r1 - r0) * u);
  lutG[i] = Math.round(g0 + (g1 - g0) * u);
  lutB[i] = Math.round(b0 + (b1 - b0) * u);
}

const pointer = { active: false, x: SIM_WIDTH * 0.65, y: SIM_HEIGHT * 0.5 };
hero.addEventListener('pointermove', (event) => {
  const rect = hero.getBoundingClientRect();
  pointer.active = true;
  pointer.x = ((event.clientX - rect.left) / rect.width) * SIM_WIDTH;
  pointer.y = ((event.clientY - rect.top) / rect.height) * SIM_HEIGHT;
});
hero.addEventListener('pointerleave', () => {
  pointer.active = false;
});

function sampleTrail(x, y) {
  let ix = Math.round(x);
  let iy = Math.round(y);
  if (ix < 0) ix += SIM_WIDTH;
  else if (ix >= SIM_WIDTH) ix -= SIM_WIDTH;
  if (iy < 0) iy += SIM_HEIGHT;
  else if (iy >= SIM_HEIGHT) iy -= SIM_HEIGHT;
  return trail[iy * SIM_WIDTH + ix];
}

function stepSim(clock) {
  // Seed pulsing chemoattractant at nutrient nodes so main veins connect and breathe.
  for (let n = 0; n < nodes.length; n++) {
    const node = nodes[n];
    const pulse = 0.55 + 0.45 * Math.sin(clock * PULSE_SPEED + node.phase);
    const cx = Math.round(node.x);
    const cy = Math.round(node.y);
    const rad = Math.round(node.r);
    for (let dy = -rad; dy <= rad; dy++) {
      const yy = cy + dy;
      if (yy < 1 || yy >= SIM_HEIGHT - 1) continue;
      for (let dx = -rad; dx <= rad; dx++) {
        const xx = cx + dx;
        if (xx < 1 || xx >= SIM_WIDTH - 1) continue;
        const d2 = dx * dx + dy * dy;
        if (d2 <= rad * rad) {
          const idx = yy * SIM_WIDTH + xx;
          const add = (1 - Math.sqrt(d2) / rad) * 0.34 * pulse;
          const nextVal = trail[idx] + add;
          trail[idx] = nextVal > 1.8 ? 1.8 : nextVal;
        }
      }
    }
  }

  if (pointer.active) {
    const px = Math.round(pointer.x);
    const py = Math.round(pointer.y);
    for (let dy = -6; dy <= 6; dy++) {
      const yy = py + dy;
      if (yy < 1 || yy >= SIM_HEIGHT - 1) continue;
      for (let dx = -6; dx <= 6; dx++) {
        const xx = px + dx;
        if (xx < 1 || xx >= SIM_WIDTH - 1) continue;
        if (dx * dx + dy * dy <= 36) {
          const idx = yy * SIM_WIDTH + xx;
          trail[idx] = Math.min(1.8, trail[idx] + 0.45);
        }
      }
    }
  }

  // Move and steer all agents.
  for (let i = 0; i < AGENT_COUNT; i++) {
    const x = ax[i];
    const y = ay[i];
    let angle = aa[i];

    const fl = sampleTrail(x + Math.cos(angle - SENSOR_ANGLE) * SENSOR_DIST, y + Math.sin(angle - SENSOR_ANGLE) * SENSOR_DIST);
    const fc = sampleTrail(x + Math.cos(angle) * SENSOR_DIST, y + Math.sin(angle) * SENSOR_DIST);
    const fr = sampleTrail(x + Math.cos(angle + SENSOR_ANGLE) * SENSOR_DIST, y + Math.sin(angle + SENSOR_ANGLE) * SENSOR_DIST);

    if (fc > fl && fc > fr) {
      angle += (rand() - 0.5) * 0.08;
    } else if (fc < fl && fc < fr) {
      angle += (rand() < 0.5 ? -1 : 1) * TURN_SPEED;
    } else if (fl > fr) {
      angle -= TURN_SPEED;
    } else if (fr > fl) {
      angle += TURN_SPEED;
    }

    let nx = x + Math.cos(angle) * MOVE_SPEED;
    let ny = y + Math.sin(angle) * MOVE_SPEED;

    if (nx < 2 || nx >= SIM_WIDTH - 2) {
      nx = Math.max(2, Math.min(SIM_WIDTH - 3, nx));
      angle = Math.PI - angle + (rand() - 0.5) * 0.4;
    }
    if (ny < 2 || ny >= SIM_HEIGHT - 2) {
      ny = Math.max(2, Math.min(SIM_HEIGHT - 3, ny));
      angle = -angle + (rand() - 0.5) * 0.4;
    }

    ax[i] = nx;
    ay[i] = ny;
    aa[i] = angle;

    const idx = (ny | 0) * SIM_WIDTH + (nx | 0);
    const deposited = trail[idx] + DEPOSIT;
    trail[idx] = deposited > 2.0 ? 2.0 : deposited;
  }

  // 3x3 diffusion + evaporation pass.
  const w = SIM_WIDTH;
  const h = SIM_HEIGHT;
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    const up = row - w;
    const dn = row + w;
    for (let x = 1; x < w - 1; x++) {
      const sum =
        trail[up + x - 1] + trail[up + x] + trail[up + x + 1] +
        trail[row + x - 1] + trail[row + x] * 2 + trail[row + x + 1] +
        trail[dn + x - 1] + trail[dn + x] + trail[dn + x + 1];
      trailNext[row + x] = (sum * 0.1) * DECAY;
    }
  }
  const tmp = trail;
  trail = trailNext;
  trailNext = tmp;
}

let width = 1;
let height = 1;

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.imageSmoothingEnabled = true;
}

new ResizeObserver(resize).observe(hero);
resize();

// Warm up so mature organic veins fill the stage immediately on frame 0.
let simClock = 0;
for (let i = 0; i < WARMUP_STEPS; i++) {
  simClock += 1 / 60;
  stepSim(simClock);
}

function render(clock) {
  // Modulate trail brightness with a traveling peristaltic wave across the vascular web.
  const waveK = 0.032;
  const wavePhase = clock * PULSE_SPEED;
  for (let y = 0; y < SIM_HEIGHT; y++) {
    const row = y * SIM_WIDTH;
    const yOff = y * 0.022;
    for (let x = 0; x < SIM_WIDTH; x++) {
      const idx = row + x;
      const v = trail[idx];
      const pulse = 0.78 + 0.32 * Math.sin(x * waveK - wavePhase + Math.sin(yOff + clock * 0.7) * 1.4);
      let c = (v * pulse * 215) | 0;
      if (c > 255) c = 255;
      else if (c < 0) c = 0;
      const p = idx << 2;
      pixels[p] = lutR[c];
      pixels[p + 1] = lutG[c];
      pixels[p + 2] = lutB[c];
      pixels[p + 3] = 255;
    }
  }
  simCtx.putImageData(imgData, 0, 0);

  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(simCanvas, 0, 0, width, height);

  // Subtle nutrient node halos and scientific crosshair rings.
  const sx = width / SIM_WIDTH;
  const sy = height / SIM_HEIGHT;
  ctx.lineWidth = 1;
  for (let n = 0; n < nodes.length; n++) {
    const node = nodes[n];
    const pulse = 0.5 + 0.5 * Math.sin(clock * PULSE_SPEED + node.phase);
    const nx = node.x * sx;
    const ny = node.y * sy;
    const ringR = (10 + pulse * 14);
    ctx.strokeStyle = `rgba(214, 245, 122, ${(0.18 + pulse * 0.34).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(nx, ny, ringR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = `rgba(248, 252, 212, ${(0.55 + pulse * 0.4).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(nx, ny, 2.5 + pulse * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  fluxLabel.textContent = (0.5 + 0.5 * Math.sin(clock * PULSE_SPEED)).toFixed(2);
}

// Render initial frame synchronously before rAF ticks.
render(simClock);

let lastTime = performance.now();
let accum = 0;
const STEP_DT = 1 / 45;

function frame(now) {
  const dt = Math.min(0.14, Math.max(0.008, (now - lastTime) / 1000));
  lastTime = now;
  accum += dt;
  let steps = 0;
  while (accum >= STEP_DT && steps < 6) {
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
