/**
 * Sonar ping coordinates: pointer movement emits quiet concentric fading sonar rings along its
 * wake alongside full-span hairline crosshairs, highlighted marginal ruler ticks and a crisp
 * floating coordinate readout.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRID_STEP = 64; // px between hydrographic chart grid lines
const PING_SPACING = 58; // px of pointer travel between spawned sonar pings
const AMBIENT_INTERVAL = 1.35; // seconds between quiet heartbeat pings while stationary
const RING_DURATION = 2.6; // seconds for a sonar ring to expand and fade out
const RING_MAX_RADIUS = 148; // final px radius of an expanding sonar ring
const FOLLOW_SPEED = 15; // exponential smoothing rate for the crosshair reticle
const IDLE_ANCHOR = [0.72, 0.36]; // normalized resting beacon position before hover
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const hud = document.querySelector('[data-hud]');
const xyEl = document.querySelector('[data-xy]');
const brgEl = document.querySelector('[data-brg]');
const statusEl = document.querySelector('[data-status]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;

const rings = [];
let pingCount = 1;

const pointer = {
  x: 0,
  y: 0,
  tx: 0,
  ty: 0,
  lastPingX: 0,
  lastPingY: 0,
  lastAngle: 0,
  active: false,
  initialized: false,
};

let lastAmbientPing = 0;

function spawnRing(x, y, nowSec, strong = true) {
  rings.push({ x, y, born: nowSec, strong });
  if (rings.length > 28) rings.shift();
  pingCount++;
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  if (!pointer.initialized) {
    pointer.x = pointer.tx = pointer.lastPingX = width * IDLE_ANCHOR[0];
    pointer.y = pointer.ty = pointer.lastPingY = height * IDLE_ANCHOR[1];
    pointer.initialized = true;
    const nowSec = performance.now() / 1000;
    rings.push({ x: pointer.x, y: pointer.y, born: nowSec - 0.55, strong: true });
    rings.push({ x: pointer.x, y: pointer.y, born: nowSec - 1.35, strong: false });
    lastAmbientPing = nowSec;
  }
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  const nowSec = performance.now() / 1000;

  if (!pointer.active) {
    pointer.active = true;
    pointer.lastPingX = x;
    pointer.lastPingY = y;
    spawnRing(x, y, nowSec, true);
    lastAmbientPing = nowSec;
  } else {
    const dx = x - pointer.lastPingX;
    const dy = y - pointer.lastPingY;
    const dist = Math.hypot(dx, dy);
    if (dist >= PING_SPACING) {
      pointer.lastAngle = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
      const steps = Math.min(4, Math.floor(dist / PING_SPACING));
      for (let s = 1; s <= steps; s++) {
        const frac = s / steps;
        spawnRing(
          pointer.lastPingX + dx * frac,
          pointer.lastPingY + dy * frac,
          nowSec - (steps - s) * 0.08,
          s === steps
        );
      }
      pointer.lastPingX = x;
      pointer.lastPingY = y;
      lastAmbientPing = nowSec;
    }
  }

  pointer.tx = x;
  pointer.ty = y;
});

stage.addEventListener('pointerleave', () => {
  pointer.active = false;
  pointer.tx = width * IDLE_ANCHOR[0];
  pointer.ty = height * IDLE_ANCHOR[1];
});

new ResizeObserver(resize).observe(stage);
resize();

function drawChartGrid() {
  // Subtle hydrographic grid
  ctx.strokeStyle = 'rgba(94, 242, 200, 0.065)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = GRID_STEP; x < width; x += GRID_STEP) {
    ctx.moveTo(x + 0.5, 28);
    ctx.lineTo(x + 0.5, height - 20);
  }
  for (let y = GRID_STEP; y < height; y += GRID_STEP) {
    ctx.moveTo(34, y + 0.5);
    ctx.lineTo(width - 20, y + 0.5);
  }
  ctx.stroke();

  // Top & left marginal ruler ticks
  ctx.font = '500 9px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = 'rgba(130, 186, 178, 0.45)';
  ctx.strokeStyle = 'rgba(94, 242, 200, 0.24)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let x = GRID_STEP; x < width - 20; x += GRID_STEP) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, x % (GRID_STEP * 2) === 0 ? 12 : 7);
    ctx.stroke();
    if (x % (GRID_STEP * 2) === 0) {
      ctx.fillText(String(x).padStart(4, '0'), x, 14);
    }
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (let y = GRID_STEP; y < height - 20; y += GRID_STEP) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(y % (GRID_STEP * 2) === 0 ? 12 : 7, y + 0.5);
    ctx.stroke();
    if (y % (GRID_STEP * 2) === 0) {
      ctx.fillText(String(y).padStart(3, '0'), 16, y);
    }
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const nowSec = now / 1000;

  const k = 1 - Math.exp(-FOLLOW_SPEED * dt);
  pointer.x += (pointer.tx - pointer.x) * k;
  pointer.y += (pointer.ty - pointer.y) * k;

  if (nowSec - lastAmbientPing >= AMBIENT_INTERVAL) {
    spawnRing(pointer.x, pointer.y, nowSec, true);
    lastAmbientPing = nowSec;
  }

  // Prune expired rings
  while (rings.length && nowSec - rings[0].born > RING_DURATION) {
    rings.shift();
  }

  ctx.clearRect(0, 0, width, height);
  drawChartGrid();

  // Quiet fading concentric sonar rings
  for (let i = 0; i < rings.length; i++) {
    const ring = rings[i];
    const age = (nowSec - ring.born) / RING_DURATION;
    if (age < 0 || age >= 1) continue;

    const easeOut = 1 - (1 - age) * (1 - age);
    const radius = 8 + easeOut * RING_MAX_RADIUS;
    const alpha = Math.pow(1 - age, 1.55) * (ring.strong ? 0.68 : 0.42);

    ctx.strokeStyle = `rgba(94, 242, 200, ${alpha.toFixed(3)})`;
    ctx.lineWidth = ring.strong ? 1.5 : 1;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Inner secondary echo ripple
    if (age < 0.72) {
      const innerR = Math.max(4, radius * 0.54);
      ctx.strokeStyle = `rgba(157, 232, 212, ${(alpha * 0.45).toFixed(3)})`;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, innerR, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Fading origin dot
    if (age < 0.6) {
      ctx.fillStyle = `rgba(94, 242, 200, ${((1 - age / 0.6) * 0.6).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Full-span hairline crosshair + highlighted ruler markers
  const cx = Math.round(pointer.x) + 0.5;
  const cy = Math.round(pointer.y) + 0.5;
  ctx.strokeStyle = 'rgba(94, 242, 200, 0.2)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx, 0);
  ctx.lineTo(cx, height);
  ctx.moveTo(0, cy);
  ctx.lineTo(width, cy);
  ctx.stroke();

  // Highlight active ticks on top and left edges
  ctx.fillStyle = '#5ef2c8';
  ctx.fillRect(cx - 2, 0, 4, 14);
  ctx.fillRect(0, cy - 2, 14, 4);

  // Precision crosshair bracket reticle around pointer
  const gap = 8;
  const arm = 18;
  ctx.strokeStyle = 'rgba(94, 242, 200, 0.9)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx - arm, cy);
  ctx.lineTo(cx - gap, cy);
  ctx.moveTo(cx + gap, cy);
  ctx.lineTo(cx + arm, cy);
  ctx.moveTo(cx, cy - arm);
  ctx.lineTo(cx, cy - gap);
  ctx.moveTo(cx, cy + gap);
  ctx.lineTo(cx, cy + arm);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(221, 235, 232, 0.65)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, 24, 0, Math.PI * 2);
  ctx.stroke();

  // Position crisp minimal coordinate readout cleanly beside crosshair without clipping edges.
  const flipLeft = pointer.x > width - 210;
  const flipDown = pointer.y < 84;
  const hudX = pointer.x + (flipLeft ? -168 : 22);
  const hudY = pointer.y + (flipDown ? 22 : -56);
  hud.style.transform = `translate3d(${hudX.toFixed(1)}px, ${hudY.toFixed(1)}px, 0)`;

  xyEl.textContent = `X ${String(Math.round(pointer.x)).padStart(4, '0')} · Y ${String(Math.round(pointer.y)).padStart(4, '0')}`;
  brgEl.textContent = `BRG ${String(Math.round(pointer.lastAngle)).padStart(3, '0')}° · PING #${String(pingCount % 100).padStart(2, '0')}`;
  statusEl.textContent = pointer.active ? 'TRACKING SIGNAL' : 'STANDBY BEACON';

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
