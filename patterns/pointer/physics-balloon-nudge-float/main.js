/**
 * Balloon nudge float.
 *
 * Every balloon is a buoyant body: constant lift against drag, a lateral sway, and a squash
 * spring that fires when the pointer sweeps through it. Collisions push the balloon away
 * along the contact normal with an impulse scaled by pointer speed, so a gentle brush
 * deflects and a fast sweep bounces. Balloons that leave the top re-enter from below.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 10; // balloons aloft
const BUOYANCY = 30; // upward acceleration, px/s²
const DRAG = 0.55; // velocity lost per second (horizontal), 0.28 vertical
const SWAY = 16; // sideways breeze force, px/s²
const NUDGE_RADIUS = 46; // pointer reach beyond the balloon's rim, px
const NUDGE_PUSH = 520; // base bounce impulse, px/s
const NUDGE_FROM_SPEED = 0.5; // extra impulse per px/s of pointer speed
const SQUASH_STIFF = 150; // squash spring stiffness
const SQUASH_DAMP = 9; // squash spring damping
const MAX_RISE = 150; // terminal rise speed, px/s
// ----------------------------------------------------------------------------------------------

const PALETTE = [
  { main: [255, 122, 102], deep: [214, 74, 62] },
  { main: [255, 196, 94], deep: [219, 146, 42] },
  { main: [94, 200, 184], deep: [46, 148, 134] },
  { main: [179, 157, 219], deep: [128, 104, 176] },
  { main: [122, 179, 255], deep: [66, 128, 212] },
  { main: [242, 138, 181], deep: [198, 84, 136] },
];

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const aloftOut = document.querySelector('[data-aloft]');
const nudgesOut = document.querySelector('[data-nudges]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
const balloons = [];
let nudges = 0;
const pointer = { x: -9999, y: -9999, vx: 0, vy: 0, lastT: 0 };

function spawn(initial) {
  const r = 42 + Math.random() * 64;
  return {
    x: Math.random() * W,
    y: initial ? Math.random() * H : H + r * 2,
    vx: 0,
    vy: -30 - Math.random() * 40,
    r,
    color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
    phase: Math.random() * Math.PI * 2,
    squash: 0,
    squashV: 0,
    cooldown: 0,
  };
}

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function ensurePopulation() {
  while (balloons.length < COUNT) balloons.push(spawn(true));
}

function step(dt, t) {
  for (const b of balloons) {
    b.vy -= BUOYANCY * dt;
    if (b.vy < -MAX_RISE) b.vy = -MAX_RISE;
    b.vx += Math.sin(t * 0.6 + b.phase) * SWAY * dt;
    b.vx *= Math.exp(-DRAG * dt);
    b.vy *= Math.exp(-0.28 * dt);

    if (b.x < b.r) b.vx += (b.r - b.x) * 6 * dt;
    if (b.x > W - b.r) b.vx -= (b.x - (W - b.r)) * 6 * dt;

    if (pointer.x > -9000) {
      const dx = b.x - pointer.x;
      const dy = b.y - pointer.y;
      const reach = b.r + NUDGE_RADIUS;
      const d = Math.hypot(dx, dy);
      if (d < reach) {
        const f = 1 - d / reach;
        const nx = d > 0.5 ? dx / d : 0.7;
        const ny = d > 0.5 ? dy / d : -0.7;
        const speed = Math.hypot(pointer.vx, pointer.vy);
        const push = (NUDGE_PUSH + Math.min(2400, speed) * NUDGE_FROM_SPEED) * f;
        b.vx += nx * push * dt * 2.4 + pointer.vx * 0.16 * f;
        b.vy += ny * push * dt * 2.4 + pointer.vy * 0.16 * f;
        b.squashV -= f * 5;
        b.cooldown -= dt;
        if (b.cooldown <= 0 && f > 0.3) {
          nudges++;
          b.cooldown = 0.4;
        }
      }
    }

    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.y < -b.r * 2.2) {
      Object.assign(b, spawn(false));
    }
    const sv = -SQUASH_STIFF * b.squash - SQUASH_DAMP * b.squashV;
    b.squashV += sv * dt;
    b.squash = Math.max(-0.45, Math.min(0.45, b.squash + b.squashV * dt));
  }
}

function draw(t) {
  ctx.clearRect(0, 0, W, H);
  for (const b of balloons) {
    const tilt = Math.max(-0.22, Math.min(0.22, b.vx * 0.0004)) + Math.sin(t * 0.8 + b.phase) * 0.04;
    const sx = 1 + b.squash;
    const sy = 1 - b.squash * 0.7;
    const [mr, mg, mb] = b.color.main;
    const [dr2, dg2, db2] = b.color.deep;

    // String trailing the knot, swaying with motion.
    const knotX = b.x;
    const knotY = b.y + b.r * 1.04;
    const len = b.r * 2.4;
    ctx.strokeStyle = 'rgba(90, 74, 60, 0.5)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(knotX, knotY);
    ctx.quadraticCurveTo(
      knotX + Math.sin(t * 1.3 + b.phase) * 9 - b.vx * 0.1,
      knotY + len * 0.55,
      knotX - b.vx * 0.16 + Math.sin(t * 1.1 + b.phase) * 5,
      knotY + len,
    );
    ctx.stroke();

    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(tilt);
    ctx.scale(sx, sy);

    // Translucent body.
    const body = ctx.createRadialGradient(-b.r * 0.28, -b.r * 0.38, b.r * 0.12, 0, 0, b.r * 1.05);
    body.addColorStop(0, `rgba(${Math.min(255, mr + 90)},${Math.min(255, mg + 90)},${Math.min(255, mb + 80)},0.9)`);
    body.addColorStop(0.62, `rgba(${mr},${mg},${mb},0.62)`);
    body.addColorStop(1, `rgba(${dr2},${dg2},${db2},0.6)`);
    ctx.globalAlpha = 0.86;
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(0, 0, b.r * 0.84, b.r, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Rim and sheen.
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, b.r * 0.84, b.r, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.beginPath();
    ctx.ellipse(-b.r * 0.3, -b.r * 0.44, b.r * 0.16, b.r * 0.26, -0.6, 0, Math.PI * 2);
    ctx.fill();

    // Knot.
    ctx.fillStyle = `rgb(${dr2},${dg2},${db2})`;
    ctx.beginPath();
    ctx.moveTo(-b.r * 0.09, b.r * 0.98);
    ctx.lineTo(b.r * 0.09, b.r * 0.98);
    ctx.lineTo(0, b.r * 1.14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

let last = performance.now();
let tick = 0;

function frame(now) {
  const t = now / 1000;
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  const decay = Math.exp(-5 * dt);
  pointer.vx *= decay;
  pointer.vy *= decay;
  step(dt, t);
  draw(t);
  tick++;
  if (tick % 14 === 0) {
    aloftOut.textContent = String(balloons.length);
    nudgesOut.textContent = String(nudges);
  }
  requestAnimationFrame(frame);
}

window.addEventListener('pointermove', (event) => {
  const dt = Math.min(0.05, Math.max(0.008, (event.timeStamp - pointer.lastT) / 1000));
  if (pointer.x > -9000) {
    pointer.vx = Math.max(-3200, Math.min(3200, (event.clientX - pointer.x) / dt));
    pointer.vy = Math.max(-3200, Math.min(3200, (event.clientY - pointer.y) / dt));
  }
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.lastT = event.timeStamp;
});

window.addEventListener('resize', () => {
  layout();
  ensurePopulation();
});

layout();
ensurePopulation();
requestAnimationFrame(frame);
