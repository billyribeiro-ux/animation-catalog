/**
 * Chalk Dust Brush.
 *
 * Moving the pointer interpolates along the brush path and scatters fine mineral chalk
 * micro-particles from a fixed typed-array pool. Each grain drifts gently downward under
 * gravity with air drag and lateral flutter before fading softly into the dark slate canvas.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_PARTICLES = 2600; // fixed particle pool capacity
const GRAINS_PER_STEP = 11; // chalk specks emitted per interpolated brush step
const BRUSH_SPREAD = 22; // px perpendicular chalk scatter width
const GRAVITY = 28; // px/sec^2 gentle downward dust drift
const AIR_DRAG = 1.6; // velocity damping per second
const MIN_LIFE = 2.8; // seconds shortest grain lifetime
const MAX_LIFE = 5.2; // seconds longest grain lifetime
const CHALK_TONES = ['#f5f1e8', '#e8dfd0', '#dfd0be', '#d8c5b4', '#cfd4da'];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const grainsEl = document.querySelector('[data-grains]');
const driftEl = document.querySelector('[data-drift]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let seed = 8821;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Flat typed arrays for zero-allocation particle updates
const px = new Float32Array(MAX_PARTICLES);
const py = new Float32Array(MAX_PARTICLES);
const vx = new Float32Array(MAX_PARTICLES);
const vy = new Float32Array(MAX_PARTICLES);
const size = new Float32Array(MAX_PARTICLES);
const life = new Float32Array(MAX_PARTICLES);
const maxLife = new Float32Array(MAX_PARTICLES);
const phase = new Float32Array(MAX_PARTICLES);
const tone = new Uint8Array(MAX_PARTICLES);
let cursorSlot = 0;

function emitGrain(x, y, dirX, dirY, speedBoost) {
  const i = cursorSlot;
  cursorSlot = (cursorSlot + 1) % MAX_PARTICLES;

  const angle = rand() * Math.PI * 2;
  const spread = Math.pow(rand(), 0.7) * BRUSH_SPREAD;
  px[i] = x + Math.cos(angle) * spread;
  py[i] = y + Math.sin(angle) * spread;

  const puff = 8 + rand() * 34 + speedBoost * 0.08;
  vx[i] = Math.cos(angle) * puff + dirX * (6 + rand() * 16);
  vy[i] = Math.sin(angle) * puff * 0.65 + dirY * 8 + 8 + rand() * 18;
  size[i] = 0.9 + Math.pow(rand(), 1.8) * 3.1;
  maxLife[i] = MIN_LIFE + rand() * (MAX_LIFE - MIN_LIFE);
  life[i] = maxLife[i];
  phase[i] = rand() * Math.PI * 2;
  tone[i] = Math.floor(rand() * CHALK_TONES.length);
}

function scatterSegment(x0, y0, x1, y1) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dist = Math.hypot(dx, dy);
  const steps = Math.max(1, Math.min(28, Math.ceil(dist / 5)));
  const nx = dist > 0.01 ? dx / dist : 0;
  const ny = dist > 0.01 ? dy / dist : 0;

  for (let s = 0; s < steps; s++) {
    const u = s / steps;
    const sx = x0 + dx * u;
    const sy = y0 + dy * u;
    for (let g = 0; g < GRAINS_PER_STEP; g++) {
      emitGrain(sx, sy, nx, ny, Math.min(400, dist * 12));
    }
  }
}

function seedInitialStroke() {
  const pts = 34;
  let prevX = width * 0.56;
  let prevY = height * 0.27;
  for (let i = 1; i <= pts; i++) {
    const u = i / pts;
    const x = width * (0.56 + u * 0.28);
    const y = height * (0.27 + Math.sin(u * Math.PI * 1.15) * 0.14 + u * 0.06);
    scatterSegment(prevX, prevY, x, y);
    prevX = x;
    prevY = y;
  }
  // Step physics slightly so initial chalk dust is already drifting gently downward
  for (let step = 0; step < 26; step++) {
    stepParticles(0.02, step * 0.02);
  }
}

function stepParticles(dt, t) {
  const drag = Math.exp(-AIR_DRAG * dt);
  let alive = 0;
  for (let i = 0; i < MAX_PARTICLES; i++) {
    if (life[i] <= 0) continue;
    life[i] -= dt;
    if (life[i] <= 0) continue;
    alive++;

    vx[i] = vx[i] * drag + Math.sin(t * 1.4 + phase[i]) * 7 * dt;
    vy[i] = vy[i] * drag + GRAVITY * dt;
    px[i] += vx[i] * dt;
    py[i] += vy[i] * dt;
  }
  return alive;
}

let seeded = false;
const pointer = { x: 0, y: 0, prevX: 0, prevY: 0, active: false, hasPrev: false };

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!seeded && width > 10) {
    seeded = true;
    seedInitialStroke();
  }
}

resize();
new ResizeObserver(resize).observe(stage);

function onPointer(event) {
  const rect = stage.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  pointer.active = true;
  if (!pointer.hasPrev) {
    pointer.prevX = x;
    pointer.prevY = y;
    pointer.hasPrev = true;
    scatterSegment(x - 10, y - 6, x, y);
  } else {
    scatterSegment(pointer.prevX, pointer.prevY, x, y);
    pointer.prevX = x;
    pointer.prevY = y;
  }
  pointer.x = x;
  pointer.y = y;
}

stage.addEventListener('pointerenter', onPointer);
stage.addEventListener('pointermove', onPointer);
stage.addEventListener('pointerleave', () => {
  pointer.active = false;
  pointer.hasPrev = false;
});

let lastTime = performance.now();
let ambientEmitTimer = 0;

function frame(now) {
  const dt = Math.min(0.08, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const t = now * 0.001;

  // When pointer rests inside the stage, shed a gentle trickle of loose chalk dust
  if (pointer.active) {
    ambientEmitTimer += dt;
    if (ambientEmitTimer > 0.045) {
      ambientEmitTimer = 0;
      for (let g = 0; g < 4; g++) {
        emitGrain(pointer.x, pointer.y, 0, 0.4, 12);
      }
    }
  }

  const alive = stepParticles(dt, t);

  ctx.clearRect(0, 0, width, height);

  // Batch draw by chalk pigment tone to minimize canvas fillStyle state switches
  for (let c = 0; c < CHALK_TONES.length; c++) {
    ctx.fillStyle = CHALK_TONES[c];
    for (let i = 0; i < MAX_PARTICLES; i++) {
      if (life[i] <= 0 || tone[i] !== c) continue;
      const u = life[i] / maxLife[i];
      const alpha = Math.pow(u, 0.85) * 0.82;
      const r = size[i] * (0.65 + u * 0.45);
      ctx.globalAlpha = alpha;
      // Draw tiny crisp irregular chalk grains as micro squares/rects for dry powdery texture
      ctx.fillRect(px[i] - r * 0.5, py[i] - r * 0.5, r * 1.15, r * 0.92);
    }
  }

  // Soft chalk tip halo under active pointer
  if (pointer.active) {
    ctx.globalAlpha = 0.24;
    ctx.strokeStyle = '#f3ece0';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, BRUSH_SPREAD * 0.72, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  grainsEl.textContent = String(alive).padStart(4, '0');
  driftEl.textContent = pointer.active ? 'Scattering' : 'Settling';

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
