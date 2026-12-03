/**
 * Ink Drop Bloom Cursor.
 * Pointer movement periodically drops soft translucent pigment rings pre-rendered onto small
 * offscreen sprites and composited with 'screen' blending so overlapping blooms mix cleanly
 * on a dark canvas without creating per-frame gradients.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DROP_DISTANCE = 38; // pointer travel in px between automatic ink drops
const HOVER_PULSE_INTERVAL = 0.34; // seconds between gentle standing drops while hovering
const LIFETIME = 2.8; // seconds each ink bloom expands before fading out
const START_RADIUS = 16; // initial ring radius in px
const MAX_RADIUS = 185; // final expanded ring radius in px
const MAX_BLOOMS = 48; // cap active blooms for fast software compositing
const PIGMENTS = [
  [86, 132, 255], // cobalt
  [224, 92, 180], // orchid magenta
  [61, 224, 200], // seafoam teal
  [165, 120, 255], // violet
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const countEl = document.querySelector('[data-count]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Pre-render soft watercolor/ink-ring sprites once so the animation loop only calls drawImage.
const SPRITE_SIZE = 256;
const sprites = PIGMENTS.map(([r, g, b]) => {
  const off = document.createElement('canvas');
  off.width = SPRITE_SIZE;
  off.height = SPRITE_SIZE;
  const octx = off.getContext('2d');
  const half = SPRITE_SIZE / 2;

  // Soft translucent ink diffusion wash + denser outer chromatography edge
  const grad = octx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, `rgba(${r},${g},${b},0.02)`);
  grad.addColorStop(0.45, `rgba(${r},${g},${b},0.14)`);
  grad.addColorStop(0.72, `rgba(${r},${g},${b},0.34)`);
  grad.addColorStop(0.84, `rgba(${r},${g},${b},0.72)`);
  grad.addColorStop(0.92, `rgba(${r},${g},${b},0.22)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);

  octx.fillStyle = grad;
  octx.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);

  // Subtle crisp ink rim
  octx.beginPath();
  octx.arc(half, half, half * 0.83, 0, Math.PI * 2);
  octx.strokeStyle = `rgba(${Math.min(255, r + 55)},${Math.min(255, g + 55)},${Math.min(255, b + 55)},0.55)`;
  octx.lineWidth = 2.2;
  octx.stroke();

  return off;
});

let width = 1;
let height = 1;
const blooms = [];
let pigmentCursor = 0;
let lastDropPos = null;
let hoverTimer = 0;
const pointer = { x: 0, y: 0, active: false };

function spawnBloom(x, y, scale = 1, age = 0) {
  blooms.push({
    x,
    y,
    age,
    life: LIFETIME * (0.88 + (pigmentCursor % 3) * 0.12),
    maxR: MAX_RADIUS * scale,
    sprite: sprites[pigmentCursor % sprites.length],
  });
  pigmentCursor++;
  if (blooms.length > MAX_BLOOMS) blooms.shift();
}

function layout() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  if (blooms.length === 0) {
    // Two gentle resting blooms off-center so the initial gallery frame has quiet depth
    spawnBloom(width * 0.72, height * 0.34, 0.9, 0.75);
    spawnBloom(width * 0.79, height * 0.44, 0.72, 0.35);
  }
}

function onPointer(e) {
  const rect = stage.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  pointer.x = x;
  pointer.y = y;
  pointer.active = true;

  if (!lastDropPos) {
    spawnBloom(x, y, 1.05, 0);
    lastDropPos = { x, y };
    hoverTimer = 0;
    return;
  }

  const dx = x - lastDropPos.x;
  const dy = y - lastDropPos.y;
  const dist = Math.hypot(dx, dy);

  if (dist >= DROP_DISTANCE) {
    const steps = Math.min(5, Math.floor(dist / DROP_DISTANCE));
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      spawnBloom(lastDropPos.x + dx * t, lastDropPos.y + dy * t, 0.92 + t * 0.25, 0);
    }
    lastDropPos = { x, y };
    hoverTimer = 0;
  }
}

stage.addEventListener('pointerenter', onPointer);
stage.addEventListener('pointermove', onPointer);
stage.addEventListener('pointerleave', () => {
  pointer.active = false;
  lastDropPos = null;
});

function render(dt) {
  if (pointer.active) {
    hoverTimer += dt;
    if (hoverTimer >= HOVER_PULSE_INTERVAL) {
      hoverTimer = 0;
      spawnBloom(pointer.x, pointer.y, 1.1, 0);
    }
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, width, height);

  ctx.globalCompositeOperation = 'screen';
  for (let i = blooms.length - 1; i >= 0; i--) {
    const b = blooms[i];
    b.age += dt;
    if (b.age >= b.life) {
      blooms.splice(i, 1);
      continue;
    }
    const t = b.age / b.life;
    // Fast initial ink spread that settles gracefully
    const spread = 1 - Math.pow(1 - t, 2.4);
    const radius = START_RADIUS + (b.maxR - START_RADIUS) * spread;
    const fadeIn = Math.min(1, t / 0.08);
    const fadeOut = Math.pow(1 - t, 1.35);
    ctx.globalAlpha = fadeIn * fadeOut * 0.92;
    ctx.drawImage(b.sprite, b.x - radius, b.y - radius, radius * 2, radius * 2);
  }

  // Subtle pigment-ring cursor indicator (native cursor remains visible)
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  if (pointer.active) {
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 11, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(230, 224, 255, 0.72)';
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }

  countEl.textContent = `BLOOMS ${String(blooms.length).padStart(2, '0')}`;
}

new ResizeObserver(layout).observe(stage);
layout();
render(0.016);

let prevTs = performance.now();
function frame(ts) {
  const dt = Math.min(0.1, Math.max(0.001, (ts - prevTs) / 1000));
  prevTs = ts;
  render(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
