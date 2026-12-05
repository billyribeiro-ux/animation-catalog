/**
 * Pong wall rally. The left paddle follows the pointer's height with a soft lerp; the ball
 * bounces off the top, bottom and right walls, and each return off the paddle scores a point,
 * adds english from the contact offset and speeds the ball up toward a cap. A missed ball
 * re-serves from centre.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BALL_SPEED = 400; // px per second at serve
const SPEED_UP = 1.05; // speed multiplier per paddle return
const MAX_SPEED = 740; // speed cap
const PADDLE_W = 14;
const PADDLE_H = 112;
const PADDLE_X = 72; // px from the left edge
const FOLLOW = 9; // paddle lerp rate toward the pointer
const BALL_R = 8;
const WALL = 26; // px width of the right wall band
const TRAIL = 16; // trail samples
// ---------------------------------------------------------------------------------------------

const court = document.querySelector('[data-court]');
const canvas = court.querySelector('canvas');
const ctx = canvas.getContext('2d');
const scoreOut = document.querySelector('[data-score]');
const speedOut = document.querySelector('[data-speed]');

let W = 1;
let H = 1;
let paddleY = 0;
let targetY = 0;
const ball = { x: 0, y: 0, vx: 0, vy: 0, speed: BALL_SPEED };
const trail = [];
let score = 0;
let wallGlow = 0;
let padFlash = 0;
let last = performance.now();

function layout() {
  W = Math.max(1, court.clientWidth);
  H = Math.max(1, court.clientHeight);
  canvas.width = W;
  canvas.height = H;
  paddleY = H / 2;
  targetY = H / 2;
}
layout();

function serve() {
  ball.x = W * 0.5;
  ball.y = H * 0.5;
  ball.speed = BALL_SPEED;
  const angle = (Math.random() - 0.5) * 0.7;
  ball.vx = Math.cos(angle) * ball.speed;
  ball.vy = Math.sin(angle) * ball.speed;
  speedOut.textContent = String(Math.round(ball.speed));
  trail.length = 0;
}
serve();

canvas.addEventListener('pointermove', (e) => {
  const rect = canvas.getBoundingClientRect();
  targetY = ((e.clientY - rect.top) * H) / rect.height;
  targetY = Math.max(PADDLE_H / 2 + 6, Math.min(H - PADDLE_H / 2 - 6, targetY));
});

function draw() {
  ctx.fillStyle = '#0b0e14';
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 1;
  ctx.strokeRect(24.5, 24.5, W - 49, H - 49);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
  for (let y = 12; y < H; y += 34) ctx.fillRect(W / 2 - 1.5, y, 3, 18);

  ctx.fillStyle = `rgba(217, 246, 90, ${(0.08 + wallGlow * 0.3).toFixed(3)})`;
  ctx.fillRect(W - WALL, 0, WALL, H);
  ctx.fillStyle = `rgba(217, 246, 90, ${(0.35 + wallGlow * 0.5).toFixed(3)})`;
  ctx.fillRect(W - WALL, 0, 2, H);

  for (let i = 0; i < trail.length; i++) {
    const t = i / trail.length;
    ctx.fillStyle = `rgba(217, 246, 90, ${(t * 0.35).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(trail[i].x, trail[i].y, BALL_R * (0.4 + 0.6 * t), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  if (padFlash > 0) {
    ctx.shadowColor = 'rgba(217, 246, 90, 0.9)';
    ctx.shadowBlur = 22 * padFlash;
  }
  ctx.fillStyle = '#d9f65a';
  ctx.beginPath();
  ctx.roundRect(PADDLE_X, paddleY - PADDLE_H / 2, PADDLE_W, PADDLE_H, 7);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#f4f7ee';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
  ctx.fill();
}

function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;

  paddleY += (targetY - paddleY) * Math.min(1, FOLLOW * dt);

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  if (ball.y - BALL_R < 0) {
    ball.y = BALL_R;
    ball.vy = Math.abs(ball.vy);
  }
  if (ball.y + BALL_R > H) {
    ball.y = H - BALL_R;
    ball.vy = -Math.abs(ball.vy);
  }
  if (ball.x + BALL_R > W - WALL) {
    ball.x = W - WALL - BALL_R;
    ball.vx = -Math.abs(ball.vx);
    wallGlow = 1;
  }

  const face = PADDLE_X + PADDLE_W;
  if (
    ball.vx < 0 &&
    ball.x - BALL_R <= face &&
    ball.x - BALL_R > PADDLE_X - 24 &&
    Math.abs(ball.y - paddleY) <= PADDLE_H / 2 + BALL_R
  ) {
    ball.x = face + BALL_R;
    ball.speed = Math.min(MAX_SPEED, ball.speed * SPEED_UP);
    const offset = Math.max(-1, Math.min(1, (ball.y - paddleY) / (PADDLE_H / 2)));
    const angle = offset * 0.85;
    ball.vx = Math.cos(angle) * ball.speed;
    ball.vy = Math.sin(angle) * ball.speed;
    score += 1;
    scoreOut.textContent = String(score).padStart(2, '0');
    speedOut.textContent = String(Math.round(ball.speed));
    padFlash = 1;
  }

  if (ball.x < -60) serve();

  trail.push({ x: ball.x, y: ball.y });
  if (trail.length > TRAIL) trail.shift();

  wallGlow = Math.max(0, wallGlow - dt * 2.4);
  padFlash = Math.max(0, padFlash - dt * 3);

  draw();
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
requestAnimationFrame(frame);
