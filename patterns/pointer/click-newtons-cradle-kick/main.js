/**
 * Newton's cradle. A click strikes an end ball; equal-mass elastic swaps hand the momentum
 * across the touching row, so the far ball swings out while the row stays still, and the
 * pulse keeps travelling back and forth until friction stills it.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BALL_COUNT = 5;
const BALL_R = 33; // px, ball radius
const STRING_LEN = 235; // px, rail to ball centre
const GRAVITY = 3200; // px/s², sets the ~1.7 s swing period
const DAMPING = 0.06; // per-second angular friction
const KICK_ANGLE = 0.62; // rad the struck ball would rise to
const CONTACT_GAP = 2; // px between neighbours at rest
const IMPACT_TTL = 0.4; // seconds an impact flash lives
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-cradle]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let cx = 0;
let railY = 0;
let floorY = 0;
let spanHalf = 0;
const PITCH = 2 * BALL_R + CONTACT_GAP;
const th = new Array(BALL_COUNT).fill(0);
const om = new Array(BALL_COUNT).fill(0);
const impacts = [];

const restX = (i) => cx + (i - (BALL_COUNT - 1) / 2) * PITCH;
const kickOmega = () => Math.sqrt(2 * (GRAVITY / STRING_LEN) * (1 - Math.cos(KICK_ANGLE)));

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cx = width * 0.5;
  railY = height * 0.24;
  floorY = height * 0.84;
  spanHalf = (BALL_COUNT * PITCH) / 2;
}

function kick(side) {
  const w = kickOmega();
  if (side < 0) om[0] = w;
  else om[BALL_COUNT - 1] = -w;
}

function step(dt, now) {
  for (let i = 0; i < BALL_COUNT; i++) {
    om[i] += -(GRAVITY / STRING_LEN) * Math.sin(th[i]) * dt;
    om[i] *= Math.exp(-DAMPING * dt);
    th[i] += om[i] * dt;
  }
  // Equal-mass elastic transfer between touching, approaching neighbours.
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < BALL_COUNT - 1; i++) {
      const separation = Math.sin(th[i + 1]) - Math.sin(th[i]);
      if (separation <= 0.003 && om[i] - om[i + 1] > 0.02) {
        const vi = om[i];
        const vj = om[i + 1];
        om[i] = vj * 0.998;
        om[i + 1] = vi * 0.998;
        if (Math.abs(vi - vj) > 0.3) {
          impacts.push({ x: restX(i) + PITCH / 2, y: railY + STRING_LEN, born: now });
          if (impacts.length > 8) impacts.shift();
        }
      }
    }
  }
  let moving = false;
  for (let i = 0; i < BALL_COUNT; i++) {
    if (Math.abs(om[i]) > 0.012 || Math.abs(th[i]) > 0.002) moving = true;
  }
  if (!moving) {
    for (let i = 0; i < BALL_COUNT; i++) {
      th[i] = 0;
      om[i] = 0;
    }
  }
}

function roundRectPath(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function draw(now) {
  ctx.clearRect(0, 0, width, height);
  const railHalf = spanHalf + 74;

  // Wooden frame: rail, posts, feet.
  ctx.fillStyle = '#4a3b26';
  roundRectPath(cx - railHalf, railY - 16, railHalf * 2, 12, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 240, 205, 0.28)';
  ctx.fillRect(cx - railHalf + 4, railY - 14, railHalf * 2 - 8, 2);
  ctx.fillStyle = '#3c2f1e';
  roundRectPath(cx - railHalf + 10, railY - 4, 13, floorY - railY + 12, 3);
  ctx.fill();
  roundRectPath(cx + railHalf - 23, railY - 4, 13, floorY - railY + 12, 3);
  ctx.fill();
  roundRectPath(cx - railHalf - 4, floorY + 8, 41, 10, 4);
  ctx.fill();
  roundRectPath(cx + railHalf - 37, floorY + 8, 41, 10, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(70, 58, 36, 0.16)';
  ctx.fillRect(cx - railHalf - 30, floorY + 20, (railHalf + 30) * 2, 2);

  // Balls on V-strings.
  for (let i = 0; i < BALL_COUNT; i++) {
    const rx = restX(i);
    const bx = rx + Math.sin(th[i]) * STRING_LEN;
    const by = railY + Math.cos(th[i]) * STRING_LEN;

    ctx.fillStyle = 'rgba(74, 60, 34, 0.15)';
    ctx.beginPath();
    ctx.ellipse(bx, floorY + 22, BALL_R * 1.1, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(96, 84, 60, 0.8)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(rx - 24, railY - 4);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(rx + 24, railY - 4);
    ctx.lineTo(bx, by);
    ctx.stroke();

    const grad = ctx.createRadialGradient(bx - BALL_R * 0.35, by - BALL_R * 0.45, BALL_R * 0.12, bx, by, BALL_R);
    grad.addColorStop(0, '#fcfaf2');
    grad.addColorStop(0.55, '#d3ccb9');
    grad.addColorStop(1, '#8f8672');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(bx, by, BALL_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 46, 28, 0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 252, 0.85)';
    ctx.beginPath();
    ctx.arc(bx - BALL_R * 0.32, by - BALL_R * 0.42, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Impact flashes where the pulse crosses.
  for (let i = impacts.length - 1; i >= 0; i--) {
    const p = (now - impacts[i].born) / IMPACT_TTL;
    if (p >= 1) {
      impacts.splice(i, 1);
      continue;
    }
    ctx.strokeStyle = `rgba(190, 138, 44, ${0.85 * (1 - p)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(impacts[i].x, impacts[i].y, 8 + 30 * p, 0, Math.PI * 2);
    ctx.stroke();
  }
}

hero.addEventListener('pointerdown', (e) => {
  let moving = false;
  for (let i = 0; i < BALL_COUNT; i++) {
    if (Math.abs(om[i]) > 0.05 || Math.abs(th[i]) > 0.01) moving = true;
  }
  if (moving) return;
  const dx = e.clientX - hero.getBoundingClientRect().left - cx;
  kick(dx > 40 ? 1 : -1);
});

window.addEventListener('resize', layout);
layout();

let last = performance.now();
function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.033, (nowMs - last) / 1000);
  last = nowMs;
  step(dt * 0.5, now);
  step(dt * 0.5, now);
  draw(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
