/**
 * Anime speed lines. A fixed canvas watches window scroll velocity: fast scrolls burst a
 * fan of tapered ink lines out of the viewport centre, the fan decays over about a second
 * when the scrolling stops, and a small meter reports the current speed.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_SPEED = 2600; // px/s of scroll that counts as full energy
const ATTACK = 0.05; // seconds for the burst to reach a new peak
const RELEASE = 2.2; // seconds for the lines to die away after the scroll stops
const SPAWN_RATE = 340; // lines per second at full energy
const LINE_CAP = 150; // most lines on stage at once
const MAX_LEN = 0.72; // longest a line reaches, as a fraction of the half-diagonal
const INK = '#171310';
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-burst]');
const ctx = canvas.getContext('2d');
const meterOut = document.querySelector('[data-meter]');
const meterBar = document.querySelector('[data-bar]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;

const layout = () => {
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
};
layout();
window.addEventListener('resize', layout);

const lines = [];
let lastY = window.scrollY;
let lastT = performance.now() / 1000;
let energy = 0;
let carry = 0;

const spawn = (now) => {
  lines.push({
    angle: Math.random() * Math.PI * 2,
    born: now,
    life: 0.45 + Math.random() * 0.65,
    inner: 0.05 + Math.random() * 0.16,
    reach: 0.35 + Math.random() * 0.65,
    width: 2 + Math.random() * 7.5,
    curl: (Math.random() - 0.5) * 0.16,
    alpha: 0.45 + Math.random() * 0.45,
  });
};

const frame = (nowMs) => {
  const now = nowMs / 1000;
  const dt = Math.min(0.1, Math.max(0.001, now - lastT));
  lastT = now;
  const y = window.scrollY;
  const speed = Math.abs(y - lastY) / dt;
  lastY = y;
  const target = Math.min(1, speed / MAX_SPEED);
  energy = target > energy
    ? energy + (target - energy) * (1 - Math.exp(-dt / ATTACK))
    : energy * Math.exp(-dt / RELEASE);
  if (energy < 0.004) energy = 0;

  ctx.clearRect(0, 0, width, height);
  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.hypot(cx, cy);

  carry += energy * SPAWN_RATE * dt;
  while (carry >= 1 && lines.length < LINE_CAP) {
    spawn(now);
    carry -= 1;
  }
  if (lines.length >= LINE_CAP) carry = Math.min(carry, 1);

  ctx.fillStyle = INK;
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i];
    const age = (now - line.born) / line.life;
    if (age >= 1) {
      lines.splice(i, 1);
      continue;
    }
    const fade = Math.sin(age * Math.PI);
    const inner = radius * line.inner * (0.7 + 0.3 * energy);
    const outer = radius * MAX_LEN * line.reach * (0.35 + 0.65 * energy);
    const angle = line.angle + line.curl * (1 - age);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const half = (line.width * (0.4 + 0.6 * energy)) / 2;
    ctx.globalAlpha = line.alpha * fade;
    ctx.beginPath();
    ctx.moveTo(cx + cos * inner, cy + sin * inner);
    ctx.lineTo(cx + cos * outer - sin * half, cy + sin * outer + cos * half);
    ctx.lineTo(cx + cos * outer + sin * half, cy + sin * outer - cos * half);
    ctx.closePath();
    ctx.fill();
  }

  if (energy > 0.02) {
    ctx.globalAlpha = energy * 0.55;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 46 + (1 - energy) * 30, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  meterOut.textContent = `${String(Math.round(energy * 100)).padStart(3, '0')}%`;
  meterBar.style.transform = `scaleX(${energy.toFixed(3)})`;
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
