/**
 * Velocity ripple.
 *
 * Measures instantaneous pointer velocity in px/s on `pointermove` and spawns expanding surface
 * ripples whose radius, line weight, luminance, and secondary harmonic wake scale with speed.
 * Expansion and damping are pure functions of wall-clock age so wave rings spread predictably
 * across both 60fps and low-fps software rendering.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MIN_SPAWN_DIST = 18; // minimum pointer travel in px before emitting the next ripple
const MAX_RIPPLES = 42; // upper cap on simultaneous active ripples
const BASE_RADIUS = 56; // resting radius in px for a slow movement
const VELOCITY_SCALE = 0.16; // extra radius px per px/s of pointer velocity
const MAX_RADIUS = 290; // maximum ripple radius in px
const LIFE_SEC = 1.45; // seconds a ripple takes to expand and fade
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const velOut = document.querySelector('[data-vel]');
const radiusOut = document.querySelector('[data-radius]');
const wavesOut = document.querySelector('[data-waves]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;

const ripples = [];
let lastX = null;
let lastY = null;
let lastTime = 0;
let lastSpawnX = 0;
let lastSpawnY = 0;
let displayVel = 0;
let peakRadius = BASE_RADIUS;

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function spawnRipple(x, y, speed, angle) {
  const now = performance.now();
  const energy = Math.min(1, speed / 1500);
  const maxR = Math.min(MAX_RADIUS, BASE_RADIUS + speed * VELOCITY_SCALE);
  peakRadius = Math.round(Math.max(maxR, peakRadius * 0.92));

  ripples.push({
    x,
    y,
    born: now,
    life: LIFE_SEC * (0.85 + energy * 0.45),
    maxR,
    energy,
    angle,
    harmonics: energy > 0.25 ? 3 : 2,
  });
  if (ripples.length > MAX_RIPPLES) {
    ripples.splice(0, ripples.length - MAX_RIPPLES);
  }
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  const now = performance.now();

  if (lastX === null) {
    lastX = x;
    lastY = y;
    lastSpawnX = x;
    lastSpawnY = y;
    lastTime = now;
    spawnRipple(x, y, 420, 0);
    return;
  }

  const dx = x - lastX;
  const dy = y - lastY;
  const dt = Math.max(0.008, (now - lastTime) / 1000);
  const speed = Math.min(2800, Math.hypot(dx, dy) / dt);
  const angle = Math.atan2(dy, dx);
  displayVel = Math.max(speed, displayVel * 0.72);

  const distSinceSpawn = Math.hypot(x - lastSpawnX, y - lastSpawnY);
  if (distSinceSpawn >= MIN_SPAWN_DIST) {
    spawnRipple(x, y, speed, angle);
    lastSpawnX = x;
    lastSpawnY = y;
  }

  lastX = x;
  lastY = y;
  lastTime = now;
});

stage.addEventListener('pointerdown', (event) => {
  const rect = stage.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  displayVel = 1650;
  spawnRipple(x, y, 1650, 0);
});

function drawSurfaceGrid() {
  const spacing = 72;
  ctx.strokeStyle = 'rgba(125, 228, 255, 0.045)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = spacing; x < width; x += spacing) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = spacing; y < height; y += spacing) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();
}

function frame(now) {
  ctx.clearRect(0, 0, width, height);
  drawSurfaceGrid();

  // Gentle ambient standing ring at rest when no pointer wakes are active.
  const idlePulse = ((now / 1000) % 3.2) / 3.2;
  const restX = width * 0.68;
  const restY = height * 0.5;
  const restR = 18 + idlePulse * 78;
  ctx.beginPath();
  ctx.arc(restX, restY, restR, 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(125, 228, 255, ${(0.22 * (1 - idlePulse)).toFixed(3)})`;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Draw and prune velocity-scaled pointer ripples.
  for (let i = ripples.length - 1; i >= 0; i--) {
    const r = ripples[i];
    const t = (now - r.born) / 1000 / r.life;
    if (t >= 1) {
      ripples.splice(i, 1);
      continue;
    }

    const easeOut = 1 - Math.pow(1 - t, 2.4);
    const fade = Math.pow(1 - t, 1.45);
    const stretch = 1 + r.energy * 0.24 * (1 - t);

    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.rotate(r.angle);

    for (let h = 0; h < r.harmonics; h++) {
      const lag = h * 0.14;
      const ht = Math.max(0, t - lag);
      if (ht <= 0) continue;
      const hEase = 1 - Math.pow(1 - Math.min(1, ht / (1 - lag)), 2.2);
      const radius = Math.max(4, r.maxR * hEase * (1 - h * 0.18));
      const alpha = fade * (0.78 - h * 0.24) * (0.45 + r.energy * 0.55);

      ctx.beginPath();
      ctx.ellipse(0, 0, radius * stretch, radius, 0, 0, Math.PI * 2);
      ctx.strokeStyle =
        h === 0
          ? `rgba(138, 232, 255, ${alpha.toFixed(3)})`
          : `rgba(104, 166, 255, ${(alpha * 0.72).toFixed(3)})`;
      ctx.lineWidth = Math.max(0.8, (2.6 - h * 0.7) * (1 - t * 0.5) * (0.6 + r.energy * 0.7));
      ctx.stroke();
    }

    // Bright center impact dot on young high-velocity drops.
    if (t < 0.35) {
      const coreAlpha = (1 - t / 0.35) * (0.45 + r.energy * 0.55);
      ctx.beginPath();
      ctx.arc(0, 0, 3 + r.energy * 4.5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(218, 248, 255, ${coreAlpha.toFixed(3)})`;
      ctx.fill();
    }

    ctx.restore();
  }

  displayVel *= 0.94;
  velOut.textContent = `${Math.round(displayVel)} px/s`;
  radiusOut.textContent = `${ripples.length ? peakRadius : 0} px`;
  wavesOut.textContent = String(ripples.length + 1);

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
