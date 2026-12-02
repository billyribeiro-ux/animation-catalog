/**
 * Double Pendulum Trails.
 * Three chaotic double pendulums with slightly offset initial angles are integrated via
 * 4th-order Runge-Kutta and leave glowing ribbon trails in phase space.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRAVITY = 9.81; // gravitational constant
const L1 = 1.0; // upper arm length (scaled to viewport)
const L2 = 0.95; // lower arm length
const M1 = 1.0; // upper bob mass
const M2 = 1.0; // lower bob mass
const ANGLE_OFFSET = 0.015; // initial angular separation in radians
const TRAIL_LENGTH = 260; // points retained per pendulum trail
const TIME_SCALE = 1.65; // simulation speed multiplier
const WARMUP_STEPS = 120; // ticks before first paint so divergence is visible
const COLORS = ['#ff7e5f', '#7ee8fa', '#ffd166'];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;

const pendulums = COLORS.map((color, i) => ({
  a1: 2.18 + i * ANGLE_OFFSET,
  a2: 2.35 - i * ANGLE_OFFSET * 0.5,
  w1: 0,
  w2: 0,
  color,
  tx: new Float32Array(TRAIL_LENGTH),
  ty: new Float32Array(TRAIL_LENGTH),
  head: 0,
  count: 0,
}));

function deriv(a1, a2, w1, w2) {
  const d = a1 - a2;
  const sinD = Math.sin(d);
  const cosD = Math.cos(d);
  const den = 2 * M1 + M2 - M2 * Math.cos(2 * d);

  const dw1 =
    (-GRAVITY * (2 * M1 + M2) * Math.sin(a1) -
      M2 * GRAVITY * Math.sin(a1 - 2 * a2) -
      2 * sinD * M2 * (w2 * w2 * L2 + w1 * w1 * L1 * cosD)) /
    (L1 * den);

  const dw2 =
    (2 *
      sinD *
      (w1 * w1 * L1 * (M1 + M2) +
        GRAVITY * (M1 + M2) * Math.cos(a1) +
        w2 * w2 * L2 * M2 * cosD)) /
    (L2 * den);

  return [w1, w2, dw1, dw2];
}

function stepPendulum(p, dt) {
  const k1 = deriv(p.a1, p.a2, p.w1, p.w2);
  const k2 = deriv(
    p.a1 + k1[0] * dt * 0.5,
    p.a2 + k1[1] * dt * 0.5,
    p.w1 + k1[2] * dt * 0.5,
    p.w2 + k1[3] * dt * 0.5
  );
  const k3 = deriv(
    p.a1 + k2[0] * dt * 0.5,
    p.a2 + k2[1] * dt * 0.5,
    p.w1 + k2[2] * dt * 0.5,
    p.w2 + k2[3] * dt * 0.5
  );
  const k4 = deriv(
    p.a1 + k3[0] * dt,
    p.a2 + k3[1] * dt,
    p.w1 + k3[2] * dt,
    p.w2 + k3[3] * dt
  );

  p.a1 += ((k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]) * dt) / 6;
  p.a2 += ((k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]) * dt) / 6;
  p.w1 += ((k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]) * dt) / 6;
  p.w2 += ((k1[3] + 2 * k2[3] + 2 * k3[3] + k4[3]) * dt) / 6;

  // Record tip in normalized coordinates
  const nx = L1 * Math.sin(p.a1) + L2 * Math.sin(p.a2);
  const ny = L1 * Math.cos(p.a1) + L2 * Math.cos(p.a2);
  p.tx[p.head] = nx;
  p.ty[p.head] = ny;
  p.head = (p.head + 1) % TRAIL_LENGTH;
  if (p.count < TRAIL_LENGTH) p.count++;
}

function draw() {
  ctx.fillStyle = '#0a0b10';
  ctx.fillRect(0, 0, width, height);

  const ox = width * 0.63;
  const oy = height * 0.44;
  const scale = Math.min(width * 0.24, height * 0.22);

  // Subtle polar guide rings
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 1;
  for (let r = 1; r <= 2; r++) {
    ctx.beginPath();
    ctx.arc(ox, oy, scale * r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Glowing trails
  ctx.lineCap = 'round';
  for (let i = 0; i < pendulums.length; i++) {
    const p = pendulums[i];
    if (p.count < 2) continue;
    const start = (p.head - p.count + TRAIL_LENGTH) % TRAIL_LENGTH;
    for (let k = 1; k < p.count; k++) {
      const idx0 = (start + k - 1) % TRAIL_LENGTH;
      const idx1 = (start + k) % TRAIL_LENGTH;
      const t = k / p.count;
      ctx.beginPath();
      ctx.moveTo(ox + p.tx[idx0] * scale, oy + p.ty[idx0] * scale);
      ctx.lineTo(ox + p.tx[idx1] * scale, oy + p.ty[idx1] * scale);
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = t * t * 0.85;
      ctx.lineWidth = 0.8 + t * 2.4;
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;

  // Arms and bobs
  for (let i = 0; i < pendulums.length; i++) {
    const p = pendulums[i];
    const x1 = ox + L1 * Math.sin(p.a1) * scale;
    const y1 = oy + L1 * Math.cos(p.a1) * scale;
    const x2 = x1 + L2 * Math.sin(p.a2) * scale;
    const y2 = y1 + L2 * Math.cos(p.a2) * scale;

    ctx.strokeStyle = 'rgba(241, 240, 236, 0.34)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.fillStyle = '#f1f0ec';
    ctx.beginPath();
    ctx.arc(x1, y1, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(x2, y2, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Pivot pin
  ctx.fillStyle = '#f1f0ec';
  ctx.beginPath();
  ctx.arc(ox, oy, 4.5, 0, Math.PI * 2);
  ctx.fill();
}

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  draw();
}

for (let s = 0; s < WARMUP_STEPS; s++) {
  for (let i = 0; i < pendulums.length; i++) stepPendulum(pendulums[i], 0.015 * TIME_SCALE);
}
resize();
new ResizeObserver(resize).observe(hero);

let last = performance.now();
function frame(now) {
  const elapsed = Math.min(0.16, Math.max(0.008, (now - last) / 1000)) * TIME_SCALE;
  last = now;
  const sub = Math.max(1, Math.ceil(elapsed / 0.012));
  const dt = elapsed / sub;
  for (let k = 0; k < sub; k++) {
    for (let i = 0; i < pendulums.length; i++) stepPendulum(pendulums[i], dt);
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
