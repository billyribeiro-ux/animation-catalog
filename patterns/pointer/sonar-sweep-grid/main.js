/**
 * Sonar sweep grid: a 2D canvas field of precision crosshairs pulses softly in brightness
 * and scale as expanding circular wavefronts radiate outward from the pointer.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRID_SPACING = 40; // pixels between adjacent crosshairs
const BASE_ARM = 4.2; // resting half-length of each crosshair arm in px
const PULSE_ARM = 4.4; // extra arm length at the peak of a passing sonar wave
const WAVE_SPEED = 240; // outward wavefront velocity in px/s
const WAVE_WIDTH = 64; // Gaussian thickness of the glowing pulse ring in px
const MAX_RADIUS = 620; // radius at which an expanding wave fades out completely
const PING_INTERVAL = 1.25; // seconds between continuous pings while hovering
const MOVE_TRIGGER = 68; // pointer travel distance in px that immediately triggers a fresh wave
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const statusEl = document.querySelector('[data-status]');
const originEl = document.querySelector('[data-origin]');
const radiusEl = document.querySelector('[data-radius]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let points = [];

function buildGrid() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const cols = Math.floor(width / GRID_SPACING);
  const rows = Math.floor(height / GRID_SPACING);
  const offsetX = (width - (cols - 1) * GRID_SPACING) * 0.5;
  const offsetY = (height - (rows - 1) * GRID_SPACING) * 0.5;

  points = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      points.push({ x: offsetX + c * GRID_SPACING, y: offsetY + r * GRID_SPACING });
    }
  }
}

new ResizeObserver(buildGrid).observe(stage);
buildGrid();

const waves = [];
const pointer = {
  active: false,
  x: 0,
  y: 0,
  lastPingX: -999,
  lastPingY: -999,
  pingTimer: 0,
};

function spawnWave(x, y, initialRadius = 26) {
  waves.push({ x, y, r: initialRadius, alpha: 1 });
  if (waves.length > 6) waves.shift();
  pointer.lastPingX = x;
  pointer.lastPingY = y;
  pointer.pingTimer = 0;
}

function onPointerMove(event) {
  const rect = stage.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  const firstEntry = !pointer.active;
  pointer.active = true;
  pointer.x = x;
  pointer.y = y;

  const moved = Math.hypot(x - pointer.lastPingX, y - pointer.lastPingY);
  if (firstEntry) {
    spawnWave(x, y, 72);
    statusEl.textContent = 'PING ACTIVE';
  } else if (moved >= MOVE_TRIGGER) {
    spawnWave(x, y, 36);
  }
}

stage.addEventListener('pointermove', onPointerMove, { passive: true });
stage.addEventListener('pointerleave', () => {
  pointer.active = false;
  statusEl.textContent = 'STANDBY';
});

let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.2, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  if (pointer.active) {
    pointer.pingTimer += dt;
    if (pointer.pingTimer >= PING_INTERVAL) {
      spawnWave(pointer.x, pointer.y, 18);
    }
  }

  for (let i = waves.length - 1; i >= 0; i--) {
    const w = waves[i];
    w.r += WAVE_SPEED * dt;
    w.alpha = Math.max(0, 1 - w.r / MAX_RADIUS);
    if (w.r >= MAX_RADIUS) waves.splice(i, 1);
  }

  ctx.clearRect(0, 0, width, height);

  // Subtle translucent ring halos tracking each sonar wavefront
  for (let i = 0; i < waves.length; i++) {
    const w = waves[i];
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(75, 232, 200, ${(w.alpha * 0.24).toFixed(3)})`;
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }

  // Draw the crosshair grid modulated by passing circular wavefronts
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    let energy = 0;
    for (let j = 0; j < waves.length; j++) {
      const w = waves[j];
      const dist = Math.hypot(p.x - w.x, p.y - w.y);
      const band = Math.exp(-(((dist - w.r) / WAVE_WIDTH) ** 2));
      energy += band * w.alpha;
    }
    if (pointer.active) {
      const near = Math.hypot(p.x - pointer.x, p.y - pointer.y);
      energy += Math.exp(-((near / 76) ** 2)) * 0.55;
    }
    const e = Math.min(1, energy);
    const arm = BASE_ARM + e * PULSE_ARM;

    const r = Math.round(122 + (195 - 122) * e);
    const g = Math.round(156 + (255 - 156) * e);
    const b = Math.round(172 + (242 - 172) * e);
    const alpha = 0.2 + e * 0.8;

    ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 1 + e * 0.9;
    ctx.beginPath();
    ctx.moveTo(p.x - arm, p.y);
    ctx.lineTo(p.x + arm, p.y);
    ctx.moveTo(p.x, p.y - arm);
    ctx.lineTo(p.x, p.y + arm);
    ctx.stroke();
  }

  // Crisp pointer origin beacon when active
  if (pointer.active) {
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 6, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(130, 252, 228, 0.85)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    originEl.textContent = `${String(Math.round(pointer.x)).padStart(3, '0')} , ${String(Math.round(pointer.y)).padStart(3, '0')}`;
  } else {
    originEl.textContent = '--- , ---';
  }

  const lead = waves[waves.length - 1];
  radiusEl.textContent = `${String(lead ? Math.round(lead.r) : 0).padStart(3, '0')} PX`;

  requestAnimationFrame(frame);
}

frame(lastTime);
