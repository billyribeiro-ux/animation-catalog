/**
 * Aileron barrel roll, cockpit view. Scroll progress is the bank angle: the whole world is
 * drawn in a context rotated about the fixed reticle, so the horizon pivots like a wheel
 * through a full 360 degrees while the amber roll ring fills, the aileron flaps split at
 * half roll and the ROLL gauge counts the bank. Every frame is a pure function of scroll
 * progress, so the page settles the instant the scroll stops.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ROLL_DEGREES = 360; // total rotation of the world over the scroll range
const RING_RADIUS = 150; // px radius of the roll ring around the reticle at 720p
const AILERON_MAX = 22; // flap tilt in degrees at half roll
const CLOUD_DRIFT = 0.35; // share of the viewport the clouds slide with the roll
const HAZE = 22; // px half-height of the horizon haze band
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const rollOut = document.querySelector('[data-roll]');
const flapL = document.querySelector('[data-flap-l]');
const flapR = document.querySelector('[data-flap-r]');

let W = 1;
let H = 1;
let unit = 1;
let R = 1;

function resize() {
  W = Math.max(1, canvas.parentElement.clientWidth);
  H = Math.max(1, canvas.parentElement.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  unit = Math.max(0.72, Math.min(1.25, Math.min(W / 1280, H / 720)));
  R = Math.hypot(W / 2, H / 2) + 60;
}

function progress() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  if (max <= 0) return 0;
  return Math.min(1, Math.max(0, window.scrollY / max));
}

let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Patchwork fields below the horizon, positioned in units of the roll radius R.
const FIELD_COLORS = ['#8fae5e', '#c9b26a', '#6f9a4e', '#b99a55', '#5d8a46', '#a4b86b'];
const FIELDS = [];
for (let row = 0; row < 9; row++) {
  let x = -1.5;
  const y = 0.035 + row * 0.052;
  while (x < 1.5) {
    const w = 0.06 + rnd() * 0.09;
    FIELDS.push({ x, y: y + rnd() * 0.012, w, h: 0.042, c: FIELD_COLORS[Math.floor(rnd() * FIELD_COLORS.length)] });
    x += w + 0.012;
  }
}
for (let i = 0; i < 6; i++) {
  FIELDS.push({ x: -1.2 + i * 0.42, y: 0.52 + (i % 3) * 0.16, w: 0.4, h: 0.14, c: FIELD_COLORS[(i * 2 + 1) % FIELD_COLORS.length] });
}

const CLOUDS = [
  { x: -0.3, y: -0.2, s: 0.9 },
  { x: -0.1, y: -0.34, s: 1.1 },
  { x: 0.06, y: -0.15, s: 0.75 },
  { x: 0.22, y: -0.3, s: 1.0 },
  { x: 0.38, y: -0.16, s: 0.8 },
  { x: 0.45, y: -0.36, s: 0.95 },
  { x: -0.4, y: -0.36, s: 0.85 },
];

function drawCloud(x, y, s) {
  const w = 150 * s * unit;
  const h = 44 * s * unit;
  ctx.fillStyle = 'rgba(250, 252, 253, 0.92)';
  ctx.beginPath();
  ctx.ellipse(x, y, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
  ctx.ellipse(x - w * 0.28, y - h * 0.34, w * 0.3, h * 0.42, 0, 0, Math.PI * 2);
  ctx.ellipse(x + w * 0.3, y - h * 0.28, w * 0.34, h * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
}

function draw() {
  const p = progress();
  const roll = (p * ROLL_DEGREES) * Math.PI / 180;
  const cx = W / 2;
  const cy = H * 0.46;

  ctx.clearRect(0, 0, W, H);

  // The world, rolled about the reticle.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(roll);

  const sky = ctx.createLinearGradient(0, -R, 0, 0);
  sky.addColorStop(0, '#3f7ca9');
  sky.addColorStop(0.62, '#8ec0dd');
  sky.addColorStop(1, '#d7e9ef');
  ctx.fillStyle = sky;
  ctx.fillRect(-R, -R * 1.6, R * 2, R * 1.6);

  // Sun, fixed in the world so it swings under with the roll.
  const sunX = W * 0.33;
  const sunY = -H * 0.38;
  ctx.fillStyle = 'rgba(255, 240, 205, 0.4)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 92 * unit, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3d2';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 42 * unit, 0, Math.PI * 2);
  ctx.fill();

  CLOUDS.forEach((c, i) => drawCloud(c.x * W - p * CLOUD_DRIFT * W + i * 8, c.y * H, c.s));

  // Far ridge along the horizon.
  ctx.fillStyle = 'rgba(151, 176, 192, 0.9)';
  ctx.beginPath();
  ctx.moveTo(-R, 0);
  for (let x = -R; x <= R; x += 60) ctx.lineTo(x, -14 - Math.abs(Math.sin(x * 0.004 + 1.2)) * 46 * unit);
  ctx.lineTo(R, 0);
  ctx.closePath();
  ctx.fill();

  const ground = ctx.createLinearGradient(0, 0, 0, R);
  ground.addColorStop(0, '#7fa25c');
  ground.addColorStop(1, '#49713d');
  ctx.fillStyle = ground;
  ctx.fillRect(-R, 0, R * 2, R * 1.6);

  FIELDS.forEach((f) => {
    ctx.fillStyle = f.c;
    ctx.fillRect(f.x * R, f.y * R, f.w * R, f.h * R);
  });
  ctx.strokeStyle = 'rgba(42, 66, 32, 0.55)';
  ctx.lineWidth = 3;
  for (let row = 0; row < 9; row++) {
    const y = (0.027 + row * 0.052) * R;
    ctx.beginPath();
    ctx.moveTo(-R, y);
    ctx.lineTo(R, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(222, 214, 180, 0.75)';
  ctx.lineWidth = 5 * unit;
  ctx.beginPath();
  ctx.moveTo(-R, 0.135 * R);
  ctx.lineTo(R, 0.118 * R);
  ctx.stroke();
  ctx.lineWidth = 3.5 * unit;
  ctx.beginPath();
  ctx.moveTo(-R, 0.3 * R);
  ctx.lineTo(R, 0.325 * R);
  ctx.stroke();

  // Haze across the horizon line.
  const haze = ctx.createLinearGradient(0, -HAZE * 2, 0, HAZE * 2);
  haze.addColorStop(0, 'rgba(235, 243, 246, 0)');
  haze.addColorStop(0.5, 'rgba(235, 243, 246, 0.85)');
  haze.addColorStop(1, 'rgba(235, 243, 246, 0)');
  ctx.fillStyle = haze;
  ctx.fillRect(-R, -HAZE * 2, R * 2, HAZE * 4);

  ctx.restore();

  // Vignette.
  const vig = ctx.createRadialGradient(cx, cy, Math.min(W, H) * 0.36, cx, cy, Math.hypot(W, H) * 0.62);
  vig.addColorStop(0, 'rgba(6, 10, 14, 0)');
  vig.addColorStop(1, 'rgba(6, 10, 14, 0.4)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  // Roll ring: a faint track circle plus an amber arc that fills with the bank.
  const ring = RING_RADIUS * unit;
  ctx.lineWidth = 5 * unit;
  ctx.strokeStyle = 'rgba(240, 246, 251, 0.22)';
  ctx.beginPath();
  ctx.arc(cx, cy, ring, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#ffb35c';
  ctx.beginPath();
  ctx.arc(cx, cy, ring, -Math.PI / 2, -Math.PI / 2 + roll);
  ctx.stroke();
  ctx.fillStyle = '#ffb35c';
  ctx.beginPath();
  ctx.arc(cx + Math.cos(-Math.PI / 2 + roll) * ring, cy + Math.sin(-Math.PI / 2 + roll) * ring, 5.5 * unit, 0, Math.PI * 2);
  ctx.fill();
  const tickR = ring + 12 * unit;
  ctx.strokeStyle = 'rgba(240, 246, 251, 0.5)';
  ctx.lineWidth = 2 * unit;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (ring + 4 * unit), cy + Math.sin(a) * (ring + 4 * unit));
    ctx.lineTo(cx + Math.cos(a) * tickR, cy + Math.sin(a) * tickR);
    ctx.stroke();
  }

  // Fixed waterline symbol the world pivots around.
  ctx.strokeStyle = 'rgba(242, 246, 249, 0.95)';
  ctx.lineWidth = 2.5 * unit;
  ctx.beginPath();
  ctx.moveTo(cx - 34 * unit, cy);
  ctx.lineTo(cx - 10 * unit, cy);
  ctx.moveTo(cx + 10 * unit, cy);
  ctx.lineTo(cx + 34 * unit, cy);
  ctx.moveTo(cx - 10 * unit, cy);
  ctx.lineTo(cx, cy + 7 * unit);
  ctx.lineTo(cx + 10 * unit, cy);
  ctx.stroke();

  // Instruments: the gauge agrees with the drawn roll, the flaps split at half roll.
  const deg = Math.round(p * ROLL_DEGREES);
  rollOut.textContent = `${String(deg).padStart(3, '0')}°`;
  const flap = Math.sin(p * Math.PI) * AILERON_MAX;
  flapL.style.transform = `rotate(${flap.toFixed(1)}deg)`;
  flapR.style.transform = `rotate(${(-flap).toFixed(1)}deg)`;
}

function frame() {
  draw();
  requestAnimationFrame(frame);
}

window.addEventListener('resize', resize);
resize();
frame();
