/**
 * Bioluminescent firefly swarm chasing the pointer.
 *
 * A small cluster of warm glowing particles lazily converges on the pointer, each firefly
 * wandering on its own organic orbit with pulsing glow. Glow sprites are pre-rendered once
 * to a small offscreen canvas and blitted, so the frame loop allocates nothing.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FIREFLY_COUNT = 13;
const FOLLOW_LERP = 0.045; // how lazily the swarm center converges on the pointer
const ORBIT_STRENGTH = 46; // px radius scale of each firefly's wandering orbit
const WANDER_SPEED = 0.9; // speed of the organic phase drift
const PULSE_SPEED = 2.6; // frequency of the bioluminescent pulse
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;

// Pre-render a warm glow sprite once (avoid per-frame gradients).
const sprite = document.createElement('canvas');
sprite.width = 64;
sprite.height = 64;
const sctx = sprite.getContext('2d');
const grad = sctx.createRadialGradient(32, 32, 2, 32, 32, 32);
grad.addColorStop(0, 'rgba(255, 236, 170, 1)');
grad.addColorStop(0.3, 'rgba(255, 196, 92, 0.55)');
grad.addColorStop(0.65, 'rgba(255, 156, 44, 0.16)');
grad.addColorStop(1, 'rgba(255, 156, 44, 0)');
sctx.fillStyle = grad;
sctx.fillRect(0, 0, 64, 64);

const fireflies = [];
for (let i = 0; i < FIREFLY_COUNT; i++) {
  fireflies.push({
    ox: (Math.random() - 0.5) * 130, // resting offset from swarm center
    oy: (Math.random() - 0.5) * 130,
    phase: Math.random() * Math.PI * 2,
    wanderA: 0.5 + Math.random() * 0.9,
    wanderB: 0.4 + Math.random() * 0.8,
    pulsePhase: Math.random() * Math.PI * 2,
    pulseSpeed: PULSE_SPEED * (0.6 + Math.random() * 0.8),
    size: 10 + Math.random() * 14,
    x: 0,
    y: 0,
  });
}

const center = { x: 0, y: 0, tx: 0, ty: 0, ready: false };

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!center.ready) {
    center.x = center.tx = width * 0.62;
    center.y = center.ty = height * 0.44;
    for (const f of fireflies) {
      f.x = center.x + f.ox;
      f.y = center.y + f.oy;
    }
    center.ready = true;
  }
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  center.tx = event.clientX - rect.left;
  center.ty = event.clientY - rect.top;
});

resize();
new ResizeObserver(resize).observe(stage);

function frame(now) {
  const t = now / 1000;

  center.x += (center.tx - center.x) * FOLLOW_LERP;
  center.y += (center.ty - center.y) * FOLLOW_LERP;

  ctx.clearRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'lighter';

  for (const f of fireflies) {
    const wanderX = Math.sin(t * f.wanderA + f.phase) * ORBIT_STRENGTH
      + Math.sin(t * 0.37 + f.phase * 2.1) * (ORBIT_STRENGTH * 0.4);
    const wanderY = Math.cos(t * f.wanderB + f.phase * 1.3) * ORBIT_STRENGTH
      + Math.cos(t * 0.43 + f.phase * 1.7) * (ORBIT_STRENGTH * 0.4);

    const targetX = center.x + f.ox + wanderX;
    const targetY = center.y + f.oy + wanderY;

    // Individual per-firefly easing gives organic trailing.
    f.x += (targetX - f.x) * 0.085;
    f.y += (targetY - f.y) * 0.085;

    const pulse = 0.62 + 0.38 * Math.sin(t * f.pulseSpeed + f.pulsePhase);
    const size = f.size * (1.8 + pulse * 1.4);

    ctx.globalAlpha = 0.35 + 0.5 * pulse;
    ctx.drawImage(sprite, f.x - size / 2, f.y - size / 2, size, size);

    // Bright core dot
    ctx.globalAlpha = 0.75 + 0.25 * pulse;
    ctx.fillStyle = '#fff3cf';
    ctx.beginPath();
    ctx.arc(f.x, f.y, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
