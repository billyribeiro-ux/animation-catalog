/**
 * Cursor paint trail: moving the pointer across the stage lays down a multi-bristle wet pigment
 * ribbon with speed-modulated width, shifting warm hues and subtle paint flecks that organically
 * fade out over time on a 2D canvas.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRAIL_LIFE = 2.8; // seconds each painted node remains visible before dissolving
const BASE_WIDTH = 28; // base stroke width in px
const BRISTLES = 5; // layered bristle ribbons per stroke
const STEP_PX = 9; // interpolation spacing in px along pointer sweeps
const HUE_SPEED = 0.085; // hue shift rate per pixel traveled
const FOLLOW_LERP = 0.28; // smoothing factor per frame for the brush cursor ring
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const brushRing = document.querySelector('[data-brush]');
const statusEl = document.querySelector('[data-status]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;

const PALETTE = [
  [255, 86, 48],
  [255, 154, 60],
  [255, 61, 119],
  [255, 209, 102],
];

const trail = [];
const droplets = [];
let totalDist = 0;
let lastPointer = null;

const cursor = {
  targetX: window.innerWidth * 0.72,
  targetY: window.innerHeight * 0.26,
  x: window.innerWidth * 0.72,
  y: window.innerHeight * 0.26,
};

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function sampleColor(phase) {
  const scaled = ((phase % 1) + 1) % 1 * PALETTE.length;
  const i = Math.floor(scaled) % PALETTE.length;
  const j = (i + 1) % PALETTE.length;
  const t = scaled - Math.floor(scaled);
  const a = PALETTE[i];
  const b = PALETTE[j];
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

function addStrokePoint(x, y, nx, ny, speed, nowSec) {
  totalDist += speed;
  const rgb = sampleColor(totalDist * HUE_SPEED * 0.004);
  const widthFactor = Math.max(0.55, Math.min(1.45, 1.3 - speed * 0.006));
  trail.push({
    x,
    y,
    nx,
    ny,
    born: nowSec,
    w: BASE_WIDTH * widthFactor,
    rgb,
  });

  // Occasional small pigment flecks along brisk strokes.
  if (speed > 10 && droplets.length < 180 && (trail.length % 3 === 0)) {
    const side = (trail.length % 2 === 0 ? 1 : -1) * (10 + (trail.length % 5) * 5);
    droplets.push({
      x: x + nx * side,
      y: y + ny * side,
      r: 2 + (trail.length % 4) * 1.1,
      born: nowSec,
      rgb,
    });
  }
}

window.addEventListener('pointermove', (event) => {
  const x = event.clientX;
  const y = event.clientY;
  const nowSec = performance.now() / 1000;
  cursor.targetX = x;
  cursor.targetY = y;

  if (!lastPointer) {
    addStrokePoint(x, y, 0, 1, 8, nowSec);
    lastPointer = { x, y };
    statusEl.textContent = 'Painting · Live';
    return;
  }

  const dx = x - lastPointer.x;
  const dy = y - lastPointer.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) return;

  const steps = Math.max(1, Math.min(48, Math.ceil(dist / STEP_PX)));
  const invLen = 1 / dist;
  const perpX = -dy * invLen;
  const perpY = dx * invLen;
  // Gentle natural bow on long sweeps so straight jumps still look hand-painted.
  const bow = dist > 90 ? Math.min(42, dist * 0.12) : 0;

  for (let s = 1; s <= steps; s++) {
    const t = s / steps;
    const arch = Math.sin(t * Math.PI) * bow;
    const px = lastPointer.x + dx * t + perpX * arch;
    const py = lastPointer.y + dy * t + perpY * arch;
    addStrokePoint(px, py, perpX, perpY, dist / steps, nowSec);
  }

  lastPointer = { x, y };
  statusEl.textContent = `Active Nodes · ${String(trail.length).padStart(3, '0')}`;
});

new ResizeObserver(resize).observe(stage);
resize();

let lastMs = performance.now();

function frame(nowMs) {
  const dt = Math.min(0.08, (nowMs - lastMs) / 1000);
  lastMs = nowMs;
  const nowSec = nowMs / 1000;

  const factor = 1 - Math.pow(1 - FOLLOW_LERP, dt * 60);
  cursor.x += (cursor.targetX - cursor.x) * factor;
  cursor.y += (cursor.targetY - cursor.y) * factor;
  brushRing.style.transform = `translate3d(${cursor.x.toFixed(1)}px, ${cursor.y.toFixed(1)}px, 0) translate(-50%, -50%)`;

  // Prune expired trail points and droplets.
  while (trail.length > 0 && nowSec - trail[0].born > TRAIL_LIFE) trail.shift();
  while (droplets.length > 0 && nowSec - droplets[0].born > TRAIL_LIFE) droplets.shift();

  ctx.clearRect(0, 0, width, height);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Soft luminous under-wash along the painted ribbon.
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1];
    const b = trail[i];
    if (Math.hypot(b.x - a.x, b.y - a.y) > 120) continue;
    const life = Math.max(0, 1 - (nowSec - b.born) / TRAIL_LIFE);
    const ease = life * life;
    const [r, g, bl] = b.rgb;

    ctx.strokeStyle = `rgba(${r}, ${g}, ${bl}, ${(ease * 0.22).toFixed(3)})`;
    ctx.lineWidth = b.w * (0.4 + 1.35 * ease);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();

    // Multi-bristle layered strands for painterly texture.
    for (let k = 0; k < BRISTLES; k++) {
      const spread = ((k / (BRISTLES - 1)) - 0.5) * 0.85;
      const offsetA = spread * a.w * 0.45;
      const offsetB = spread * b.w * 0.45;
      const alpha = ease * (k === Math.floor(BRISTLES / 2) ? 0.85 : 0.48);
      ctx.strokeStyle = `rgba(${r}, ${g}, ${bl}, ${alpha.toFixed(3)})`;
      ctx.lineWidth = Math.max(1.2, b.w * (0.14 + 0.12 * (1 - Math.abs(spread))) * (0.3 + 0.7 * life));
      ctx.beginPath();
      ctx.moveTo(a.x + a.nx * offsetA, a.y + a.ny * offsetA);
      ctx.lineTo(b.x + b.nx * offsetB, b.y + b.ny * offsetB);
      ctx.stroke();
    }
  }

  // Paint droplets.
  for (let i = 0; i < droplets.length; i++) {
    const d = droplets[i];
    const life = Math.max(0, 1 - (nowSec - d.born) / TRAIL_LIFE);
    const [r, g, bl] = d.rgb;
    ctx.fillStyle = `rgba(${r}, ${g}, ${bl}, ${(life * life * 0.75).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r * (0.45 + 0.55 * life), 0, Math.PI * 2);
    ctx.fill();
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
