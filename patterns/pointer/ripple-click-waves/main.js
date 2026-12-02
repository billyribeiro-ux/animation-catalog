/**
 * Ripple click waves.
 *
 * Spawns expanding concentric ripple ring bursts on pointer movement and clicks across a
 * dark 2D canvas, easing radius outward while smoothly decaying stroke width and alpha.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPAWN_DISTANCE = 54; // px pointer travel required to emit the next move burst
const MOVE_MAX_RADIUS = 230; // px peak radius for pointer-move ripple waves
const CLICK_MAX_RADIUS = 340; // px peak radius for pointer-down resonant bursts
const RING_LIFE = 2.4; // seconds before an expanding ring fully decays
const PULSE_INTERVAL = 0.62; // seconds between gentle standing pulses while hovered
const MAX_RINGS = 120; // cap on concurrent rings for smooth software rendering
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const meter = document.querySelector('[data-meter]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
const rings = [];
const pointer = { x: 0, y: 0, lastSpawnX: -999, lastSpawnY: -999, active: false, nextPulse: 0 };

function emitBurst(x, y, count, maxRadius, strength) {
  const now = performance.now() / 1000;
  for (let i = 0; i < count; i++) {
    if (rings.length >= MAX_RINGS) rings.shift();
    rings.push({
      x,
      y,
      born: now + i * 0.13,
      life: RING_LIFE * (0.9 + i * 0.12),
      maxRadius: maxRadius * (1 - i * 0.12),
      baseWidth: (2.2 - i * 0.42) * strength,
      strength,
      index: i,
    });
  }
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

resize();
window.addEventListener('resize', resize);

// Seed one quiet ambient reference ring at upper-right so the resting canvas reads immediately.
emitBurst(width * 0.78, height * 0.28, 2, 160, 0.7);

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  const nx = event.clientX - rect.left;
  const ny = event.clientY - rect.top;
  pointer.x = nx;
  pointer.y = ny;

  const dist = Math.hypot(nx - pointer.lastSpawnX, ny - pointer.lastSpawnY);
  if (!pointer.active || dist >= SPAWN_DISTANCE) {
    emitBurst(nx, ny, 3, MOVE_MAX_RADIUS, 1);
    pointer.lastSpawnX = nx;
    pointer.lastSpawnY = ny;
    pointer.nextPulse = performance.now() / 1000 + PULSE_INTERVAL;
  }
  pointer.active = true;
});

stage.addEventListener('pointerdown', (event) => {
  const rect = stage.getBoundingClientRect();
  const nx = event.clientX - rect.left;
  const ny = event.clientY - rect.top;
  emitBurst(nx, ny, 4, CLICK_MAX_RADIUS, 1.35);
});

stage.addEventListener('pointerleave', () => {
  pointer.active = false;
});

function drawGrid() {
  ctx.strokeStyle = 'rgba(114, 232, 255, 0.045)';
  ctx.lineWidth = 1;
  const step = 80;
  ctx.beginPath();
  for (let x = step; x < width; x += step) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = step; y < height; y += step) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();
}

function frame(nowMs) {
  const now = nowMs / 1000;

  if (pointer.active && now >= pointer.nextPulse) {
    emitBurst(pointer.x, pointer.y, 3, MOVE_MAX_RADIUS, 1);
    pointer.nextPulse = now + PULSE_INTERVAL;
  }

  ctx.clearRect(0, 0, width, height);
  drawGrid();

  // Draw live pointer emitter node.
  if (pointer.active) {
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#aef4ff';
    ctx.fill();
  }

  let activeCount = 0;
  for (let i = rings.length - 1; i >= 0; i--) {
    const ring = rings[i];
    const age = now - ring.born;
    if (age < 0) continue;
    if (age >= ring.life) {
      rings.splice(i, 1);
      continue;
    }

    activeCount++;
    const t = age / ring.life;
    const easeOut = 1 - Math.pow(1 - t, 2.6);
    const radius = 8 + easeOut * ring.maxRadius;
    const alpha = Math.pow(1 - t, 1.55) * Math.min(1, 0.88 * ring.strength);

    // Subtle luminous halo pass behind primary crisp ring.
    if (ring.index === 0) {
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(94, 230, 255, ${(alpha * 0.24).toFixed(3)})`;
      ctx.lineWidth = ring.baseWidth * 4.5 * (1 - t * 0.5);
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(ring.x, ring.y, radius, 0, Math.PI * 2);
    const strokeCol = ring.index === 0 ? '210, 250, 255' : '94, 230, 255';
    ctx.strokeStyle = `rgba(${strokeCol}, ${alpha.toFixed(3)})`;
    ctx.lineWidth = Math.max(0.7, ring.baseWidth * (1 - t * 0.45));
    ctx.stroke();
  }

  meter.textContent = `ACTIVE RINGS ${String(activeCount).padStart(3, '0')}`;
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
