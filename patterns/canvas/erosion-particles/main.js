/**
 * Erosion particles. A layered sedimentary monolith lives in a compact offscreen hardness grid
 * while an incoming wind stream strikes its windward face from the left, progressively carving
 * flutes into softer stone strata and sweeping color-matched dust plumes downwind.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRID_W = 240; // erosion field horizontal resolution
const GRID_H = 160; // erosion field vertical resolution
const WIND_PARTICLES = 950; // incoming abrasive wind grains from the left
const SEDIMENT_CAP = 2400; // displaced stone dust particles in flight
const WIND_SPEED = 110; // grid cells per second along the prevailing breeze
const EROSION_POWER = 0.24; // hardness removed per grazing impact
const TURBULENCE = 22; // vertical curl amplitude in the downwind wake
const CYCLE_THRESHOLD = 0.22; // remaining mass fraction that triggers a fresh monolith
const WARMUP_SECONDS = 0.45; // simulation seconds pre-run before first paint
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const massEl = document.querySelector('[data-mass]');
const grainsEl = document.querySelector('[data-grains]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const off = document.createElement('canvas');
off.width = GRID_W;
off.height = GRID_H;
const offCtx = off.getContext('2d');
const img = offCtx.createImageData(GRID_W, GRID_H);
const pixels = new Uint32Array(img.data.buffer);

const N = GRID_W * GRID_H;
const material = new Float32Array(N);
const original = new Uint8Array(N);
const strataCol = new Uint32Array(N);
const strataBand = new Uint8Array(N);

const BANDS = [
  [30, 26, 23],
  [64, 54, 46],
  [124, 76, 48],
  [184, 70, 28],
  [162, 112, 64],
  [44, 39, 35],
  [202, 130, 72],
  [84, 71, 60],
];
const BAND_FILL = BANDS.map(([r, g, b]) => `rgb(${r},${g},${b})`);
const BAND_FADE = BANDS.map(([r, g, b]) => `rgba(${r},${g},${b},0.46)`);

let seed = 1337;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

const packABGR = (r, g, b, a) => ((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255);
const GHOST_COL = packABGR(172, 161, 144, 62);

let initialMass = 1;
let currentMass = 1;
let erodedTotal = 0;

function buildMonolith() {
  material.fill(0);
  original.fill(0);
  initialMass = 0;
  erodedTotal = 0;

  // Place monolith left-of-center inside the right stage so long sediment plumes sweep cleanly right
  const cx = GRID_W * 0.42;
  const cy = GRID_H * 0.51;
  for (let y = 0; y < GRID_H; y++) {
    const ny = (y - cy) / (GRID_H * 0.37);
    for (let x = 0; x < GRID_W; x++) {
      const nx = (x - cx) / (GRID_W * 0.145);
      const idx = y * GRID_W + x;

      const stepWidth = ny < -0.55 ? 0.62 : ny < -0.15 ? 0.88 : 1.06;
      const crown = ny > -0.96 && ny < 0.96;
      const inBody = crown && Math.abs(nx) < stepWidth - Math.max(0, -ny - 0.5) * 0.35;
      const inWing = nx > 0.25 && nx < 1.45 && ny > -0.4 && ny < 0.46;
      const archDx = (nx - 0.04) / 0.36;
      const archDy = (ny - 0.36) / 0.52;
      const inArch = ny > 0.36 ? Math.abs(archDx) < 1 && ny < 0.97 : archDx * archDx + archDy * archDy < 1;

      if ((inBody || inWing) && !inArch) {
        const warp = Math.sin(x * 0.065) * 3.4 + Math.cos(x * 0.16) * 1.3;
        const bi = Math.abs(Math.floor(((y + warp) * 0.16) % BANDS.length)) % BANDS.length;
        const col = BANDS[bi];
        // Darker rock resists erosion longer, creating dramatic wind-carved ribs
        const hardness = 0.85 + (bi % 3 === 0 ? 0.85 : bi % 2 === 0 ? 0.35 : 0.1) + rand() * 0.18;
        const shade = 0.88 + 0.14 * (1 - (nx + 1.1) * 0.32) + (rand() - 0.5) * 0.06;
        const r = Math.max(0, Math.min(255, Math.round(col[0] * shade)));
        const g = Math.max(0, Math.min(255, Math.round(col[1] * shade)));
        const b = Math.max(0, Math.min(255, Math.round(col[2] * shade)));

        material[idx] = hardness;
        original[idx] = 1;
        strataCol[idx] = packABGR(r, g, b, 255);
        strataBand[idx] = bi;
        initialMass += hardness;
      }
    }
  }
  currentMass = initialMass;
}

const windX = new Float32Array(WIND_PARTICLES);
const windY = new Float32Array(WIND_PARTICLES);
const windVx = new Float32Array(WIND_PARTICLES);
const windVy = new Float32Array(WIND_PARTICLES);

// Spawn wind strictly upwind (left of the monolith) so erosion always carves inward from exposed faces
function resetWind(i, spreadUpwind) {
  windX[i] = spreadUpwind ? rand() * (GRID_W * 0.24) : -2 - rand() * 18;
  windY[i] = GRID_H * (0.06 + rand() * 0.88);
  windVx[i] = WIND_SPEED * (0.86 + rand() * 0.34);
  windVy[i] = (rand() - 0.48) * 10;
}
for (let i = 0; i < WIND_PARTICLES; i++) resetWind(i, true);

// Preallocated displaced stone sediment pool
const sedX = new Float32Array(SEDIMENT_CAP);
const sedY = new Float32Array(SEDIMENT_CAP);
const sedVx = new Float32Array(SEDIMENT_CAP);
const sedVy = new Float32Array(SEDIMENT_CAP);
const sedLife = new Float32Array(SEDIMENT_CAP);
const sedMax = new Float32Array(SEDIMENT_CAP);
const sedBand = new Uint8Array(SEDIMENT_CAP);
const sedSize = new Float32Array(SEDIMENT_CAP);
let sedCursor = 0;

function spawnSediment(gx, gy, band, impactVx) {
  const i = sedCursor;
  sedCursor = (sedCursor + 1) % SEDIMENT_CAP;
  sedX[i] = gx + 0.5;
  sedY[i] = gy + (rand() - 0.5) * 1.2;
  sedVx[i] = impactVx * (0.58 + rand() * 0.46) + 22;
  sedVy[i] = (rand() - 0.5) * 34;
  const maxL = 1.0 + rand() * 1.25;
  sedLife[i] = maxL;
  sedMax[i] = maxL;
  sedBand[i] = band;
  sedSize[i] = 1.2 + rand() * 1.9;
}

let simClock = 0;
let pointerX = -1;
let pointerY = -1;

function step(dt) {
  simClock += dt;

  for (let i = 0; i < WIND_PARTICLES; i++) {
    let x = windX[i];
    let y = windY[i];
    let vx = windVx[i];
    let vy = windVy[i];

    const gust = Math.sin(simClock * 2.2 + y * 0.075 + x * 0.025) * TURBULENCE;
    vy += (gust - vy) * Math.min(1, dt * 3.0);

    if (pointerX >= 0) {
      const dx = x - pointerX;
      const dy = y - pointerY;
      const d2 = dx * dx + dy * dy;
      if (d2 < 420 && d2 > 1) {
        const d = Math.sqrt(d2);
        const push = (1 - d / 20.5) * 240 * dt;
        vy += (dy / d) * push;
        vx += push * 0.4;
      }
    }

    const nx = x + vx * dt;
    const ny = y + vy * dt;
    const gx = nx | 0;
    const gy = ny | 0;

    if (gx >= 0 && gx < GRID_W && gy >= 0 && gy < GRID_H) {
      const idx = gy * GRID_W + gx;
      const m = material[idx];
      if (m > 0) {
        const bite = Math.min(m, EROSION_POWER * (0.75 + rand() * 0.55));
        material[idx] = m - bite;
        currentMass -= bite;
        const band = strataBand[idx];
        if (material[idx] <= 0.04) {
          currentMass -= material[idx];
          material[idx] = 0;
          erodedTotal++;
          spawnSediment(gx, gy, band, vx);
          if (rand() < 0.72) spawnSediment(gx, gy, band, vx * 0.9);
        } else if (rand() < 0.18) {
          spawnSediment(gx, gy, band, vx * 0.78);
        }
        // Impacting grain is consumed or rebounds back into fresh wind stream (never tunnels inside)
        resetWind(i, false);
        continue;
      }
    }

    windX[i] = nx;
    windY[i] = ny;
    windVx[i] = vx + (WIND_SPEED - vx) * Math.min(1, dt * 1.6);
    windVy[i] = vy;

    if (nx > GRID_W + 4 || ny < -8 || ny > GRID_H + 8) {
      resetWind(i, false);
    }
  }

  // Step airborne sediment grains curling gracefully across the right side of the canvas
  for (let i = 0; i < SEDIMENT_CAP; i++) {
    const life = sedLife[i];
    if (life <= 0) continue;
    sedLife[i] = life - dt;
    const x = sedX[i];
    const y = sedY[i];
    const swirl = Math.sin(simClock * 2.8 + x * 0.065 + y * 0.055) * TURBULENCE * 1.35;
    sedVx[i] += (WIND_SPEED * 0.94 - sedVx[i]) * Math.min(1, dt * 2.0);
    sedVy[i] += (swirl + 3.5 - sedVy[i]) * Math.min(1, dt * 2.5);
    sedX[i] = x + sedVx[i] * dt;
    sedY[i] = y + sedVy[i] * dt;
  }

  if (currentMass / initialMass < CYCLE_THRESHOLD) {
    buildMonolith();
  }
}

function updateRaster() {
  for (let i = 0; i < N; i++) {
    if (material[i] > 0) pixels[i] = strataCol[i];
    else if (original[i]) pixels[i] = GHOST_COL;
    else pixels[i] = 0;
  }
  offCtx.putImageData(img, 0, 0);
}

let width = 1;
let height = 1;
let fieldX = 0;
let fieldY = 0;
let fieldW = 1;
let fieldH = 1;
let leftVeil = null;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const side = width >= 900;
  fieldX = side ? width * 0.25 : 0;
  fieldW = width - fieldX;
  fieldH = height;
  fieldY = 0;

  leftVeil = ctx.createLinearGradient(0, 0, width * 0.39, 0);
  leftVeil.addColorStop(0, 'rgba(243, 239, 230, 0.96)');
  leftVeil.addColorStop(0.72, 'rgba(243, 239, 230, 0.72)');
  leftVeil.addColorStop(1, 'rgba(243, 239, 230, 0)');
}

function draw() {
  ctx.fillStyle = '#f3efe6';
  ctx.fillRect(0, 0, width, height);

  // Subtle horizontal datum lines
  ctx.strokeStyle = 'rgba(25, 23, 20, 0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let row = 1; row < 6; row++) {
    const y = Math.round((height * row) / 6) + 0.5;
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  const sx = fieldW / GRID_W;
  const sy = fieldH / GRID_H;

  // Incoming wind streamlines
  ctx.strokeStyle = 'rgba(130, 114, 94, 0.26)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < WIND_PARTICLES; i += 2) {
    const px = fieldX + windX[i] * sx;
    const py = fieldY + windY[i] * sy;
    const tail = 10 + (windVx[i] / WIND_SPEED) * 9;
    ctx.moveTo(px - tail, py - windVy[i] * 0.045);
    ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Blit stratified eroding monolith
  updateRaster();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(off, fieldX, fieldY, fieldW, fieldH);

  // Batch airborne sediment by stratum band (zero per-particle string allocations)
  for (let b = 0; b < BANDS.length; b++) {
    ctx.fillStyle = BAND_FILL[b];
    for (let i = 0; i < SEDIMENT_CAP; i++) {
      const life = sedLife[i];
      if (life <= 0 || sedBand[i] !== b || life < sedMax[i] * 0.38) continue;
      const px = fieldX + sedX[i] * sx;
      const py = fieldY + sedY[i] * sy;
      if (px > width + 8 || py < -8 || py > height + 8) continue;
      const sz = sedSize[i] * (0.75 + 0.45 * (sx / 4));
      ctx.fillRect(px, py, sz * 2.1, sz * 0.85);
    }
    ctx.fillStyle = BAND_FADE[b];
    for (let i = 0; i < SEDIMENT_CAP; i++) {
      const life = sedLife[i];
      if (life <= 0 || sedBand[i] !== b || life >= sedMax[i] * 0.38) continue;
      const px = fieldX + sedX[i] * sx;
      const py = fieldY + sedY[i] * sy;
      if (px > width + 8 || py < -8 || py > height + 8) continue;
      const sz = sedSize[i] * (0.6 + 0.35 * (sx / 4));
      ctx.fillRect(px, py, sz * 2.6, sz * 0.72);
    }
  }

  ctx.fillStyle = leftVeil;
  ctx.fillRect(0, 0, width * 0.4, height);

  const pct = Math.max(0, Math.min(100, Math.round((currentMass / initialMass) * 100)));
  massEl.textContent = `${pct}%`;
  grainsEl.textContent = String(erodedTotal).padStart(4, '0');
}

hero.addEventListener('pointermove', (event) => {
  const rect = hero.getBoundingClientRect();
  pointerX = ((event.clientX - rect.left - fieldX) / fieldW) * GRID_W;
  pointerY = ((event.clientY - rect.top - fieldY) / fieldH) * GRID_H;
});
hero.addEventListener('pointerleave', () => {
  pointerX = -1;
  pointerY = -1;
});

buildMonolith();
new ResizeObserver(layout).observe(hero);
layout();

const FIXED_DT = 1 / 60;
for (let t = 0; t < WARMUP_SECONDS; t += FIXED_DT) step(FIXED_DT);
draw();

let lastNow = performance.now();
let accumulator = 0;

function frame(now) {
  const realDt = Math.min(0.28, Math.max(0, (now - lastNow) / 1000));
  lastNow = now;
  accumulator += realDt;
  let sub = 0;
  while (accumulator >= FIXED_DT && sub < 14) {
    step(FIXED_DT);
    accumulator -= FIXED_DT;
    sub++;
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
