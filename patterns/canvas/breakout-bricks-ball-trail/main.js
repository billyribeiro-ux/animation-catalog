/**
 * Breakout bricks & ball trail.
 *
 * A self-playing paddle tracks the ball across an architectural brick wall, reflecting at
 * contact-point angles while leaving a luminous ribbon trail, impact shockwaves and
 * spinning debris shards governed by gravity.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BALL_SPEED = 560; // px/s at reference 720px viewport height
const TRAIL_LENGTH = 26; // trail nodes kept behind the ball
const DEBRIS_PER_BRICK = 14; // tumbling shards spawned per brick hit
const GRAVITY = 880; // px/s^2 downward acceleration on debris
const BRICK_ROWS = 6;
const BRICK_COLS = 10;
const WARMUP_SECONDS = 2.4; // seconds simulated before the first rendered frame
const ROW_COLORS = ['#ff5738', '#ff823a', '#ffb84d', '#f5e06b', '#4de2c2', '#5aa7ff'];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const clearedEl = document.querySelector('[data-cleared]');
const speedEl = document.querySelector('[data-speed]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const STEP = 1 / 60;

// Deterministic PRNG for repeatable shard scatter and initial angle.
let seed = 1337;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Pre-rendered radial glow sprite so the frame loop allocates zero gradients.
function makeGlowSprite(size, inner, mid, outer) {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const gctx = off.getContext('2d');
  const half = size / 2;
  const g = gctx.createRadialGradient(half, half, 0, half, half, half);
  g.addColorStop(0, inner);
  g.addColorStop(0.35, mid);
  g.addColorStop(1, outer);
  gctx.fillStyle = g;
  gctx.fillRect(0, 0, size, size);
  return off;
}

const ballGlow = makeGlowSprite(96, 'rgba(255,244,214,0.95)', 'rgba(255,148,74,0.45)', 'rgba(255,90,40,0)');
const hitGlow = makeGlowSprite(128, 'rgba(255,232,180,0.85)', 'rgba(255,122,64,0.3)', 'rgba(255,80,40,0)');

let width = 1280;
let height = 720;
const arena = { x: 520, y: 56, w: 700, h: 608 };
let scale = 1;

const bricks = [];
const trail = [];
const debris = [];
const rings = [];

const paddle = { x: 0, y: 0, w: 112, h: 12, targetOffset: 0, hitPulse: 0 };
const ball = { x: 0, y: 0, vx: 0, vy: 0, r: 8, speed: BALL_SPEED };
let totalBricks = BRICK_ROWS * BRICK_COLS;
let clearedBricks = 0;
let pointerX = null;
let lastPointerTime = -10;
let simTime = 0;

function buildBricks() {
  bricks.length = 0;
  clearedBricks = 0;
  const padX = Math.round(24 * scale);
  const padTop = Math.round(34 * scale);
  const gap = Math.max(5, Math.round(7 * scale));
  const bw = (arena.w - padX * 2 - gap * (BRICK_COLS - 1)) / BRICK_COLS;
  const bh = Math.round(22 * scale);
  for (let r = 0; r < BRICK_ROWS; r++) {
    for (let c = 0; c < BRICK_COLS; c++) {
      bricks.push({
        x: arena.x + padX + c * (bw + gap),
        y: arena.y + padTop + r * (bh + gap),
        w: bw,
        h: bh,
        color: ROW_COLORS[r % ROW_COLORS.length],
        alive: true,
        row: r,
      });
    }
  }
  totalBricks = bricks.length;
}

function resetBall() {
  ball.r = Math.max(6, Math.round(7.5 * scale));
  ball.speed = BALL_SPEED * scale;
  ball.x = arena.x + arena.w * 0.5;
  ball.y = paddle.y - ball.r - 12 * scale;
  const angle = -Math.PI * 0.5 + (rand() - 0.5) * 0.72;
  ball.vx = Math.cos(angle) * ball.speed;
  ball.vy = Math.sin(angle) * ball.speed;
  trail.length = 0;
}

function spawnDebris(brick, impactX, impactY) {
  for (let i = 0; i < DEBRIS_PER_BRICK; i++) {
    const angle = rand() * Math.PI * 2;
    const mag = (80 + rand() * 240) * scale;
    debris.push({
      x: brick.x + rand() * brick.w,
      y: brick.y + rand() * brick.h,
      vx: Math.cos(angle) * mag + ball.vx * 0.16,
      vy: Math.sin(angle) * mag - 95 * scale,
      w: (4 + rand() * 7) * scale,
      h: (3 + rand() * 4.5) * scale,
      rot: rand() * Math.PI * 2,
      vrot: (rand() - 0.5) * 14,
      color: brick.color,
      life: 1,
      decay: 0.75 + rand() * 0.55,
    });
  }
  rings.push({
    x: impactX,
    y: impactY,
    r: 8 * scale,
    maxR: 62 * scale,
    color: brick.color,
    life: 1,
  });
}

function step(dt) {
  simTime += dt;

  // Paddle control: pointer hover overrides AI briefly, otherwise smooth predictive tracking.
  const usePointer = pointerX !== null && simTime - lastPointerTime < 3;
  let desiredX = usePointer ? pointerX : ball.x + paddle.targetOffset;
  if (!usePointer && ball.vy < 0) {
    desiredX = arena.x + arena.w * 0.5 + (ball.x - (arena.x + arena.w * 0.5)) * 0.65;
  }
  const maxStep = 640 * scale * dt;
  const dx = desiredX - paddle.x;
  paddle.x += Math.max(-maxStep, Math.min(maxStep, dx));
  const halfW = paddle.w * 0.5;
  paddle.x = Math.max(arena.x + halfW + 10 * scale, Math.min(arena.x + arena.w - halfW - 10 * scale, paddle.x));
  paddle.hitPulse = Math.max(0, paddle.hitPulse - dt * 3.5);

  // Advance ball.
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Wall collisions.
  if (ball.x - ball.r < arena.x) {
    ball.x = arena.x + ball.r;
    ball.vx = Math.abs(ball.vx);
  } else if (ball.x + ball.r > arena.x + arena.w) {
    ball.x = arena.x + arena.w - ball.r;
    ball.vx = -Math.abs(ball.vx);
  }
  if (ball.y - ball.r < arena.y) {
    ball.y = arena.y + ball.r;
    ball.vy = Math.abs(ball.vy);
  }

  // Paddle collision.
  const pTop = paddle.y - paddle.h * 0.5;
  if (
    ball.vy > 0 &&
    ball.y + ball.r >= pTop &&
    ball.y - ball.r <= paddle.y + paddle.h * 0.5 &&
    ball.x >= paddle.x - halfW - ball.r &&
    ball.x <= paddle.x + halfW + ball.r
  ) {
    const rel = Math.max(-1, Math.min(1, (ball.x - paddle.x) / halfW));
    const bounceAngle = rel * 1.08; // radians from vertical
    ball.speed = Math.min(BALL_SPEED * 1.28 * scale, ball.speed + 8 * scale);
    ball.vx = Math.sin(bounceAngle) * ball.speed;
    ball.vy = -Math.cos(bounceAngle) * ball.speed;
    ball.y = pTop - ball.r;
    paddle.hitPulse = 1;
    paddle.targetOffset = (rand() - 0.5) * paddle.w * 0.68;
    rings.push({ x: ball.x, y: pTop, r: 6 * scale, maxR: 42 * scale, color: '#ffd180', life: 0.9 });
  }

  // Safety bounce if ball drops past bottom.
  if (ball.y - ball.r > arena.y + arena.h) {
    resetBall();
  }

  // Brick collisions (one brick per sub-step for crisp reflections).
  for (let i = 0; i < bricks.length; i++) {
    const b = bricks[i];
    if (!b.alive) continue;
    const closestX = Math.max(b.x, Math.min(ball.x, b.x + b.w));
    const closestY = Math.max(b.y, Math.min(ball.y, b.y + b.h));
    const distX = ball.x - closestX;
    const distY = ball.y - closestY;
    if (distX * distX + distY * distY <= ball.r * ball.r) {
      b.alive = false;
      clearedBricks++;
      if (Math.abs(distX) > Math.abs(distY)) {
        ball.vx = -ball.vx;
      } else {
        ball.vy = -ball.vy;
      }
      spawnDebris(b, closestX, closestY);
      break;
    }
  }

  // Rebuild wall once mostly cleared so the showcase runs continuously.
  if (clearedBricks >= Math.floor(totalBricks * 0.78)) {
    buildBricks();
  }

  // Record glowing trail.
  trail.push({ x: ball.x, y: ball.y });
  if (trail.length > TRAIL_LENGTH) trail.shift();

  // Update debris shards.
  for (let i = debris.length - 1; i >= 0; i--) {
    const p = debris[i];
    p.vy += GRAVITY * scale * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vrot * dt;
    p.life -= p.decay * dt;
    if (p.life <= 0 || p.y > arena.y + arena.h + 40) {
      debris.splice(i, 1);
    }
  }

  // Update shockwave rings.
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i];
    r.life -= dt * 2.1;
    r.r += (r.maxR - r.r) * Math.min(1, dt * 8);
    if (r.life <= 0) rings.splice(i, 1);
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.max(0.65, Math.min(1.25, Math.min(width / 1280, height / 720)));

  const margin = Math.round(44 * scale);
  arena.x = Math.round(width * 0.41);
  arena.y = margin;
  arena.w = Math.max(300, width - arena.x - margin);
  arena.h = Math.max(300, height - margin * 2);

  paddle.w = Math.round(118 * scale);
  paddle.h = Math.round(12 * scale);
  paddle.x = arena.x + arena.w * 0.5;
  paddle.y = arena.y + arena.h - Math.round(34 * scale);

  seed = 1337;
  debris.length = 0;
  rings.length = 0;
  buildBricks();
  resetBall();
  const warmupSteps = Math.round(WARMUP_SECONDS / STEP);
  for (let i = 0; i < warmupSteps; i++) step(STEP);
}

function draw() {
  ctx.clearRect(0, 0, width, height);

  // Subtle ambient radial glow behind arena.
  ctx.fillStyle = '#08090e';
  ctx.fillRect(0, 0, width, height);

  // Arena container.
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(arena.x, arena.y, arena.w, arena.h, 14 * scale);
  ctx.fillStyle = '#0e111a';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.11)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.clip();

  // Subtle architectural grid inside arena.
  const gridStep = Math.round(36 * scale);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gx = arena.x + gridStep; gx < arena.x + arena.w; gx += gridStep) {
    ctx.moveTo(gx, arena.y);
    ctx.lineTo(gx, arena.y + arena.h);
  }
  for (let gy = arena.y + gridStep; gy < arena.y + arena.h; gy += gridStep) {
    ctx.moveTo(arena.x, gy);
    ctx.lineTo(arena.x + arena.w, gy);
  }
  ctx.stroke();

  // Draw bricks with crisp top highlight bevel.
  for (let i = 0; i < bricks.length; i++) {
    const b = bricks[i];
    if (!b.alive) continue;
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 4 * scale);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.fillRect(b.x + 2, b.y + 1.5, b.w - 4, 2.5 * scale);
  }

  // Shockwave rings and hit flashes.
  for (let i = 0; i < rings.length; i++) {
    const r = rings[i];
    ctx.save();
    ctx.globalAlpha = Math.max(0, r.life * 0.75);
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
    ctx.stroke();
    const glowSize = r.r * 2.2;
    ctx.drawImage(hitGlow, r.x - glowSize * 0.5, r.y - glowSize * 0.5, glowSize, glowSize);
    ctx.restore();
  }

  // Falling debris shards.
  for (let i = 0; i < debris.length; i++) {
    const p = debris[i];
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.w * 0.5, -p.h * 0.5, p.w, p.h);
    ctx.restore();
  }

  // Glowing tapered ball trail.
  if (trail.length > 1) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < trail.length; i++) {
      const t = (i + 1) / trail.length;
      const pt = trail[i];
      const rad = ball.r * (0.25 + 0.85 * t);
      ctx.globalAlpha = t * t * 0.55;
      ctx.fillStyle = t > 0.6 ? '#ffd89b' : '#ff6b3d';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, rad, 0, Math.PI * 2);
      ctx.fill();
      if (i % 3 === 0) {
        const gs = rad * 5.2;
        ctx.globalAlpha = t * 0.35;
        ctx.drawImage(ballGlow, pt.x - gs * 0.5, pt.y - gs * 0.5, gs, gs);
      }
    }
    ctx.restore();
  }

  // Ball core + pre-rendered bloom halo.
  const halo = ball.r * 6.5;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(ballGlow, ball.x - halo * 0.5, ball.y - halo * 0.5, halo, halo);
  ctx.restore();
  ctx.fillStyle = '#fff9eb';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
  ctx.fill();

  // Paddle with impact glow.
  const px = paddle.x - paddle.w * 0.5;
  const py = paddle.y - paddle.h * 0.5;
  if (paddle.hitPulse > 0.02) {
    ctx.save();
    ctx.globalAlpha = paddle.hitPulse * 0.55;
    ctx.fillStyle = '#ffb85c';
    ctx.beginPath();
    ctx.roundRect(px - 6 * scale, py - 5 * scale, paddle.w + 12 * scale, paddle.h + 10 * scale, 10 * scale);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#f4f1ea';
  ctx.beginPath();
  ctx.roundRect(px, py, paddle.w, paddle.h, 6 * scale);
  ctx.fill();
  ctx.fillStyle = '#ff7b4a';
  ctx.fillRect(paddle.x - paddle.w * 0.18, py + 3 * scale, paddle.w * 0.36, paddle.h - 6 * scale);

  ctx.restore();

  clearedEl.textContent = `${String(clearedBricks).padStart(2, '0')} / ${totalBricks}`;
  speedEl.textContent = `${Math.round(ball.speed / scale)} px/s`;
}

canvas.addEventListener('pointermove', (e) => {
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  if (x >= arena.x && x <= arena.x + arena.w) {
    pointerX = x;
    lastPointerTime = simTime;
  }
});

new ResizeObserver(layout).observe(hero);
layout();
draw();

let lastTime = performance.now();
let accum = 0;

function frame(now) {
  const dt = Math.min(0.4, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  accum += dt;
  while (accum >= STEP) {
    step(STEP);
    accum -= STEP;
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
