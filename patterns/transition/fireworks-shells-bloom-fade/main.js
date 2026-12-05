/**
 * Fireworks shells bloom fade. Three shells climb from behind the skyline one after
 * another and burst into particle blooms with trails; the views swap under the biggest
 * bloom, and the final sparkles flicker out on top of the next view. Sparkles are drawn
 * additively each frame with short motion streaks, so the overlay stays transparent and
 * cheap under the software renderer.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SHELLS = [
  { at: 0.0, x: 0.3, y: 0.3, hue: '#ffd27a', size: 1.0 },
  { at: 0.42, x: 0.63, y: 0.2, hue: '#ff8fb8', size: 0.95 },
  { at: 0.6, x: 0.47, y: 0.32, hue: '#eef7ff', size: 1.5 },
];
const RISE_TIME = 0.55; // seconds a shell climbs before bursting
const PARTICLES = 240; // sparks per unit of shell size
const BURST_SPEED = 640; // px/s at the bloom's rim
const GRAVITY = 100; // px/s^2 on the sparks
const DRAG = 1.15; // exponential drag per second
const LIFE_MIN = 1.5; // spark lifetime range
const LIFE_MAX = 2.4;
const SWAP_AT = 1.2; // show-clock second the views swap under the big bloom
// ---------------------------------------------------------------------------------------------

const viewA = document.querySelector('[data-view="a"]');
const viewB = document.querySelector('[data-view="b"]');
const launchBtns = [...document.querySelectorAll('[data-launch]')];
const canvas = document.querySelector('[data-fx]');
const ctx = canvas.getContext('2d');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;
let W = 1;
let H = 1;
let scale = 1;
let clock = 0;
let fireTime = -1;
let shellIdx = 0;
let swapped = false;

const flights = []; // shells currently climbing
const sparks = []; // burst particles

const rgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = gsap.utils.clamp(0.75, 1.3, Math.min(W, H) / 720);
}

function launch(spec) {
  flights.push({
    x0: spec.x * W + (Math.random() - 0.5) * 70,
    y0: H * 1.04,
    bx: spec.x * W,
    by: spec.y * H,
    t0: clock,
    hue: rgb(spec.hue),
    size: spec.size,
  });
}

function explode(f) {
  const count = Math.round(PARTICLES * f.size);
  const maxV = BURST_SPEED * f.size * scale;
  for (let i = 0; i < count; i++) {
    const a = Math.random() * TAU;
    const v = maxV * Math.sqrt(Math.random());
    sparks.push({
      x: f.bx,
      y: f.by,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      age: 0,
      life: LIFE_MIN + Math.random() * (LIFE_MAX - LIFE_MIN),
      hue: f.hue,
      size: 1.5 + Math.random() * 1.9,
    });
  }
}

function step(dt) {
  for (let i = flights.length - 1; i >= 0; i--) {
    const f = flights[i];
    const p = (clock - f.t0) / RISE_TIME;
    if (p >= 1) {
      explode(f);
      flights.splice(i, 1);
    }
  }
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.age += dt;
    if (s.age >= s.life) {
      sparks.splice(i, 1);
      continue;
    }
    const drag = Math.exp(-DRAG * dt);
    s.vx *= drag;
    s.vy *= drag;
    s.vy += GRAVITY * scale * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
  }
}

function drawShell(f) {
  const p = Math.min(1, (clock - f.t0) / RISE_TIME);
  const ease = 1 - (1 - p) * (1 - p);
  const x = f.x0 + (f.bx - f.x0) * ease + Math.sin(clock * 22) * 2 * (1 - p);
  const y = f.y0 + (f.by - f.y0) * ease;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const [r, g, b] = f.hue;
  ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.85)`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y + 34 * (1 - p) + 16);
  ctx.lineTo(x, y);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, 3.2, 0, TAU);
  ctx.fillStyle = `rgba(255, 250, 235, 0.95)`;
  ctx.fill();
  ctx.restore();
}

function drawSpark(s) {
  const k = 1 - s.age / s.life;
  let alpha = k;
  if (s.age / s.life > 0.6 && Math.random() < 0.32) alpha *= 0.22; // end-of-life flicker
  if (alpha <= 0.02) return;
  const [r, g, b] = s.hue;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha * 0.9})`;
  ctx.lineWidth = s.size * 1.25;
  ctx.beginPath();
  ctx.moveTo(s.x - s.vx * 0.05, s.y - s.vy * 0.05);
  ctx.lineTo(s.x, s.y);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(s.x, s.y, s.size * 1.1, 0, TAU);
  ctx.fillStyle = `rgba(${Math.min(255, r + 60)}, ${Math.min(255, g + 60)}, ${Math.min(255, b + 60)}, ${alpha})`;
  ctx.fill();
  ctx.restore();
}

function frame(ms) {
  const now = ms / 1000;
  const dt = Math.min(0.3, now - (frame.last ?? now));
  frame.last = now;
  clock += dt;

  if (fireTime >= 0) {
    const t = clock - fireTime;
    while (shellIdx < SHELLS.length && t >= SHELLS[shellIdx].at) {
      launch(SHELLS[shellIdx]);
      shellIdx++;
    }
    if (!swapped && t >= SWAP_AT) {
      swapped = true;
      swapViews();
    }
  }

  const steps = Math.min(24, Math.max(1, Math.ceil(dt / 0.02)));
  for (let i = 0; i < steps; i++) step(dt / steps);
  ctx.clearRect(0, 0, W, H);
  for (const f of flights) drawShell(f);
  for (const s of sparks) drawSpark(s);
  requestAnimationFrame(frame);
}

function swapViews() {
  gsap.to(viewA, { autoAlpha: 0, duration: 0.55, ease: 'power2.out', onComplete: () => (viewA.hidden = true) });
  viewB.hidden = false;
  gsap.fromTo(viewB, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.6, ease: 'power2.out' });
}

function resetToA() {
  viewB.hidden = true;
  gsap.set(viewB, { autoAlpha: 1 });
  viewA.hidden = false;
  gsap.set(viewA, { autoAlpha: 1 });
}

launchBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    sparks.length = 0;
    flights.length = 0;
    shellIdx = 0;
    swapped = false;
    resetToA();
    fireTime = clock;
  });
});

window.addEventListener('resize', layout);
layout();
requestAnimationFrame(frame);
