/**
 * Pinwheel gusts. Every pointer move is a gust: each wheel gains spin proportional to the
 * pointer's speed weighted by a gaussian falloff of distance, then coasts down on exponential
 * friction with a small idle wobble at rest. Fast sweeps near a wheel leave it whirling;
 * slow passes barely turn it.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GUST_R = 300; // px falloff radius of a pointer gust
const GUST_GAIN = 0.0022; // rad/s of spin per px/s of pointer speed at the wheel
const MAX_OMEGA = 13; // rad/s ceiling
const COAST_TAU = 1.4; // seconds of coast-down time constant
const REST_OMEGA = 0.04; // rad/s below which a wheel is considered stopped
const IDLE_WOBBLE = 0.05; // rad of idle sway at rest
const WHEELS = [
  { x: 0.3, y: 0.6, r: 56, palette: 0 },
  { x: 0.42, y: 0.78, r: 40, palette: 1 },
  { x: 0.55, y: 0.57, r: 68, palette: 2 },
  { x: 0.67, y: 0.76, r: 48, palette: 0 },
  { x: 0.78, y: 0.56, r: 40, palette: 1 },
  { x: 0.88, y: 0.72, r: 58, palette: 2 },
  { x: 0.18, y: 0.8, r: 34, palette: 1 },
  { x: 0.6, y: 0.9, r: 30, palette: 0 },
  { x: 0.74, y: 0.9, r: 36, palette: 2 },
];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-field]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const PALETTES = [
  ['#d95b2e', '#f4e3c0'],
  ['#1f8a7d', '#f4e3c0'],
  ['#dfa032', '#2a251c'],
];
const INK = '#2a251c';

let W = 1;
let H = 1;
const wheels = WHEELS.map((w, i) => ({ ...w, px: 0, py: 0, ang: i * 0.7, om: i === 2 || i === 5 ? 0.9 : 0, phase: i * 1.7, colors: PALETTES[w.palette] }));

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  for (const w of wheels) {
    w.px = w.x * W;
    w.py = w.y * H;
  }
}

let lastPX = 0;
let lastPY = 0;
let lastPT = 0;

window.addEventListener('pointermove', (e) => {
  const t = performance.now();
  const dt = (t - lastPT) / 1000;
  const dx = e.clientX - lastPX;
  const dy = e.clientY - lastPY;
  lastPX = e.clientX;
  lastPY = e.clientY;
  lastPT = t;
  if (dt <= 0 || dt > 0.2) return;
  const v = Math.min(7000, Math.hypot(dx, dy) / dt);
  for (const w of wheels) {
    const d = Math.hypot(e.clientX - w.px, e.clientY - w.py);
    const f = Math.exp(-((d / GUST_R) ** 2));
    if (f > 0.02) w.om = Math.min(MAX_OMEGA, w.om + v * GUST_GAIN * f);
  }
});

function drawWheel(w, now) {
  ctx.save();
  ctx.translate(w.px, w.py);

  // Ground shadow.
  ctx.fillStyle = 'rgba(58, 48, 30, 0.13)';
  ctx.beginPath();
  ctx.ellipse(6, w.r * 1.05, w.r * 0.9, w.r * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Speed ring while whirling.
  if (w.om > 6) {
    ctx.strokeStyle = `rgba(42, 37, 28, ${Math.min(0.26, (w.om - 6) * 0.03)})`;
    ctx.lineWidth = Math.max(2, w.r * 0.14);
    ctx.beginPath();
    ctx.arc(0, 0, w.r * 1.06, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.rotate(w.ang + IDLE_WOBBLE * Math.sin(now * 0.9 + w.phase));
  for (let k = 0; k < 4; k++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(w.r * 0.32, -w.r * 0.42, w.r * 0.98, -w.r * 0.14);
    ctx.quadraticCurveTo(w.r * 0.55, w.r * 0.12, w.r * 0.06, w.r * 0.16);
    ctx.closePath();
    ctx.fillStyle = k % 2 === 0 ? w.colors[0] : w.colors[1];
    ctx.fill();
    ctx.strokeStyle = 'rgba(42, 37, 28, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Pin.
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(0, 0, w.r * 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f5eede';
  ctx.beginPath();
  ctx.arc(0, 0, w.r * 0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

let lastMs = performance.now();
function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) / 1000));
  lastMs = nowMs;
  ctx.clearRect(0, 0, W, H);
  for (const w of wheels) {
    w.ang += w.om * dt;
    w.om *= Math.exp(-dt / COAST_TAU);
    if (w.om < REST_OMEGA) w.om = 0;
    drawWheel(w, now);
  }
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
layout();
requestAnimationFrame(frame);
