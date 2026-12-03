/**
 * Confetti burst trail.
 * Pointer motion emits crisp geometric shards (rectangles, diamonds, triangles, and ribbons)
 * that inherit pointer impulse plus radial scatter, tumble via cosine width/height projection,
 * slow under exponential air drag, and settle under gentle gravity.
 */

// --- Tunables ---------------------------------------------------------------------------------
const EMIT_SPACING = 14; // px of pointer travel between bursts
const BURST_COUNT = 5; // shards released per emission step
const MAX_SHARDS = 420; // hard cap for smooth software rendering
const GRAVITY = 210; // px/s^2 gentle downward pull
const AIR_DRAG = 2.6; // exponential velocity damping per second
const LIFETIME = 2.6; // seconds before a shard fades out completely
const PALETTE = ['#e84723', '#1d4ed8', '#e5a00d', '#0d8a5f', '#8a2be2', '#161412'];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const countEl = document.querySelector('[data-count]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let lastPointer = null;
let carry = 0;
let seed = 1337;
const shards = [];

// Deterministic PRNG for clean, repeatable shard distribution.
function rand() {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function spawnShard(x, y, vxBase, vyBase) {
  if (shards.length >= MAX_SHARDS) shards.shift();
  const angle = rand() * Math.PI * 2;
  const speed = 75 + rand() * 210;
  const shapes = ['rect', 'diamond', 'tri', 'strip'];
  const shape = shapes[Math.floor(rand() * shapes.length)];
  const size = 6 + rand() * 9;
  shards.push({
    x: x + (rand() - 0.5) * 10,
    y: y + (rand() - 0.5) * 10,
    vx: vxBase * 0.42 + Math.cos(angle) * speed,
    vy: vyBase * 0.42 + Math.sin(angle) * speed - 65,
    rot: rand() * Math.PI * 2,
    vRot: (rand() - 0.5) * 11,
    tilt: rand() * Math.PI * 2,
    vTilt: 4.5 + rand() * 7.5,
    swayPhase: rand() * Math.PI * 2,
    swayFreq: 2.8 + rand() * 2.4,
    size,
    aspect: 0.45 + rand() * 0.55,
    shape,
    color: PALETTE[Math.floor(rand() * PALETTE.length)],
    age: 0,
    life: LIFETIME * (0.75 + rand() * 0.5),
  });
}

function emitBurst(x, y, vx, vy, count) {
  for (let i = 0; i < count; i++) {
    spawnShard(x, y, vx, vy);
  }
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;

  if (!lastPointer) {
    lastPointer = { x, y, t: performance.now() };
    emitBurst(x, y, 0, -40, BURST_COUNT * 2);
    return;
  }

  const now = performance.now();
  const dx = x - lastPointer.x;
  const dy = y - lastPointer.y;
  const dist = Math.hypot(dx, dy);
  const dt = Math.max(0.008, (now - lastPointer.t) / 1000);
  const vx = Math.max(-700, Math.min(700, dx / dt));
  const vy = Math.max(-700, Math.min(700, dy / dt));

  if (dist > 0.5) {
    carry += dist;
    const steps = Math.min(8, Math.floor(carry / EMIT_SPACING));
    if (steps > 0) {
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        emitBurst(lastPointer.x + dx * t, lastPointer.y + dy * t, vx, vy, BURST_COUNT);
      }
      carry -= steps * EMIT_SPACING;
    }
  }
  lastPointer = { x, y, t: now };
});

stage.addEventListener('pointerleave', () => {
  lastPointer = null;
  carry = 0;
});

function stepPhysics(dt) {
  const drag = Math.exp(-AIR_DRAG * dt);
  for (let i = shards.length - 1; i >= 0; i--) {
    const p = shards[i];
    p.age += dt;
    if (p.age >= p.life || p.y > height + 40) {
      shards.splice(i, 1);
      continue;
    }
    p.vx *= drag;
    p.vy = p.vy * drag + GRAVITY * dt;
    const flutter = Math.sin(p.age * p.swayFreq + p.swayPhase) * 28;
    p.x += (p.vx + flutter) * dt;
    p.y += p.vy * dt;
    p.rot += p.vRot * dt;
    p.tilt += p.vTilt * dt;
    p.vRot *= Math.exp(-0.9 * dt);
  }
}

function draw() {
  ctx.clearRect(0, 0, width, height);
  for (let i = 0; i < shards.length; i++) {
    const p = shards[i];
    const progress = p.age / p.life;
    const alpha = progress < 0.72 ? 1 : Math.max(0, 1 - (progress - 0.72) / 0.28);
    const flip = Math.cos(p.tilt);
    const scaleY = Math.sign(flip || 1) * Math.max(0.18, Math.abs(flip));

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.scale(1, scaleY);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;

    const s = p.size;
    if (p.shape === 'rect') {
      ctx.fillRect(-s * 0.5, -s * p.aspect * 0.5, s, s * p.aspect);
    } else if (p.shape === 'strip') {
      ctx.fillRect(-s * 0.85, -s * 0.2, s * 1.7, s * 0.4);
    } else if (p.shape === 'diamond') {
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.65);
      ctx.lineTo(s * 0.45, 0);
      ctx.lineTo(0, s * 0.65);
      ctx.lineTo(-s * 0.45, 0);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.62);
      ctx.lineTo(s * 0.56, s * 0.45);
      ctx.lineTo(-s * 0.56, s * 0.45);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  countEl.textContent = String(shards.length).padStart(3, '0');
}

new ResizeObserver(resize).observe(stage);
resize();

let prevTime = performance.now();
function frame(now) {
  const elapsed = Math.min(0.25, Math.max(0, (now - prevTime) / 1000));
  prevTime = now;
  // Sub-step physics so slow software frames still integrate accurately.
  let remaining = elapsed;
  while (remaining > 0.0001) {
    const step = Math.min(0.02, remaining);
    stepPhysics(step);
    remaining -= step;
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
