/**
 * Spark burst. Every pointer down detonates a radial burst of additive sparks plus a few
 * tumbling metal shards. Each particle's position is a closed-form function of its age —
 * launch vector, linear drag and constant gravity solved analytically — so the burst reads
 * correctly even when the renderer drops to a few frames per second.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPARKS = 80; // sparks per burst
const SHARDS = 10; // metal shards per burst
const EMBERS = 18; // glowing embers per burst
const BURST_SPEED = 860; // px/s launch speed of a full-speed spark
const DRAG = 2.1; // per-second linear drag on sparks
const GRAVITY = 240; // px/s^2 sag on sparks
const LIFE = 2.1; // seconds a spark stays lit
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const strikeEl = document.querySelector('[data-strikes]');
const peakEl = document.querySelector('[data-peak]');
const rand = Math.random;
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
const motes = [];
const sparks = [];
const shards = [];
const embers = [];
const flashes = [];
let strikes = 0;
let lastBurst = -1;
let lastT = 0;

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  motes.length = 0;
  for (let i = 0; i < 26; i++) {
    motes.push({ x: rand() * W, y: rand() * H, sp: 5 + rand() * 12, ph: rand() * 6.28, r: 0.6 + rand() * 1.1 });
  }
}

function burst(x, y, t) {
  for (let i = 0; i < SPARKS; i++) {
    const a = rand() * Math.PI * 2;
    const sp = BURST_SPEED * (0.3 + 0.7 * Math.pow(rand(), 0.65));
    sparks.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 90, born: t,
      life: LIFE * (0.72 + rand() * 0.6), hue: 16 + rand() * 26, w: 2 + rand() * 2.4,
    });
  }
  for (let i = 0; i < SHARDS; i++) {
    const a = rand() * Math.PI * 2;
    const sp = BURST_SPEED * (0.22 + 0.4 * rand());
    shards.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 70, born: t, rot: rand() * 6.28, spin: (rand() - 0.5) * 12, s: 5 + rand() * 7 });
  }
  for (let i = 0; i < EMBERS; i++) {
    const a = rand() * Math.PI * 2;
    const sp = BURST_SPEED * (0.12 + 0.2 * rand());
    embers.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, born: t, life: 2.6 + rand() * 0.6, r: 2 + rand() * 1.6 });
  }
  flashes.push({ x, y, t });
  if (sparks.length > 560) sparks.splice(0, sparks.length - 560);
  if (shards.length > 80) shards.splice(0, shards.length - 80);
  if (embers.length > 160) embers.splice(0, embers.length - 160);
  if (flashes.length > 8) flashes.shift();
  strikes += 1;
  strikeEl.textContent = String(strikes).padStart(3, '0');
  peakEl.textContent = (2.4 + rand() * 6.1).toFixed(2);
}

function render(now) {
  const t = now / 1000;
  ctx.clearRect(0, 0, W, H);

  ctx.fillStyle = 'rgba(232, 220, 190, 0.1)';
  for (const m of motes) {
    const mx = (m.x + t * m.sp) % W;
    const my = (m.y + Math.sin(t * 0.5 + m.ph) * 22 + H) % H;
    ctx.beginPath();
    ctx.arc(mx, my, m.r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalCompositeOperation = 'lighter';

  // detonation flash: a soft hot disc, a small core and an expanding ring
  for (let i = flashes.length - 1; i >= 0; i--) {
    const f = flashes[i];
    const q = (t - f.t) / 0.5;
    if (q >= 1) {
      flashes.splice(i, 1);
      continue;
    }
    ctx.fillStyle = `rgba(255, 200, 130, ${(0.35 * (1 - q)).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 90 * (1 - q) ** 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(255, 190, 110, ${(0.6 * (1 - q)).toFixed(3)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 14 + 380 * q * (2 - q), 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(255, 226, 180, ${(0.5 * (1 - q)).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 26 * (1 - q), 0, Math.PI * 2);
    ctx.fill();
  }

  // sparks: velocity streaks drawn along their own motion vector
  for (let i = sparks.length - 1; i >= 0; i--) {
    const p = sparks[i];
    const age = t - p.born;
    if (age >= p.life || age < 0) {
      sparks.splice(i, 1);
      continue;
    }
    const e = Math.exp(-DRAG * age);
    const vx = p.vx * e;
    const vy = (p.vy - GRAVITY / DRAG) * e + GRAVITY / DRAG;
    const px = p.x + (p.vx / DRAG) * (1 - e);
    const py = p.y + ((p.vy - GRAVITY / DRAG) / DRAG) * (1 - e) + (GRAVITY / DRAG) * age;
    const spd = Math.hypot(vx, vy) || 1;
    const tail = Math.min(52, 6 + spd * 0.05);
    const al = (1 - age / p.life) ** 0.75;
    ctx.strokeStyle = `hsla(${Math.round(p.hue)}, 100%, ${Math.round(60 + 18 * al)}%, ${al.toFixed(3)})`;
    ctx.lineWidth = p.w;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px - (vx / spd) * tail, py - (vy / spd) * tail);
    ctx.stroke();
  }

  // embers: slow bright dots that hang in the air after the streaks die
  for (let i = embers.length - 1; i >= 0; i--) {
    const p = embers[i];
    const age = t - p.born;
    if (age >= p.life || age < 0) {
      embers.splice(i, 1);
      continue;
    }
    const k = 1.6;
    const g = 60;
    const e = Math.exp(-k * age);
    const px = p.x + (p.vx / k) * (1 - e);
    const py = p.y + ((p.vy - g / k) / k) * (1 - e) + (g / k) * age;
    const al = (1 - age / p.life) ** 1.2;
    ctx.fillStyle = `rgba(255, 170, 90, ${(0.7 * al).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(px, py, p.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // shards: slow triangles that spin as they fly
  for (let i = shards.length - 1; i >= 0; i--) {
    const p = shards[i];
    const age = t - p.born;
    if (age >= 2.8 || age < 0) {
      shards.splice(i, 1);
      continue;
    }
    const k = 1.3;
    const g = 120;
    const e = Math.exp(-k * age);
    const vx = p.vx * e;
    const vy = (p.vy - g / k) * e + g / k;
    const px = p.x + (p.vx / k) * (1 - e);
    const py = p.y + ((p.vy - g / k) / k) * (1 - e) + (g / k) * age;
    const al = 1 - age / 2.8;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(p.rot + p.spin * age);
    ctx.strokeStyle = `rgba(255, 205, 140, ${(0.8 * al).toFixed(3)})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(p.s, 0);
    ctx.lineTo(-p.s * 0.6, p.s * 0.5);
    ctx.lineTo(-p.s * 0.6, -p.s * 0.5);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  ctx.globalCompositeOperation = 'source-over';
}

function frame(now) {
  render(now);
  lastT = now / 1000;
  requestAnimationFrame(frame);
}

window.addEventListener('pointerdown', (e) => {
  if (lastT - lastBurst < 0.09) return;
  lastBurst = lastT;
  burst(e.clientX, e.clientY, lastT);
});

new ResizeObserver(layout).observe(stage);
layout();
requestAnimationFrame(frame);
