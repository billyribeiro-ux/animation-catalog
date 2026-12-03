/**
 * Ripple Ring Cursor Pulse: pointer movement spawns crisp thin-stroke concentric rings
 * spaced by travel distance, expanding with geometric out-cubic pacing and clean fade-out,
 * plus a rhythmic standing pulse while the pointer rests on the stage.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPAWN_DISTANCE = 38; // px pointer travel between emitted ring bursts
const RING_DURATION = 2.3; // seconds each ring expands before fading out
const MAX_RADIUS = 195; // maximum outer ring radius in pixels
const CONCENTRIC_COUNT = 3; // nested thin rings spawned per burst
const IDLE_PULSE_SEC = 0.72; // seconds between standing pulses while hovering still
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const countEl = document.querySelector('[data-count]');
const originEl = document.querySelector('[data-origin]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;

const rings = [];
const pointer = {
  x: 0,
  y: 0,
  inside: false,
  lastSpawnX: 0,
  lastSpawnY: 0,
  lastPulseTime: 0,
};

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function spawnBurst(x, y, nowSec, emphasis = 1) {
  for (let i = 0; i < CONCENTRIC_COUNT; i++) {
    rings.push({
      x,
      y,
      born: nowSec + i * 0.11,
      duration: RING_DURATION * (1 - i * 0.12),
      maxRadius: MAX_RADIUS * emphasis * (1 - i * 0.22),
      accent: i === 0,
      dashed: i === 2,
    });
  }
  if (rings.length > 90) {
    rings.splice(0, rings.length - 90);
  }
}

function onPointerMove(event) {
  const rect = stage.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  const nowSec = performance.now() / 1000;

  if (!pointer.inside) {
    pointer.inside = true;
    pointer.x = x;
    pointer.y = y;
    pointer.lastSpawnX = x;
    pointer.lastSpawnY = y;
    pointer.lastPulseTime = nowSec;
    spawnBurst(x, y, nowSec, 1.1);
  } else {
    const dist = Math.hypot(x - pointer.lastSpawnX, y - pointer.lastSpawnY);
    if (dist >= SPAWN_DISTANCE) {
      spawnBurst(x, y, nowSec, 0.96);
      pointer.lastSpawnX = x;
      pointer.lastSpawnY = y;
      pointer.lastPulseTime = nowSec;
    }
    pointer.x = x;
    pointer.y = y;
  }

  originEl.textContent = `${String(Math.round(x)).padStart(3, '0')} / ${String(Math.round(y)).padStart(3, '0')}`;
}

function onPointerLeave() {
  pointer.inside = false;
  originEl.textContent = '--- / ---';
}

stage.addEventListener('pointerenter', onPointerMove);
stage.addEventListener('pointermove', onPointerMove);
stage.addEventListener('pointerleave', onPointerLeave);
new ResizeObserver(resize).observe(stage);
resize();

function drawStaticBackdrop() {
  // Subtle geometric reference circles and crosshairs so frame 0 reads as a crafted acoustic plate
  const cx = width * 0.62;
  const cy = height * 0.46;
  ctx.save();
  ctx.strokeStyle = 'rgba(148, 175, 210, 0.08)';
  ctx.lineWidth = 1;
  [90, 180, 270, 360].forEach((r) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.beginPath();
  ctx.moveTo(cx - 390, cy);
  ctx.lineTo(cx + 390, cy);
  ctx.moveTo(cx, cy - 300);
  ctx.lineTo(cx, cy + 300);
  ctx.stroke();

  // Registration ticks
  ctx.fillStyle = 'rgba(148, 175, 210, 0.25)';
  for (let x = 96; x < width; x += 128) {
    for (let y = 96; y < height; y += 128) {
      ctx.fillRect(x - 1, y - 1, 2, 2);
    }
  }
  ctx.restore();
}

function render(nowMs) {
  const nowSec = nowMs / 1000;
  ctx.clearRect(0, 0, width, height);
  drawStaticBackdrop();

  if (pointer.inside && nowSec - pointer.lastPulseTime >= IDLE_PULSE_SEC) {
    spawnBurst(pointer.x, pointer.y, nowSec, 1.05);
    pointer.lastPulseTime = nowSec;
  }

  let activeCount = 0;
  for (let i = rings.length - 1; i >= 0; i--) {
    const ring = rings[i];
    const age = nowSec - ring.born;
    if (age < 0) continue;
    const progress = age / ring.duration;
    if (progress >= 1) {
      rings.splice(i, 1);
      continue;
    }

    activeCount++;
    const eased = 1 - Math.pow(1 - progress, 3);
    const radius = 8 + eased * ring.maxRadius;
    const alpha = Math.pow(1 - progress, 1.45) * (ring.accent ? 0.85 : 0.52);

    ctx.save();
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, radius, 0, Math.PI * 2);
    ctx.strokeStyle = ring.accent
      ? `rgba(140, 218, 255, ${alpha.toFixed(3)})`
      : `rgba(232, 239, 248, ${alpha.toFixed(3)})`;
    ctx.lineWidth = ring.accent ? 1.35 : 0.9;
    if (ring.dashed) ctx.setLineDash([4, 6]);
    ctx.stroke();

    // Small cardinal ticks on the primary ring
    if (ring.accent && radius > 28) {
      const tick = 5;
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(ring.x + radius - tick, ring.y);
      ctx.lineTo(ring.x + radius + tick, ring.y);
      ctx.moveTo(ring.x - radius - tick, ring.y);
      ctx.lineTo(ring.x - radius + tick, ring.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Crisp geometric cursor reticle while hovered (real OS cursor remains visible)
  if (pointer.inside) {
    ctx.save();
    ctx.strokeStyle = 'rgba(140, 218, 255, 0.9)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#e8f7ff';
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  countEl.textContent = String(activeCount).padStart(2, '0');
  requestAnimationFrame(render);
}
requestAnimationFrame(render);
