/**
 * Butterfly: a monarch chases the cursor on meandering flight paths with fast-flapping
 * wings and a fading dotted wake. When the pointer settles, it glides to a perch beside
 * the pointer, folds its wings closed over about a second and rests with a small breathing
 * sway — until the cursor moves again and it takes off.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IDLE_MS = 600; // pointer stillness before the butterfly lands
const PERCH_DX = 42; // perch offset right of the pointer
const PERCH_DY = -38; // perch offset above the pointer
const FLAP_FLY = 13; // radians per second of wing phase in flight
const CHASE = 3.2; // spring stiffness chasing the wander target
const CHASE_DAMP = 2.4; // spring damping in flight
const SETTLE = 5; // stiffness gliding onto the perch
const SETTLE_DAMP = 6; // damping on approach
const FOLD_TIME = 0.9; // seconds to fold the wings closed
const SIZE = 1.6; // overall scale of the butterfly drawing
const WANDER = 64; // radius of the meander around the cursor, in px
const ACCENT = '#c95f28';
const ACCENT_DARK = '#8f3d16';
const INK = '#33281c';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
const pointer = { x: 0, y: 0, seen: false, at: 0 };
const bf = { x: 0, y: 0, vx: 0, vy: 0, heading: -0.6, flap: 0, flapSpeed: 13, fold: 0, mode: 'fly' };
const trail = [];

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!pointer.seen) {
    pointer.x = width * 0.56;
    pointer.y = height * 0.5;
  }
  if (!bf.x) {
    bf.x = pointer.x - 120;
    bf.y = pointer.y - 90;
  }
}
new ResizeObserver(resize).observe(stage);
resize();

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
});

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function update(dt, t) {
  const idle = performance.now() - pointer.at > IDLE_MS;
  const perchX = pointer.x + PERCH_DX;
  const perchY = pointer.y + PERCH_DY;

  if (bf.mode === 'fly') {
    const tx = pointer.x + Math.sin(t * 1.1) * WANDER + Math.sin(t * 0.53) * WANDER * 0.6;
    const ty = pointer.y + Math.cos(t * 1.6) * WANDER * 0.75 + Math.sin(t * 0.71) * WANDER * 0.5;
    bf.vx += ((tx - bf.x) * CHASE - bf.vx * CHASE_DAMP) * dt;
    bf.vy += ((ty - bf.y) * CHASE - bf.vy * CHASE_DAMP) * dt;
    bf.flapSpeed += (FLAP_FLY - bf.flapSpeed) * Math.min(1, dt * 6);
    bf.fold = Math.max(0, bf.fold - dt * 1.4);
    if (idle) bf.mode = 'settle';
  } else if (bf.mode === 'settle') {
    bf.vx += ((perchX - bf.x) * SETTLE - bf.vx * SETTLE_DAMP) * dt;
    bf.vy += ((perchY - bf.y) * SETTLE - bf.vy * SETTLE_DAMP) * dt;
    bf.flapSpeed += (4 - bf.flapSpeed) * Math.min(1, dt * 4);
    bf.fold = Math.max(0, bf.fold - dt * 0.8);
    const d = Math.hypot(perchX - bf.x, perchY - bf.y);
    if (d < 3 && Math.hypot(bf.vx, bf.vy) < 14) bf.mode = 'rest';
    if (!idle) bf.mode = 'fly';
  } else {
    bf.x += (perchX - bf.x) * Math.min(1, dt * 8);
    bf.y += (perchY - bf.y) * Math.min(1, dt * 8);
    bf.vx = 0;
    bf.vy = 0;
    bf.fold = Math.min(1, bf.fold + dt / FOLD_TIME);
    bf.flapSpeed += (1.2 - bf.flapSpeed) * Math.min(1, dt * 3);
    if (!idle) {
      bf.mode = 'fly';
      bf.vy = -70;
    }
  }

  bf.x = Math.max(10, Math.min(width - 10, bf.x + bf.vx * dt));
  bf.y = Math.max(10, Math.min(height - 10, bf.y + bf.vy * dt));
  bf.flap += bf.flapSpeed * dt;
  const speed = Math.hypot(bf.vx, bf.vy);
  if (speed > 16) {
    bf.heading += wrapAngle(Math.atan2(bf.vy, bf.vx) - bf.heading) * Math.min(1, dt * 7);
    trail.push({ x: bf.x, y: bf.y, life: 1 });
    if (trail.length > 26) trail.shift();
  }
  for (let i = trail.length - 1; i >= 0; i--) {
    trail[i].life -= dt * 0.55;
    if (trail[i].life <= 0) trail.splice(i, 1);
  }
}

function drawFlora() {
  ctx.strokeStyle = 'rgba(51, 40, 28, 0.3)';
  ctx.lineWidth = 2;
  const bx = width * 0.86;
  const by = height * 0.24;
  ctx.beginPath();
  ctx.moveTo(bx + 60, by - 70);
  ctx.quadraticCurveTo(bx + 10, by - 10, bx, by + 60);
  ctx.stroke();
  for (const [dx, dy, ex, ey, cx, cy] of [
    [-4, 10, -34, 2, -18, -12],
    [2, 30, 26, 26, 18, 8],
    [-2, 48, -30, 54, -20, 34],
  ]) {
    ctx.beginPath();
    ctx.moveTo(bx + dx, by + dy);
    ctx.quadraticCurveTo(bx + cx, by + cy, bx + ex, by + ey);
    ctx.stroke();
  }
}

function drawButterfly(t) {
  for (const p of trail) {
    ctx.globalAlpha = Math.max(0, p.life) * 0.45;
    ctx.fillStyle = ACCENT;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (bf.mode === 'rest') {
    ctx.fillStyle = 'rgba(51, 40, 28, 0.1)';
    ctx.beginPath();
    ctx.ellipse(bf.x + 2, bf.y + 15 * SIZE, 16, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const eased = bf.fold * bf.fold * (3 - 2 * bf.fold);
  const flying = bf.mode !== 'rest';
  const s = flying
    ? 0.16 + 0.84 * (0.5 + 0.5 * Math.sin(bf.flap))
    : 1 - 0.9 * eased + 0.02 * Math.sin(t * 2.2);
  const speed = Math.hypot(bf.vx, bf.vy);
  const tilt = Math.max(-0.45, Math.min(0.45, bf.vx * 0.002));

  ctx.save();
  ctx.translate(bf.x, bf.y);
  ctx.rotate(bf.heading + Math.PI / 2 + tilt);
  ctx.scale(SIZE, SIZE);

  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(0, 2, 2.6, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -8, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 1.5, -10);
    ctx.quadraticCurveTo(side * 4, -16, side * 6, -18);
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(side * 6, -18, 1, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const side of [-1, 1]) {
    ctx.fillStyle = ACCENT;
    ctx.strokeStyle = ACCENT_DARK;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(side * 2.5, -4);
    ctx.bezierCurveTo(side * 20 * s, -20, side * 30 * s, -12, side * 25 * s, -2);
    ctx.bezierCurveTo(side * 18 * s, 2, side * 8 * s, 2, side * 2.5, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = ACCENT_DARK;
    ctx.beginPath();
    ctx.moveTo(side * 2, 2);
    ctx.bezierCurveTo(side * 17 * s, 5, side * 21 * s, 13, side * 12 * s, 15);
    ctx.bezierCurveTo(side * 7 * s, 16, side * 3.5 * s, 10, side * 1.5, 6);
    ctx.closePath();
    ctx.fill();

    if (s > 0.35) {
      ctx.fillStyle = 'rgba(243, 238, 225, 0.85)';
      ctx.beginPath();
      ctx.arc(side * 17 * s, -9, 1.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(side * 21 * s, -3, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  if (flying && speed > 60) {
    ctx.strokeStyle = 'rgba(51, 40, 28, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    const mx = bf.x - bf.vx * 0.06;
    const my = bf.y - bf.vy * 0.06;
    ctx.moveTo(mx - 3, my);
    ctx.quadraticCurveTo(mx, my + 4, mx + 3, my);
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
  drawFlora();
  drawButterfly(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
