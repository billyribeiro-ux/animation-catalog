/**
 * Walking character: a small two-legged figure that patters along the ground line toward
 * the pointer's x position with alternating stepping legs, a body bob synced to the gait
 * and a puff of dust on each footfall; arrived, it idles with a subtle bob and watches the
 * pointer with its eyes.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_SPEED = 240; // px per second at full stride
const ARRIVE = 7; // distance at which the figure stops walking
const STRIDE = 14; // half-length of one step
const STEP_H = 10; // foot lift height
const STEP_RATE = 0.055; // radians of gait phase per px travelled
const LEG_LEN = 26; // standing leg length
const BODY_W = 30;
const BODY_H = 34;
const GROUND_PAD = 132; // ground line above the bottom edge
const INK = '#26221a';
const ACCENT = '#d97b2f';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let groundY = 0;
const pointer = { x: 0, y: 0, seen: false };
const fig = { x: 0, vx: 0, phase: 0, footfall: 0, facing: -1, blinkAt: 2.2 };
const dust = [];

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  groundY = height - GROUND_PAD;
  if (!pointer.seen) {
    pointer.x = width * 0.5;
    pointer.y = height * 0.5;
  }
  if (!fig.x) fig.x = width * 0.72;
  fig.x = Math.max(40, Math.min(width - 40, fig.x));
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
});

function spawnDust(x, y) {
  for (let i = 0; i < 3; i++) {
    dust.push({
      x: x + (Math.random() - 0.5) * 6,
      y,
      vx: (Math.random() - 0.5) * 90,
      vy: -30 - Math.random() * 50,
      life: 0.5,
    });
  }
}

function update(dt, t) {
  const dx = pointer.x - fig.x;
  const desired = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, dx * 4));
  fig.vx += (desired - fig.vx) * Math.min(1, dt * 8);
  if (Math.abs(dx) <= ARRIVE && Math.abs(fig.vx) < 12) fig.vx *= Math.exp(-dt * 10);
  fig.x = Math.max(40, Math.min(width - 40, fig.x + fig.vx * dt));

  const walking = Math.abs(fig.vx) > 10;
  const targetFacing =
    Math.abs(dx) > 4 ? Math.sign(dx) : Math.abs(fig.vx) > 4 ? Math.sign(fig.vx) : fig.facing;
  fig.facing += (targetFacing - fig.facing) * Math.min(1, dt * 6);

  if (walking) {
    fig.phase += Math.abs(fig.vx) * dt * STEP_RATE;
    const fall = Math.floor(fig.phase / Math.PI);
    if (fall !== fig.footfall) {
      fig.footfall = fall;
      spawnDust(fig.x + (fall % 2 === 0 ? -6 : 6) * (fig.facing >= 0 ? 1 : -1), groundY);
    }
  } else {
    fig.phase *= Math.exp(-dt * 6);
  }
  for (let i = dust.length - 1; i >= 0; i--) {
    const p = dust[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) dust.splice(i, 1);
  }
  if (t > fig.blinkAt + 0.12) fig.blinkAt = t + 1.8 + Math.random() * 2.8;
}

function drawGround() {
  ctx.strokeStyle = 'rgba(38, 34, 26, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.lineTo(width, groundY);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(38, 34, 26, 0.28)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let x = 60; x < width; x += 110) {
    ctx.moveTo(x, groundY);
    ctx.lineTo(x - 4, groundY - 7);
    ctx.moveTo(x, groundY);
    ctx.lineTo(x + 5, groundY - 9);
    ctx.moveTo(x, groundY);
    ctx.lineTo(x + 10, groundY - 5);
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(38, 34, 26, 0.08)';
  ctx.beginPath();
  ctx.ellipse(width * 0.9, groundY, 26, 6, 0, Math.PI, Math.PI * 2);
  ctx.fill();
}

function drawFigure(t) {
  const walking = Math.abs(fig.vx) > 10;
  const bob = walking ? Math.abs(Math.sin(fig.phase)) * 2.6 : Math.sin(t * 2.4) * 1.4;
  const bodyCenterY = groundY - LEG_LEN - BODY_H / 2 - bob + 4;
  const bodyBottom = bodyCenterY + BODY_H / 2;
  const headY = bodyCenterY - BODY_H / 2 - 6;
  const dir = fig.facing >= 0 ? 1 : -1;

  ctx.fillStyle = 'rgba(38, 34, 26, 0.12)';
  ctx.beginPath();
  ctx.ellipse(fig.x, groundY + 4, 22, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  for (const p of dust) {
    ctx.globalAlpha = Math.max(0, p.life) * 0.9;
    ctx.fillStyle = 'rgba(90, 82, 64, 1)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2 * p.life + 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (let leg = 0; leg < 2; leg++) {
    let footX;
    let lift = 0;
    if (walking) {
      const p = fig.phase + leg * Math.PI;
      footX = fig.x + Math.sin(p) * STRIDE * dir;
      lift = Math.max(0, Math.sin(p + Math.PI * 0.5)) * STEP_H * (Math.sin(p) > 0 ? 1 : 0.15);
    } else {
      footX = fig.x + (leg === 0 ? -6 : 6) * dir;
    }
    const hipX = fig.x + (leg === 0 ? -4 : 4);
    const footY = groundY - lift;
    const kneeX = (hipX + footX) / 2 + dir * 4;
    const kneeY = (bodyBottom + footY) / 2;
    ctx.beginPath();
    ctx.moveTo(hipX, bodyBottom - 4);
    ctx.lineTo(kneeX, kneeY);
    ctx.lineTo(footX, footY - 2);
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(footX + dir * 2, footY - 2, 5, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.roundRect(fig.x - BODY_W / 2, bodyCenterY - BODY_H / 2, BODY_W, BODY_H, 10);
  ctx.fill();
  ctx.fillStyle = ACCENT;
  ctx.beginPath();
  ctx.ellipse(fig.x, bodyCenterY - BODY_H / 2 + 3, 13, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  const headX = fig.x + dir * 3;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(headX, headY, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(headX, headY - 10);
  ctx.quadraticCurveTo(headX + dir * 3, headY - 19, headX + dir * 6, headY - 21);
  ctx.stroke();
  ctx.fillStyle = ACCENT;
  ctx.beginPath();
  ctx.arc(headX + dir * 6, headY - 21, 2, 0, Math.PI * 2);
  ctx.fill();

  const gx = Math.max(-2, Math.min(2, (pointer.x - headX) * 0.02));
  const gy = Math.max(-1.5, Math.min(2, (pointer.y - headY) * 0.02));
  const blinking = t < fig.blinkAt + 0.12;
  for (const side of [-1, 1]) {
    const ex = headX + side * 3.6 + gx * 0.5;
    const ey = headY - 2 + gy * 0.5;
    if (blinking) {
      ctx.strokeStyle = '#f4f0e5';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(ex - 1.8, ey);
      ctx.lineTo(ex + 1.8, ey);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#f4f0e5';
      ctx.beginPath();
      ctx.arc(ex, ey, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(ex + gx * 0.3, ey + gy * 0.3, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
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
  drawGround();
  drawFigure(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
