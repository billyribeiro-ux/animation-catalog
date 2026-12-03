/**
 * Spring lattice poke. A 2D spring-mass net with pinned perimeter nodes receives rhythmic
 * localized impulses (plus pointer clicks) that propagate taut elastic waves across both
 * in-plane displacement and projected membrane height.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 34; // horizontal lattice columns
const ROWS = 22; // vertical lattice rows
const STIFFNESS = 190; // neighbor spring stiffness
const ANCHOR = 16; // gentle restoring pull toward rest position
const DAMPING = 2.4; // velocity damping rate
const POKE_INTERVAL = 0.85; // seconds between rhythmic impulses
const POKE_STRENGTH = 680; // impulse velocity peak
const POKE_RADIUS = 3.2; // impulse Gaussian spread in grid cells
const HEIGHT_LIFT = 0.42; // vertical projection factor for out-of-plane wave depth
const FIXED_DT = 1 / 60; // physics integration substep
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const countEl = document.querySelector('[data-count]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const TOTAL = COLS * ROWS;
const ox = new Float32Array(TOTAL);
const oy = new Float32Array(TOTAL);
const dx = new Float32Array(TOTAL);
const dy = new Float32Array(TOTAL);
const dz = new Float32Array(TOTAL);
const vx = new Float32Array(TOTAL);
const vy = new Float32Array(TOTAL);
const vz = new Float32Array(TOTAL);
const ax = new Float32Array(TOTAL);
const ay = new Float32Array(TOTAL);
const az = new Float32Array(TOTAL);

// Curated rhythmic poke locations in normalized lattice coordinates (avoiding left copy).
const POKE_SEQUENCE = [
  [0.64, 0.46],
  [0.80, 0.28],
  [0.52, 0.72],
  [0.74, 0.66],
  [0.56, 0.30],
  [0.84, 0.52],
];

// Fixed ring buffer of visual impact rings (no per-frame allocations).
const MAX_RINGS = 6;
const ringX = new Float32Array(MAX_RINGS);
const ringY = new Float32Array(MAX_RINGS);
const ringAge = new Float32Array(MAX_RINGS).fill(99);
let ringHead = 0;

let width = 1280;
let height = 720;
let cellW = 36;
let cellH = 30;
let pokeTimer = 0;
let pokeIndex = 0;
let impulseCount = 0;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const padX = width * 0.04;
  const padY = height * 0.06;
  cellW = (width - padX * 2) / (COLS - 1);
  cellH = (height - padY * 2) / (ROWS - 1);
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c;
      ox[i] = padX + c * cellW;
      oy[i] = padY + r * cellH;
    }
  }
}

function pokeGrid(gc, gr, strength = POKE_STRENGTH) {
  const inv2R2 = 1 / (2 * POKE_RADIUS * POKE_RADIUS);
  for (let r = 1; r < ROWS - 1; r++) {
    const dr = r - gr;
    for (let c = 1; c < COLS - 1; c++) {
      const dc = c - gc;
      const dist2 = dc * dc + dr * dr;
      if (dist2 > POKE_RADIUS * POKE_RADIUS * 6) continue;
      const w = Math.exp(-dist2 * inv2R2);
      const i = r * COLS + c;
      const dist = Math.sqrt(dist2) + 0.35;
      // Outward radial elastic shove + crisp downward drumhead impulse.
      vx[i] += (dc / dist) * strength * 0.48 * w;
      vy[i] += (dr / dist) * strength * 0.48 * w;
      vz[i] -= strength * 1.15 * w;
    }
  }
  const ci = Math.max(0, Math.min(COLS - 1, Math.round(gc)));
  const ri = Math.max(0, Math.min(ROWS - 1, Math.round(gr)));
  ringX[ringHead] = ox[ri * COLS + ci];
  ringY[ringHead] = oy[ri * COLS + ci];
  ringAge[ringHead] = 0;
  ringHead = (ringHead + 1) % MAX_RINGS;

  impulseCount++;
  countEl.textContent = String(impulseCount).padStart(2, '0');
}

function triggerNextPoke() {
  const [u, v] = POKE_SEQUENCE[pokeIndex % POKE_SEQUENCE.length];
  pokeIndex++;
  pokeGrid(u * (COLS - 1), v * (ROWS - 1), POKE_STRENGTH);
}

function stepPhysics(dt) {
  pokeTimer += dt;
  if (pokeTimer >= POKE_INTERVAL) {
    pokeTimer -= POKE_INTERVAL;
    triggerNextPoke();
  }

  for (let k = 0; k < MAX_RINGS; k++) {
    if (ringAge[k] < 10) ringAge[k] += dt;
  }

  for (let r = 1; r < ROWS - 1; r++) {
    const rowOff = r * COLS;
    for (let c = 1; c < COLS - 1; c++) {
      const i = rowOff + c;
      const l = i - 1;
      const ri = i + 1;
      const u = i - COLS;
      const d = i + COLS;

      const lapX = dx[l] + dx[ri] + dx[u] + dx[d] - 4 * dx[i];
      const lapY = dy[l] + dy[ri] + dy[u] + dy[d] - 4 * dy[i];
      const lapZ = dz[l] + dz[ri] + dz[u] + dz[d] - 4 * dz[i];

      ax[i] = lapX * STIFFNESS - dx[i] * ANCHOR - vx[i] * DAMPING;
      ay[i] = lapY * STIFFNESS - dy[i] * ANCHOR - vy[i] * DAMPING;
      az[i] = lapZ * STIFFNESS * 1.25 - dz[i] * ANCHOR * 0.9 - vz[i] * DAMPING * 0.82;
    }
  }

  for (let r = 1; r < ROWS - 1; r++) {
    const rowOff = r * COLS;
    for (let c = 1; c < COLS - 1; c++) {
      const i = rowOff + c;
      vx[i] += ax[i] * dt;
      vy[i] += ay[i] * dt;
      vz[i] += az[i] * dt;
      dx[i] += vx[i] * dt;
      dy[i] += vy[i] * dt;
      dz[i] += vz[i] * dt;
    }
  }
}

// Tension buckets keep draw calls tiny (4 paths instead of 1,500 individual strokes).
const BAND_STYLES = [
  { color: '#cfc8b8', width: 1.0 },
  { color: '#7a87ad', width: 1.35 },
  { color: '#2544a8', width: 1.9 },
  { color: '#e04826', width: 2.5 },
];

function draw() {
  ctx.fillStyle = '#f3efe7';
  ctx.fillRect(0, 0, width, height);

  // Expanding hairline impulse rings at recent poke epicenters.
  for (let k = 0; k < MAX_RINGS; k++) {
    const age = ringAge[k];
    if (age > 1.15) continue;
    const p = age / 1.15;
    const radius = 14 + p * Math.min(width, height) * 0.28;
    ctx.beginPath();
    ctx.arc(ringX[k], ringY[k], radius, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(224, 72, 38, ${(1 - p) * 0.42})`;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Draw lattice links in 4 batched tension passes.
  for (let band = 0; band < BAND_STYLES.length; band++) {
    ctx.beginPath();
    ctx.strokeStyle = BAND_STYLES[band].color;
    ctx.lineWidth = BAND_STYLES[band].width;

    for (let r = 0; r < ROWS; r++) {
      const rowOff = r * COLS;
      for (let c = 0; c < COLS; c++) {
        const i = rowOff + c;
        const x0 = ox[i] + dx[i];
        const y0 = oy[i] + dy[i] + dz[i] * HEIGHT_LIFT;

        if (c < COLS - 1) {
          const j = i + 1;
          const strain = Math.abs(dz[i] - dz[j]) * 0.11 + Math.hypot(dx[j] - dx[i], dy[j] - dy[i]) * 0.085;
          const b = strain < 0.24 ? 0 : strain < 0.65 ? 1 : strain < 1.35 ? 2 : 3;
          if (b === band) {
            ctx.moveTo(x0, y0);
            ctx.lineTo(ox[j] + dx[j], oy[j] + dy[j] + dz[j] * HEIGHT_LIFT);
          }
        }
        if (r < ROWS - 1) {
          const j = i + COLS;
          const strain = Math.abs(dz[i] - dz[j]) * 0.11 + Math.hypot(dx[j] - dx[i], dy[j] - dy[i]) * 0.085;
          const b = strain < 0.24 ? 0 : strain < 0.65 ? 1 : strain < 1.35 ? 2 : 3;
          if (b === band) {
            ctx.moveTo(x0, y0);
            ctx.lineTo(ox[j] + dx[j], oy[j] + dy[j] + dz[j] * HEIGHT_LIFT);
          }
        }
      }
    }
    ctx.stroke();
  }

  // Highlight displaced mass vertices in two fast passes (cobalt & vermilion crests).
  ctx.fillStyle = '#2544a8';
  ctx.beginPath();
  for (let i = 0; i < TOTAL; i++) {
    const energy = Math.abs(dz[i]) + Math.hypot(dx[i], dy[i]);
    if (energy >= 6 && energy < 16) {
      const px = ox[i] + dx[i];
      const py = oy[i] + dy[i] + dz[i] * HEIGHT_LIFT;
      ctx.moveTo(px + 2.4, py);
      ctx.arc(px, py, 2.4, 0, Math.PI * 2);
    }
  }
  ctx.fill();

  ctx.fillStyle = '#e04826';
  ctx.beginPath();
  for (let i = 0; i < TOTAL; i++) {
    const energy = Math.abs(dz[i]) + Math.hypot(dx[i], dy[i]);
    if (energy >= 16) {
      const px = ox[i] + dx[i];
      const py = oy[i] + dy[i] + dz[i] * HEIGHT_LIFT;
      ctx.moveTo(px + 3.4, py);
      ctx.arc(px, py, 3.4, 0, Math.PI * 2);
    }
  }
  ctx.fill();
}

canvas.addEventListener('pointerdown', (e) => {
  const rect = canvas.getBoundingClientRect();
  const gc = (e.clientX - rect.left - width * 0.04) / cellW;
  const gr = (e.clientY - rect.top - height * 0.06) / cellH;
  pokeGrid(gc, gr, POKE_STRENGTH * 1.15);
});

new ResizeObserver(layout).observe(hero);
layout();

// Warm up with an initial ripple already propagating cleanly on frame 0.
triggerNextPoke();
for (let s = 0; s < 16; s++) stepPhysics(FIXED_DT);
draw();

let last = performance.now();
function frame(now) {
  const elapsed = Math.min(0.25, Math.max(0, (now - last) / 1000));
  last = now;
  let rem = elapsed;
  let steps = 0;
  while (rem > 0.0001 && steps < 16) {
    const h = Math.min(FIXED_DT, rem);
    stepPhysics(h);
    rem -= h;
    steps++;
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
