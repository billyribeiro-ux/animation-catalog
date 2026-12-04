/**
 * Gravity idle avatar: while the pointer moves, the avatar chases it on a soft spring.
 * Once the pointer idles, gravity takes over — the avatar drops to the floor line, bounces
 * with squash and a puff of dust, and settles blinking until the next move springs it back.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IDLE_MS = 320; // pointer stillness before gravity switches on
const GRAVITY = 2400; // px per second squared
const BOUNCE = 0.58; // share of speed kept on each floor bounce
const FOLLOW = 60; // spring stiffness while chasing the cursor
const FOLLOW_DAMP = 8; // spring damping while chasing
const RADIUS = 17; // avatar radius
const FLOOR_PAD = 56; // floor line above the bottom edge
const CORAL = '#e2543a';
const CORAL_DARK = '#b03a22';
const INK = '#26221a';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
const pointer = { x: 0, y: 0, seen: false, at: 0 };
const ball = { x: 0, y: 0, vx: 0, vy: 0, mode: 'follow', impact: 0, blinkAt: 2.4 };
const dust = [];

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!pointer.seen) {
    pointer.x = width * 0.5;
    pointer.y = height * 0.42;
  }
  ball.x = Math.max(RADIUS, Math.min(width - RADIUS, ball.x || width * 0.5));
  ball.y = Math.max(RADIUS, Math.min(height - FLOOR_PAD - RADIUS, ball.y || pointer.y));
}
new ResizeObserver(resize).observe(stage);
resize();
ball.x = pointer.x;
ball.y = pointer.y;

const toLocal = (event) => {
  const box = stage.getBoundingClientRect();
  return { x: event.clientX - box.left, y: event.clientY - box.top };
};
window.addEventListener('pointermove', (event) => {
  const p = toLocal(event);
  pointer.x = p.x;
  pointer.y = p.y;
  pointer.seen = true;
  pointer.at = performance.now();
  if (ball.mode === 'fall') {
    ball.mode = 'follow';
    ball.vy = Math.min(ball.vy, 0);
  }
});

function spawnDust(x, y, power) {
  const count = 3 + Math.round(power * 3);
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
    const speed = 60 + Math.random() * 160 * power;
    dust.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed * 0.5, life: 0.55 });
  }
}

function update(dt, t) {
  const floorY = height - FLOOR_PAD - RADIUS;
  if (ball.mode === 'follow') {
    ball.vx += ((pointer.x - ball.x) * FOLLOW - ball.vx * FOLLOW_DAMP) * dt;
    ball.vy += ((pointer.y - ball.y) * FOLLOW - ball.vy * FOLLOW_DAMP) * dt;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (performance.now() - pointer.at > IDLE_MS) {
      ball.mode = 'fall';
      ball.vy = Math.max(ball.vy, 0);
    }
  } else {
    ball.vy += GRAVITY * dt;
    ball.vx *= Math.exp(-dt * 0.6);
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (ball.y >= floorY) {
      ball.y = floorY;
      if (ball.vy > 170) {
        const power = Math.min(1, ball.vy / 1100);
        ball.impact = Math.min(1, power + 0.3);
        spawnDust(ball.x, floorY + RADIUS, power);
        ball.vy = -ball.vy * BOUNCE;
      } else {
        ball.vy = 0;
        ball.vx *= Math.exp(-dt * 5);
        if (Math.abs(ball.vx) < 4) ball.vx = 0;
      }
    }
  }
  ball.x = Math.max(RADIUS, Math.min(width - RADIUS, ball.x));
  ball.impact = Math.max(0, ball.impact - dt * 4);
  for (let i = dust.length - 1; i >= 0; i--) {
    const p = dust[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 500 * dt;
    if (p.life <= 0) dust.splice(i, 1);
  }
  if (t > ball.blinkAt + 0.13) ball.blinkAt = t + 1.8 + Math.random() * 2.4;
}

function drawFloor() {
  const gy = height - FLOOR_PAD;
  ctx.strokeStyle = 'rgba(38, 34, 26, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, gy);
  ctx.lineTo(width, gy);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(38, 34, 26, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 60; x < width; x += 120) {
    ctx.moveTo(x, gy);
    ctx.lineTo(x, gy + 6);
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(38, 34, 26, 0.035)';
  ctx.fillRect(0, gy, width, FLOOR_PAD);
}

function drawBall(t) {
  const gy = height - FLOOR_PAD;
  const hover = gy - (ball.y + RADIUS);
  const near = Math.max(0.25, Math.min(1, 1 - hover / 380));
  ctx.fillStyle = 'rgba(38, 34, 26, ' + (0.16 * near).toFixed(3) + ')';
  ctx.beginPath();
  ctx.ellipse(ball.x, gy + 5, 8 + 15 * near, 3.5 + 2 * near, 0, 0, Math.PI * 2);
  ctx.fill();

  for (const p of dust) {
    ctx.globalAlpha = Math.max(0, p.life) * 0.5;
    ctx.fillStyle = 'rgba(38, 34, 26, 1)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.6 * p.life + 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const speed = Math.hypot(ball.vx, ball.vy);
  const stretch = Math.min(0.3, speed / 1600) + ball.impact * 0.4;
  const moving = speed > 12;
  const angle = moving ? Math.atan2(ball.vy, ball.vx) : Math.PI / 2;
  const grounded = ball.mode === 'fall' && ball.vy === 0;
  const breathe = grounded ? 1 + 0.025 * Math.sin(t * 2.6) : 1;

  ctx.save();
  ctx.translate(ball.x, ball.y);
  ctx.rotate(angle);
  ctx.scale((1 + stretch) * breathe, (1 - stretch * 0.8) * breathe);
  ctx.fillStyle = CORAL;
  ctx.beginPath();
  ctx.arc(0, 0, RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = CORAL_DARK;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, RADIUS - 4.5, -2.4, -1.5);
  ctx.stroke();
  ctx.restore();

  const gx = Math.max(-2.5, Math.min(2.5, (pointer.x - ball.x) * 0.02));
  const gyy = Math.max(-2, Math.min(2.5, (pointer.y - ball.y) * 0.02));
  const blinking = t < ball.blinkAt + 0.12;
  ctx.fillStyle = INK;
  ctx.strokeStyle = INK;
  for (const side of [-1, 1]) {
    const ex = ball.x + side * 5.5 + gx * 0.6;
    const ey = ball.y - 3.5 + gyy * 0.6;
    if (blinking) {
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(ex - 2.2, ey);
      ctx.lineTo(ex + 2.2, ey);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(ex, ey, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.lineWidth = 1.8;
  if (ball.mode === 'fall' && ball.vy > 260) {
    ctx.beginPath();
    ctx.arc(ball.x + gx * 0.5, ball.y + 5.5, 3, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(ball.x + gx * 0.5, ball.y + 1.5 + gyy * 0.4, 5, Math.PI * 0.18, Math.PI * 0.82);
    ctx.stroke();
  }
}

let last = performance.now();
function frame(now) {
  const t = now / 1000;
  let dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  const steps = Math.max(1, Math.ceil(dt / (1 / 60)));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) update(h, t);

  ctx.clearRect(0, 0, width, height);
  drawFloor();
  drawBall(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
