/**
 * Neon Rain Streaks.
 * Diagonal cyberpunk neon rain streaks fall in layered depth bands across a dark atmospheric
 * sky and shatter into upward micro-droplets and horizontal wet-surface ripple rings along the
 * lower reflection plane.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STREAK_COUNT = 260; // active diagonal rain streaks
const WIND_ANGLE = 0.33; // horizontal drift per vertical pixel (~19 degrees)
const BASE_SPEED = 780; // base fall speed in px/s
const FLOOR_RATIO = 0.85; // vertical fraction where streaks hit the wet ground
const MAX_SPLASHES = 220; // pool size for burst droplets and ripples
const PALETTE = ['#00f0ff', '#ff2e88', '#9b6bff', '#58c4ff'];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let rng = 9187;
const rand = () => {
  rng = (rng * 16807) % 2147483647;
  return (rng - 1) / 2147483646;
};

let width = 1280;
let height = 720;
let bgGrad = null;
let floorGrad = null;
let lastMs = performance.now();

const streaks = Array.from({ length: STREAK_COUNT }, () => ({
  x: 0,
  y: 0,
  z: 0.4,
  len: 40,
  speed: 600,
  color: PALETTE[0],
}));

const splashes = [];

function resetStreak(s, anywhere) {
  s.z = 0.35 + rand() * 0.95;
  s.x = rand() * (width + height * WIND_ANGLE) - height * WIND_ANGLE * 0.2;
  s.y = anywhere ? rand() * height * FLOOR_RATIO : -rand() * 240 - 30;
  s.len = (34 + rand() * 78) * s.z;
  s.speed = BASE_SPEED * (0.65 + s.z * 0.72);
  s.color = PALETTE[Math.floor(rand() * PALETTE.length)];
}

function spawnSplash(x, y, color, z) {
  if (splashes.length >= MAX_SPLASHES) splashes.shift();
  const sparks = [];
  const count = 3 + Math.floor(rand() * 3);
  for (let i = 0; i < count; i++) {
    const angle = -Math.PI * (0.18 + rand() * 0.64);
    const spd = (55 + rand() * 125) * z;
    sparks.push({ x, y, vx: Math.cos(angle) * spd, vy: Math.sin(angle) * spd });
  }
  splashes.push({ x, y, color, z, age: 0, life: 0.36 + rand() * 0.24, sparks });
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, '#05060d');
  bgGrad.addColorStop(0.65, '#0b0a1c');
  bgGrad.addColorStop(FLOOR_RATIO, '#160d29');
  bgGrad.addColorStop(1, '#060711');

  floorGrad = ctx.createLinearGradient(0, height * FLOOR_RATIO, 0, height);
  floorGrad.addColorStop(0, 'rgba(0, 240, 255, 0.16)');
  floorGrad.addColorStop(0.35, 'rgba(255, 46, 136, 0.12)');
  floorGrad.addColorStop(1, 'rgba(6, 7, 17, 0.92)');
}

function step(dt) {
  const floorY = height * FLOOR_RATIO;
  for (let i = 0; i < STREAK_COUNT; i++) {
    const s = streaks[i];
    const dy = s.speed * dt;
    s.y += dy;
    s.x -= dy * WIND_ANGLE;
    const hitY = floorY + (s.z - 0.35) * (height * 0.12);
    if (s.y >= hitY) {
      if (s.x > -20 && s.x < width + 20) {
        spawnSplash(s.x, hitY, s.color, s.z);
      }
      resetStreak(s, false);
    }
  }
  for (let i = splashes.length - 1; i >= 0; i--) {
    const sp = splashes[i];
    sp.age += dt;
    if (sp.age >= sp.life) {
      splashes.splice(i, 1);
      continue;
    }
    for (let j = 0; j < sp.sparks.length; j++) {
      const d = sp.sparks[j];
      d.vy += 420 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
    }
  }
}

function render() {
  const floorY = height * FLOOR_RATIO;
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle wet horizon glow band
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, floorY, width, height - floorY);

  ctx.strokeStyle = 'rgba(0, 240, 255, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, floorY + 0.5);
  ctx.lineTo(width, floorY + 0.5);
  ctx.stroke();

  // Falling diagonal neon streaks
  ctx.lineCap = 'round';
  for (let i = 0; i < STREAK_COUNT; i++) {
    const s = streaks[i];
    const dx = s.len * WIND_ANGLE;
    const dy = s.len;

    // Outer neon bloom stroke
    ctx.strokeStyle = s.color;
    ctx.globalAlpha = 0.16 * s.z;
    ctx.lineWidth = 4.6 * s.z;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x + dx, s.y - dy);
    ctx.stroke();

    // Bright core streak
    ctx.globalAlpha = 0.55 + 0.4 * s.z;
    ctx.lineWidth = 1.25 * s.z;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x + dx, s.y - dy);
    ctx.stroke();

    // Hot white leading tip
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.7 * s.z;
    ctx.fillRect(s.x - 1, s.y - 1, 2, 2);
  }

  // Bottom splash ripples and upward droplets
  for (let i = 0; i < splashes.length; i++) {
    const sp = splashes[i];
    const p = sp.age / sp.life;
    const alpha = (1 - p) * (0.45 + sp.z * 0.45);
    const rx = (6 + p * 26) * sp.z;
    const ry = rx * 0.28;

    ctx.strokeStyle = sp.color;
    ctx.globalAlpha = alpha * 0.85;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(sp.x, sp.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = sp.color;
    ctx.globalAlpha = alpha;
    for (let j = 0; j < sp.sparks.length; j++) {
      const d = sp.sparks[j];
      ctx.fillRect(d.x - 1.2, d.y - 1.2, 2.4, 2.4);
    }
  }
  ctx.globalAlpha = 1;
}

new ResizeObserver(layout).observe(hero);
layout();
for (let i = 0; i < STREAK_COUNT; i++) resetStreak(streaks[i], true);
for (let k = 0; k < 100; k++) step(1 / 60);
render();

function frame(now) {
  const rawDt = Math.min(0.4, Math.max(0.001, (now - lastMs) / 1000));
  lastMs = now;
  const substeps = Math.max(1, Math.min(20, Math.ceil(rawDt / (1 / 60))));
  const dt = rawDt / substeps;
  for (let s = 0; s < substeps; s++) step(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
