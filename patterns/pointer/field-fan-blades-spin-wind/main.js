/**
 * Fan blades spin with the pointer's wind. Each rotor reads the tangential part of the
 * pointer's velocity as a gust: sweeping past spins it up (sweep direction sets the spin
 * direction), fast rotors get a motion-blur disc and a ghost image, and every rotor coasts
 * back to its idle turn.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FANS = [
  { x: 0.30, y: 0.60, r: 0.190, blades: 5 },
  { x: 0.60, y: 0.36, r: 0.130, blades: 4 },
  { x: 0.77, y: 0.66, r: 0.160, blades: 6 },
  { x: 0.50, y: 0.80, r: 0.095, blades: 3 },
  { x: 0.89, y: 0.28, r: 0.090, blades: 4 },
];
const BASE_SPIN = 0.5;    // rad/s — idle turn
const WIND_GAIN = 0.060;  // torque per px/s of tangential pointer speed
const DRAG = 1.15;        // 1/s — relaxation back toward idle
const MAX_SPIN = 26;      // rad/s cap
const REACH = 2.3;        // gust reach in fan radii
const INK = '#26211a';
const COPPER = '#b4552a';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const windEl = document.querySelector('[data-wind]');
const ctx = canvas.getContext('2d');

const TAU = Math.PI * 2;
const fans = FANS.map((def) => ({
  x: def.x,
  y: def.y,
  r: def.r,
  blades: def.blades,
  cx: 0,
  cy: 0,
  radius: 0,
  ang: Math.random() * TAU,
  om: BASE_SPIN,
}));

let W = 2;
let H = 2;

function resize() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const unit = Math.min(W, H);
  for (let i = 0; i < fans.length; i++) {
    const f = fans[i];
    f.cx = f.x * W;
    f.cy = f.y * H;
    f.radius = f.r * unit;
  }
}

let pointerX = -1e4;
let pointerY = -1e4;
let prevX = -1e4;
let prevY = -1e4;
let windX = 0;
let windY = 0;

window.addEventListener('pointermove', (e) => {
  pointerX = e.clientX;
  pointerY = e.clientY;
});

function drawBlades(f, offset, alpha, accentFirst) {
  ctx.globalAlpha = alpha;
  for (let b = 0; b < f.blades; b++) {
    const a = f.ang + offset + (b * TAU) / f.blades;
    const accent = accentFirst ? b === 0 : false;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(f.radius * 0.14, -f.radius * 0.05);
    ctx.quadraticCurveTo(f.radius * 0.55, -f.radius * 0.34, f.radius * 0.96, -f.radius * 0.10);
    ctx.quadraticCurveTo(f.radius * 0.60, f.radius * 0.06, f.radius * 0.14, f.radius * 0.10);
    ctx.closePath();
    ctx.fillStyle = accent ? COPPER : '#2a251d';
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawFan(f) {
  const r = f.radius;
  ctx.save();
  ctx.translate(f.cx, f.cy);
  ctx.strokeStyle = 'rgba(38, 33, 26, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.18, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.06, 0, TAU);
  ctx.stroke();

  const sp = Math.abs(f.om);
  if (sp > 6) {
    ctx.globalAlpha = Math.min(0.15, (sp - 6) * 0.012);
    ctx.fillStyle = '#8a8578';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.98, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  const fast = sp > 8;
  if (fast) drawBlades(f, f.om * 0.03, 0.28, false);
  drawBlades(f, 0, 0.92, true);

  ctx.fillStyle = COPPER;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.10, 0, TAU);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.045, 0, TAU);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = 'rgba(38, 33, 26, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(f.cx, f.cy + r * 1.18);
  ctx.lineTo(f.cx, f.cy + r * 1.18 + 24);
  ctx.stroke();

  ctx.fillStyle = 'rgba(38, 33, 26, 0.62)';
  ctx.font = '500 11px "Inter Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const rpm = Math.round((Math.abs(f.om) * 60) / TAU);
  ctx.fillText(rpm + ' rpm', f.cx, f.cy + r * 1.18 + 42);
}

let frameCount = 0;
let last = performance.now();

function frame(nowMs) {
  const dt = Math.min(0.1, Math.max(0.001, (nowMs - last) / 1000));
  last = nowMs;

  let ivx = 0;
  let ivy = 0;
  if (pointerX > -1e3 && prevX > -1e3) {
    ivx = (pointerX - prevX) / dt;
    ivy = (pointerY - prevY) / dt;
  }
  prevX = pointerX;
  prevY = pointerY;
  const wl = Math.min(1, dt * 10);
  windX += (ivx - windX) * wl;
  windY += (ivy - windY) * wl;

  ctx.fillStyle = '#e9e4d8';
  ctx.fillRect(0, 0, W, H);

  for (let i = 0; i < fans.length; i++) {
    const f = fans[i];
    const dx = pointerX - f.cx;
    const dy = pointerY - f.cy;
    const d = Math.hypot(dx, dy);
    const reach = f.radius * REACH;
    if (pointerX > -1e3 && d < reach && d > 1) {
      const prox = 1 - d / reach;
      const tangential = (windX * -dy + windY * dx) / d;
      f.om += tangential * WIND_GAIN * prox * dt;
    }
    f.om = BASE_SPIN + (f.om - BASE_SPIN) * Math.exp(-DRAG * dt);
    if (f.om > MAX_SPIN) f.om = MAX_SPIN;
    else if (f.om < -MAX_SPIN) f.om = -MAX_SPIN;
    f.ang += f.om * dt;
    drawFan(f);
  }

  if ((frameCount & 5) === 0) windEl.textContent = String(Math.round(Math.hypot(windX, windY)));
  frameCount++;
  requestAnimationFrame(frame);
}

new ResizeObserver(resize).observe(stage);
resize();
requestAnimationFrame(frame);
