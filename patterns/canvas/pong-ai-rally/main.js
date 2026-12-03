/**
 * Pong AI rally with spin, angle-dependent bounces, and score flashes.
 *
 * Paddles track the ball with a finite reaction speed and apply lateral spin from their own
 * vertical velocity on impact. Spin curves the ball's trajectory mid-flight via a Magnus term.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SERVE_SPEED = 590; // px/s initial ball velocity at 720px viewport height
const MAX_SPEED = 940; // px/s cap after repeated paddle returns
const MAGNUS_CURVE = 240; // vertical acceleration per unit spin
const AI_SPEED = 450; // px/s paddle vertical tracking cap
const FLASH_DURATION = 1.05; // seconds the court flash lasts after a score
const WARMUP_SECONDS = 2.6; // seconds simulated before the first frame
const TRAIL_MAX = 24;
// ---------------------------------------------------------------------------------------------

const page = document.querySelector('.page');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const STEP = 1 / 60;

let seed = 4021;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

let width = 1280;
let height = 720;
let scale = 1;
const court = { x: 64, y: 150, w: 1152, h: 520 };

const left = { x: 0, y: 0, vy: 0, h: 104, w: 14, score: 0, squash: 0, error: 0 };
const right = { x: 0, y: 0, vy: 0, h: 104, w: 14, score: 0, squash: 0, error: 0 };
const ball = { x: 0, y: 0, vx: 0, vy: 0, r: 9, spin: 0, speed: SERVE_SPEED };
const trail = [];
const sparks = [];
let rallyCount = 0;
let flash = { side: 0, timer: 0 }; // side: -1 left scored, +1 right scored
let fontsReady = false;

document.fonts.load('300 120px "Mona Sans Var"').then(() => {
  fontsReady = true;
});

function serve(direction) {
  ball.x = court.x + court.w * 0.5;
  ball.y = court.y + court.h * (0.3 + rand() * 0.4);
  ball.speed = SERVE_SPEED * scale;
  const angle = (rand() - 0.5) * 0.68;
  ball.vx = Math.cos(angle) * ball.speed * direction;
  ball.vy = Math.sin(angle) * ball.speed;
  ball.spin = (rand() - 0.5) * 1.4;
  trail.length = 0;
  rallyCount = 0;
  left.error = (rand() - 0.5) * left.h * 0.72;
  right.error = (rand() - 0.5) * right.h * 0.72;
}

function emitSparks(x, y, dirX, color) {
  for (let i = 0; i < 12; i++) {
    const angle = (rand() - 0.5) * 1.9 + (dirX > 0 ? 0 : Math.PI);
    const spd = (110 + rand() * 260) * scale;
    sparks.push({
      x,
      y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      r: (2.2 + rand() * 2.8) * scale,
      life: 1,
      color,
    });
  }
}

function updatePaddle(pad, incoming, dt) {
  const center = court.y + court.h * 0.5;
  // Slightly miss after a few high-speed rallies so score flashes fire naturally.
  const fatigue = rallyCount >= 3 ? 1.55 : 0.72;
  const targetY = incoming ? ball.y + pad.error * fatigue : center + (ball.y - center) * 0.25;
  const maxMove = AI_SPEED * scale * dt;
  const delta = Math.max(-maxMove, Math.min(maxMove, targetY - pad.y));
  pad.vy = delta / dt;
  pad.y += delta;
  const minY = court.y + pad.h * 0.5 + 10 * scale;
  const maxY = court.y + court.h - pad.h * 0.5 - 10 * scale;
  pad.y = Math.max(minY, Math.min(maxY, pad.y));
  pad.squash *= Math.pow(0.02, dt);
}

function step(dt) {
  updatePaddle(left, ball.vx < 0, dt);
  updatePaddle(right, ball.vx > 0, dt);

  // Magnus curve from active spin.
  ball.vy += ball.spin * MAGNUS_CURVE * scale * dt;
  ball.spin *= Math.pow(0.75, dt);

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Top & bottom court boundaries.
  if (ball.y - ball.r < court.y) {
    ball.y = court.y + ball.r;
    ball.vy = Math.abs(ball.vy);
    ball.spin *= -0.7;
    emitSparks(ball.x, court.y, Math.sign(ball.vx), '#161513');
  } else if (ball.y + ball.r > court.y + court.h) {
    ball.y = court.y + court.h - ball.r;
    ball.vy = -Math.abs(ball.vy);
    ball.spin *= -0.7;
    emitSparks(ball.x, court.y + court.h, Math.sign(ball.vx), '#161513');
  }

  // Left paddle bounce.
  const lEdge = left.x + left.w * 0.5;
  if (
    ball.vx < 0 &&
    ball.x - ball.r <= lEdge &&
    ball.x + ball.r >= left.x - left.w * 0.5 &&
    Math.abs(ball.y - left.y) <= left.h * 0.5 + ball.r
  ) {
    const rel = Math.max(-1, Math.min(1, (ball.y - left.y) / (left.h * 0.5)));
    const angle = rel * 0.92;
    ball.speed = Math.min(MAX_SPEED * scale, ball.speed * 1.07);
    ball.vx = Math.cos(angle) * ball.speed;
    ball.vy = Math.sin(angle) * ball.speed;
    ball.spin = Math.max(-2.6, Math.min(2.6, (left.vy / (AI_SPEED * scale)) * 2.1 + rel * 0.8));
    ball.x = lEdge + ball.r;
    left.squash = 1;
    rallyCount++;
    right.error = (rand() - 0.5) * right.h * (rallyCount >= 3 ? 1.45 : 0.72);
    emitSparks(lEdge, ball.y, 1, '#dc451e');
  }

  // Right paddle bounce.
  const rEdge = right.x - right.w * 0.5;
  if (
    ball.vx > 0 &&
    ball.x + ball.r >= rEdge &&
    ball.x - ball.r <= right.x + right.w * 0.5 &&
    Math.abs(ball.y - right.y) <= right.h * 0.5 + ball.r
  ) {
    const rel = Math.max(-1, Math.min(1, (ball.y - right.y) / (right.h * 0.5)));
    const angle = rel * 0.92;
    ball.speed = Math.min(MAX_SPEED * scale, ball.speed * 1.07);
    ball.vx = -Math.cos(angle) * ball.speed;
    ball.vy = Math.sin(angle) * ball.speed;
    ball.spin = Math.max(-2.6, Math.min(2.6, (right.vy / (AI_SPEED * scale)) * 2.1 + rel * 0.8));
    ball.x = rEdge - ball.r;
    right.squash = 1;
    rallyCount++;
    left.error = (rand() - 0.5) * left.h * (rallyCount >= 3 ? 1.45 : 0.72);
    emitSparks(rEdge, ball.y, -1, '#1d4ed8');
  }

  // Score check.
  if (ball.x + ball.r < court.x) {
    right.score = (right.score + 1) % 99;
    flash = { side: 1, timer: FLASH_DURATION };
    serve(-1);
  } else if (ball.x - ball.r > court.x + court.w) {
    left.score = (left.score + 1) % 99;
    flash = { side: -1, timer: FLASH_DURATION };
    serve(1);
  }

  if (flash.timer > 0) flash.timer = Math.max(0, flash.timer - dt);

  trail.push({ x: ball.x, y: ball.y, spin: ball.spin });
  if (trail.length > TRAIL_MAX) trail.shift();

  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vx *= Math.pow(0.18, dt);
    s.vy *= Math.pow(0.18, dt);
    s.life -= dt * 2.2;
    if (s.life <= 0) sparks.splice(i, 1);
  }
}

function layout() {
  width = Math.max(1, page.clientWidth);
  height = Math.max(1, page.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.max(0.65, Math.min(1.25, Math.min(width / 1280, height / 720)));

  const padX = Math.round(width * 0.05);
  court.x = padX;
  court.y = Math.round(height * 0.21);
  court.w = width - padX * 2;
  court.h = height - court.y - Math.round(height * 0.065);

  left.w = Math.round(13 * scale);
  left.h = Math.round(102 * scale);
  left.x = court.x + Math.round(34 * scale);
  left.y = court.y + court.h * 0.5;
  left.score = 4;

  right.w = left.w;
  right.h = left.h;
  right.x = court.x + court.w - Math.round(34 * scale);
  right.y = court.y + court.h * 0.5;
  right.score = 3;

  ball.r = Math.max(7, Math.round(9 * scale));

  seed = 4021;
  sparks.length = 0;
  flash = { side: 0, timer: 0 };
  serve(1);
  const steps = Math.round(WARMUP_SECONDS / STEP);
  for (let i = 0; i < steps; i++) step(STEP);
}

function draw() {
  ctx.fillStyle = '#f3efe7';
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(court.x, court.y, court.w, court.h, 16 * scale);
  ctx.fillStyle = '#ece6da';
  ctx.fill();
  ctx.strokeStyle = 'rgba(22, 21, 19, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.clip();

  // Score flash wash across the scoring half.
  if (flash.timer > 0) {
    const t = flash.timer / FLASH_DURATION;
    const fx = flash.side < 0 ? court.x : court.x + court.w * 0.5;
    ctx.fillStyle = flash.side < 0 ? `rgba(220, 69, 30, ${t * 0.24})` : `rgba(29, 78, 216, ${t * 0.22})`;
    ctx.fillRect(fx, court.y, court.w * 0.5, court.h);
  }

  // Court baseline and center circle geometry.
  const midX = court.x + court.w * 0.5;
  const midY = court.y + court.h * 0.5;
  ctx.strokeStyle = 'rgba(22, 21, 19, 0.12)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(midX, midY, Math.round(78 * scale), 0, Math.PI * 2);
  ctx.stroke();

  ctx.save();
  ctx.setLineDash([8 * scale, 10 * scale]);
  ctx.strokeStyle = 'rgba(22, 21, 19, 0.24)';
  ctx.beginPath();
  ctx.moveTo(midX, court.y + 18 * scale);
  ctx.lineTo(midX, court.y + court.h - 18 * scale);
  ctx.stroke();
  ctx.restore();

  // Oversized editorial score numerals in court background.
  const scoreFont = Math.round(132 * scale);
  ctx.font = `300 ${scoreFont}px ${fontsReady ? '"Mona Sans Var"' : 'sans-serif'}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'right';
  ctx.fillStyle = flash.timer > 0 && flash.side < 0 ? 'rgba(220, 69, 30, 0.42)' : 'rgba(22, 21, 19, 0.09)';
  ctx.fillText(String(left.score).padStart(2, '0'), midX - 42 * scale, midY + 4 * scale);

  ctx.textAlign = 'left';
  ctx.fillStyle = flash.timer > 0 && flash.side > 0 ? 'rgba(29, 78, 216, 0.42)' : 'rgba(22, 21, 19, 0.09)';
  ctx.fillText(String(right.score).padStart(2, '0'), midX + 42 * scale, midY + 4 * scale);

  // Spin & rally status strip at bottom of court.
  ctx.font = `500 ${Math.round(11 * scale)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(22, 21, 19, 0.55)';
  ctx.textAlign = 'left';
  ctx.fillText(`RALLY ${String(rallyCount).padStart(2, '0')}`, court.x + 24 * scale, court.y + court.h - 16 * scale);
  ctx.textAlign = 'right';
  const spinLabel = `${ball.spin >= 0 ? '+' : ''}${ball.spin.toFixed(2)} RAD/S SPIN`;
  ctx.fillText(spinLabel, court.x + court.w - 24 * scale, court.y + court.h - 16 * scale);

  // Curved ribbon trail colored by spin intensity.
  if (trail.length > 2) {
    for (let i = 1; i < trail.length; i++) {
      const a = trail[i - 1];
      const b = trail[i];
      const t = i / trail.length;
      ctx.strokeStyle = Math.abs(b.spin) > 0.85 ? `rgba(220, 69, 30, ${t * 0.55})` : `rgba(22, 21, 19, ${t * 0.35})`;
      ctx.lineWidth = ball.r * 1.45 * t;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }

  // Impact sparks.
  for (let i = 0; i < sparks.length; i++) {
    const s = sparks[i];
    ctx.globalAlpha = Math.max(0, s.life);
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Paddles with impact squash/stretch.
  const drawPaddle = (pad, color) => {
    const sx = 1 - pad.squash * 0.28;
    const sy = 1 + pad.squash * 0.16;
    const pw = pad.w * sx;
    const ph = pad.h * sy;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(pad.x - pw * 0.5, pad.y - ph * 0.5, pw, ph, 6 * scale);
    ctx.fill();
  };
  drawPaddle(left, '#161513');
  drawPaddle(right, '#1d4ed8');

  // Ball with subtle spin indicator ring.
  ctx.fillStyle = '#dc451e';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.lineWidth = 1.6 * scale;
  const spinArc = performance.now() * 0.012 * (ball.spin || 0.6);
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ball.r * 0.58, spinArc, spinArc + Math.PI * 0.9);
  ctx.stroke();

  ctx.restore();
}

new ResizeObserver(layout).observe(page);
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
