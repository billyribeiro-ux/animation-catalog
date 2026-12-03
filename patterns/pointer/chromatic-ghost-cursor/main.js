/**
 * Chromatic Ghost Cursor.
 * Three RGB cursor rings trail the pointer using staggered spring stiffnesses and additive
 * canvas blending ('lighter'), separating into distinct crimson, emerald, and cobalt rings
 * during sweeps and converging back to pure white at rest. Native cursor stays visible.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RING_RADIUS = 46; // outer radius of each chromatic cursor ring (px)
const RING_WIDTH = 4.2; // stroke thickness of each RGB ring (px)
const CHANNELS = [
  { name: 'R', color: '#ff244c', stiffness: 120, damping: 16.5, radiusScale: 1.0 },
  { name: 'G', color: '#1cff84', stiffness: 32, damping: 9.2, radiusScale: 1.06 },
  { name: 'B', color: '#2b7cff', stiffness: 11.5, damping: 5.6, radiusScale: 1.12 },
];
const TRAIL_SAMPLES = 16; // faint ribbon trail behind each separated channel
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const deltaEl = document.querySelector('[data-delta]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
const pointer = { x: 0, y: 0, active: false };

const rings = CHANNELS.map((ch) => ({
  ...ch,
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  history: [],
}));

function resetToCenter() {
  const cx = width * 0.72;
  const cy = height * 0.5;
  pointer.x = cx;
  pointer.y = cy;
  for (const r of rings) {
    r.x = cx;
    r.y = cy;
    r.vx = 0;
    r.vy = 0;
    r.history = [];
  }
}

function layout() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!pointer.active) resetToCenter();
}

function onPointer(e) {
  const rect = stage.getBoundingClientRect();
  pointer.x = e.clientX - rect.left;
  pointer.y = e.clientY - rect.top;
  pointer.active = true;
}

stage.addEventListener('pointerenter', onPointer);
stage.addEventListener('pointermove', onPointer);
stage.addEventListener('pointerleave', () => {
  pointer.active = false;
});

function stepPhysics(dt) {
  for (let i = 0; i < rings.length; i++) {
    const r = rings[i];
    const ax = (pointer.x - r.x) * r.stiffness - r.vx * r.damping;
    const ay = (pointer.y - r.y) * r.stiffness - r.vy * r.damping;
    r.vx += ax * dt;
    r.vy += ay * dt;
    r.x += r.vx * dt;
    r.y += r.vy * dt;
  }
}

function render(now) {
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, width, height);

  // Subtle calibration crosshair reticle in the stage background
  const cx = width * 0.5;
  const cy = height * 0.5;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - 180, cy);
  ctx.lineTo(cx + 180, cy);
  ctx.moveTo(cx, cy - 180);
  ctx.lineTo(cx, cy + 180);
  ctx.stroke();

  // Record trail samples
  for (const r of rings) {
    r.history.push({ x: r.x, y: r.y });
    if (r.history.length > TRAIL_SAMPLES) r.history.shift();
  }

  // Additive RGB blending: overlapping R+G+B combines cleanly to crisp white
  ctx.globalCompositeOperation = 'lighter';

  // Connecting chromatic axis line between Red and Blue when separated
  const splitDist = Math.hypot(rings[0].x - rings[2].x, rings[0].y - rings[2].y);
  if (splitDist > 6) {
    ctx.beginPath();
    ctx.moveTo(rings[0].x, rings[0].y);
    ctx.lineTo(rings[1].x, rings[1].y);
    ctx.lineTo(rings[2].x, rings[2].y);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }

  for (let i = 0; i < rings.length; i++) {
    const r = rings[i];
    // Faint optical echo rings along each channel's recent path
    for (let h = 0; h < r.history.length - 1; h += 3) {
      const pt = r.history[h];
      const frac = (h + 1) / r.history.length;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, RING_RADIUS * r.radiusScale * (0.72 + frac * 0.26), 0, Math.PI * 2);
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = frac * 0.16;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Soft chromatic outer halo stroke
    const breathe = 1 + Math.sin(now * 2.2 + i * 0.9) * 0.025;
    const rad = RING_RADIUS * r.radiusScale * breathe;

    ctx.beginPath();
    ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
    ctx.strokeStyle = r.color;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = RING_WIDTH * 3.1;
    ctx.stroke();

    // Primary crisp chromatic ring
    ctx.beginPath();
    ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
    ctx.strokeStyle = r.color;
    ctx.globalAlpha = 0.94;
    ctx.lineWidth = RING_WIDTH;
    ctx.stroke();

    // Small center channel pip
    ctx.beginPath();
    ctx.arc(r.x, r.y, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = r.color;
    ctx.globalAlpha = 0.9;
    ctx.fill();
  }

  // Crisp pointer anchor dot
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  if (pointer.active) {
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }

  deltaEl.textContent = `SPLIT Δ ${String(Math.round(splitDist)).padStart(3, '0')} PX`;
}

new ResizeObserver(layout).observe(stage);
layout();
render(0);

let prevTs = performance.now();
function frame(ts) {
  const rawDt = Math.max(0.001, (ts - prevTs) / 1000);
  prevTs = ts;
  let remaining = Math.min(rawDt, 0.2);
  while (remaining > 0) {
    const dt = Math.min(remaining, 1 / 120);
    stepPhysics(dt);
    remaining -= dt;
  }
  render(ts / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
