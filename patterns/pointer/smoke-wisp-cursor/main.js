/**
 * Smoke wisp cursor trail.
 *
 * Pre-renders a soft layered smoke puff sprite onto an offscreen canvas once, then emits
 * rotating, expanding puffs along pointer movement that drift upward with curl sway.
 */

// --- Tunables ---------------------------------------------------------------------------------
const EMIT_SPACING = 10; // px of pointer travel between emitted puffs
const PUFF_LIFE = 2.4; // seconds before a puff fully vanishes
const RISE_SPEED = 42; // upward drift speed in px/s
const CURL_STRENGTH = 28; // horizontal curl amplitude in px/s
const MAX_PUFFS = 140; // cap on simultaneous puffs
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const countEl = document.querySelector('[data-count]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
const puffs = [];
const pointer = { x: 0, y: 0, active: false, lastX: 0, lastY: 0 };
let ambientTimer = 0;

// Pre-render a soft organic puff sprite once so the frame loop allocates nothing.
const sprite = document.createElement('canvas');
sprite.width = 160;
sprite.height = 160;
const sctx = sprite.getContext('2d');
const blobs = [
  [80, 80, 74, 0.34],
  [66, 72, 52, 0.24],
  [96, 86, 48, 0.22],
  [78, 96, 44, 0.18],
];
for (const [bx, by, br, alpha] of blobs) {
  const g = sctx.createRadialGradient(bx, by, 2, bx, by, br);
  g.addColorStop(0, `rgba(236, 228, 214, ${alpha})`);
  g.addColorStop(0.55, `rgba(216, 198, 174, ${alpha * 0.45})`);
  g.addColorStop(1, 'rgba(216, 198, 174, 0)');
  sctx.fillStyle = g;
  sctx.beginPath();
  sctx.arc(bx, by, br, 0, Math.PI * 2);
  sctx.fill();
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function spawn(x, y, vx = 0, vy = 0) {
  if (puffs.length >= MAX_PUFFS) puffs.shift();
  const angle = Math.random() * Math.PI * 2;
  puffs.push({
    x: x + (Math.random() - 0.5) * 8,
    y: y + (Math.random() - 0.5) * 8,
    vx: vx * 0.18 + (Math.random() - 0.5) * 14,
    vy: vy * 0.12 - RISE_SPEED * (0.75 + Math.random() * 0.5),
    age: 0,
    life: PUFF_LIFE * (0.8 + Math.random() * 0.4),
    size0: 28 + Math.random() * 18,
    size1: 120 + Math.random() * 64,
    rot: angle,
    vrot: (Math.random() - 0.5) * 0.9,
    phase: Math.random() * Math.PI * 2,
  });
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  if (!pointer.active) {
    pointer.active = true;
    pointer.lastX = x;
    pointer.lastY = y;
    spawn(x, y, 0, -10);
  }
  const dx = x - pointer.lastX;
  const dy = y - pointer.lastY;
  const dist = Math.hypot(dx, dy);
  const steps = Math.min(8, Math.floor(dist / EMIT_SPACING));
  if (steps > 0) {
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      spawn(pointer.lastX + dx * t, pointer.lastY + dy * t, dx * 2, dy * 2);
    }
    pointer.lastX = x;
    pointer.lastY = y;
  }
  pointer.x = x;
  pointer.y = y;
});

stage.addEventListener('pointerleave', () => {
  pointer.active = false;
});

resize();
new ResizeObserver(resize).observe(stage);

let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (pointer.active) {
    ambientTimer += dt;
    if (ambientTimer > 0.11) {
      ambientTimer = 0;
      spawn(pointer.x, pointer.y, 0, -12);
    }
  }

  ctx.clearRect(0, 0, width, height);

  for (let i = puffs.length - 1; i >= 0; i--) {
    const p = puffs[i];
    p.age += dt;
    if (p.age >= p.life) {
      puffs.splice(i, 1);
      continue;
    }
    const t = p.age / p.life;
    const curl = Math.sin(p.age * 2.2 + p.phase) * CURL_STRENGTH;
    p.x += (p.vx + curl) * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.rot += p.vrot * dt;

    const size = p.size0 + (p.size1 - p.size0) * (1 - (1 - t) * (1 - t));
    const fadeIn = Math.min(1, t / 0.16);
    const fadeOut = (1 - t) * (1 - t);
    const alpha = fadeIn * fadeOut * 0.72;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
    ctx.restore();
  }

  countEl.textContent = String(puffs.length).padStart(2, '0');
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
