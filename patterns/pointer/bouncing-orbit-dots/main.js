/**
 * Bouncing orbit dots: six colored micro-dots orbit the pointer at staggered phase angles,
 * expanding outward through an underdamped spring whenever the pointer accelerates.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DOT_COLORS = ['#ef4b2f', '#2b58f2', '#f0ae16', '#17a568', '#d83a88', '#11a2c4'];
const BASE_RADIUS = 42; // resting orbital radius in px
const MAX_EXPAND = 82; // extra radial expansion in px at peak acceleration
const ORBIT_SPEED = 2.6; // base angular speed in radians per second
const SPRING_STIFFNESS = 72; // harmonic spring stiffness for radial bounce
const SPRING_DAMPING = 4.6; // underdamped decay allowing lively elastic overshoot
const FOLLOW_SPEED = 11; // pointer center tracking rate
const IMPULSE_DECAY = 1.35; // rate at which acceleration boost relaxes back to rest
const TRAIL_LENGTH = 18; // tail samples retained per satellite
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const radiusEl = document.querySelector('[data-radius]');
const impulseEl = document.querySelector('[data-impulse]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;

const pointer = {
  x: 0,
  y: 0,
  tx: 0,
  ty: 0,
  lastRawX: 0,
  lastRawY: 0,
  hasMoved: false,
  impulse: 0,
  spinAngle: 0,
};

const dots = DOT_COLORS.map((color, index) => ({
  color,
  phase: (index / DOT_COLORS.length) * Math.PI * 2,
  stagger: 0.72 + (index % 3) * 0.18,
  size: 7.5 + (index % 2) * 2,
  r: BASE_RADIUS,
  vr: 0,
  trail: [],
}));

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!pointer.hasMoved) {
    pointer.x = pointer.tx = width * 0.68;
    pointer.y = pointer.ty = height * 0.44;
  }
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;

  if (!pointer.hasMoved) {
    pointer.lastRawX = x;
    pointer.lastRawY = y;
    pointer.hasMoved = true;
    pointer.impulse = 0.85;
  } else {
    const step = Math.hypot(x - pointer.lastRawX, y - pointer.lastRawY);
    pointer.lastRawX = x;
    pointer.lastRawY = y;
    // Inject strong radial impulse proportional to pointer travel & acceleration.
    pointer.impulse = Math.min(1.25, pointer.impulse + Math.min(0.65, step / 95));
  }

  pointer.tx = x;
  pointer.ty = y;
});

stage.addEventListener('pointerleave', () => {
  pointer.tx = width * 0.68;
  pointer.ty = height * 0.44;
});

new ResizeObserver(resize).observe(stage);
resize();

// Seed subtle initial trails so Frame 0 immediately reads as an active orbit.
for (let k = 0; k < TRAIL_LENGTH; k++) {
  const angOffset = -((TRAIL_LENGTH - k) * 0.09);
  for (let i = 0; i < dots.length; i++) {
    const d = dots[i];
    const ang = d.phase + angOffset;
    d.trail.push({
      x: pointer.x + Math.cos(ang) * BASE_RADIUS,
      y: pointer.y + Math.sin(ang) * BASE_RADIUS,
    });
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const time = now / 1000;

  const followK = 1 - Math.exp(-FOLLOW_SPEED * dt);
  const prevX = pointer.x;
  const prevY = pointer.y;
  pointer.x += (pointer.tx - pointer.x) * followK;
  pointer.y += (pointer.ty - pointer.y) * followK;

  // Center motion itself also sustains outward centrifugal expansion during smooth glide.
  const centerSpeed = Math.hypot(pointer.x - prevX, pointer.y - prevY) / Math.max(0.008, dt);
  if (centerSpeed > 40) {
    pointer.impulse = Math.min(1.25, Math.max(pointer.impulse, Math.min(1.1, centerSpeed / 420)));
  }

  pointer.impulse *= Math.exp(-IMPULSE_DECAY * dt);
  pointer.spinAngle += (ORBIT_SPEED + pointer.impulse * 2.4) * dt;

  // Sub-step harmonic spring physics for stable bounce at any frame rate.
  const steps = Math.max(1, Math.min(5, Math.ceil(dt / 0.018)));
  const sdt = dt / steps;
  let avgRadius = 0;

  for (let i = 0; i < dots.length; i++) {
    const d = dots[i];
    const wobble = Math.sin(time * 3.4 + d.phase * 2) * (5 + pointer.impulse * 12);
    const targetR = BASE_RADIUS + MAX_EXPAND * Math.min(1.15, pointer.impulse * d.stagger) + wobble;

    for (let s = 0; s < steps; s++) {
      const accel = (targetR - d.r) * SPRING_STIFFNESS - d.vr * SPRING_DAMPING;
      d.vr += accel * sdt;
      d.r += d.vr * sdt;
    }
    avgRadius += d.r;

    const angle = pointer.spinAngle + d.phase + Math.sin(time * 2.2 + i) * 0.14;
    const x = pointer.x + Math.cos(angle) * d.r;
    const y = pointer.y + Math.sin(angle) * d.r;

    d.trail.push({ x, y });
    if (d.trail.length > TRAIL_LENGTH) d.trail.shift();
  }
  avgRadius /= dots.length;

  ctx.clearRect(0, 0, width, height);

  // Crisp orbital guide rings showing rest radius vs expanded ring
  ctx.save();
  ctx.strokeStyle = 'rgba(21, 20, 18, 0.1)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.arc(pointer.x, pointer.y, avgRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Center pivot ring
  ctx.strokeStyle = 'rgba(21, 20, 18, 0.28)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(pointer.x, pointer.y, 5, 0, Math.PI * 2);
  ctx.stroke();

  // Draw tapered colored trails and crisp bouncing micro-dots
  ctx.lineCap = 'round';
  for (let i = 0; i < dots.length; i++) {
    const d = dots[i];
    const tr = d.trail;
    for (let k = 1; k < tr.length; k++) {
      const t = k / tr.length;
      ctx.strokeStyle = d.color;
      ctx.globalAlpha = t * t * 0.42;
      ctx.lineWidth = d.size * t * 0.9;
      ctx.beginPath();
      ctx.moveTo(tr[k - 1].x, tr[k - 1].y);
      ctx.lineTo(tr[k].x, tr[k].y);
      ctx.stroke();
    }

    const head = tr[tr.length - 1];
    ctx.globalAlpha = 1;
    // Soft ink shadow ring + vibrant colored core
    ctx.fillStyle = 'rgba(21, 20, 18, 0.12)';
    ctx.beginPath();
    ctx.arc(head.x + 1.5, head.y + 2.5, d.size + 1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = d.color;
    ctx.beginPath();
    ctx.arc(head.x, head.y, d.size, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.arc(head.x - d.size * 0.28, head.y - d.size * 0.28, d.size * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }

  radiusEl.textContent = `${Math.round(avgRadius)}px`;
  impulseEl.textContent = pointer.impulse.toFixed(2);

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
