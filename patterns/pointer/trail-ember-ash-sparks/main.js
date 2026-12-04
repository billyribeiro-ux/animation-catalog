/**
 * Ember trail: glowing embers pinch off behind the pointer as it travels, flicker, rise on
 * heat and cool from bright yellow to deep red before going out, while the odd grey ash
 * flake drifts down through them. A warm glow also follows the pointer like a torch held
 * over coals, and embers keep breathing up from the bottom edge when the pointer rests.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPAWN_DISTANCE = 22; // px of pointer travel per ember
const EMBER_LIFE = [1.3, 2.4]; // s, lifetime range of an ember
const BUOYANCY = 46; // px/s² upward pull as the ember heats
const FLICKER_FREQ = 13; // rad/s of the brightness flicker
const ASH_CHANCE = 0.16; // share of spawns that drop an ash flake instead
const AMBIENT_RATE = 7; // embers per second drifting up from the bottom edge
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
new ResizeObserver(resize).observe(stage);
resize();

// One soft glow sprite, drawn once and blitted per particle — cheap under software rendering.
const glow = document.createElement('canvas');
glow.width = glow.height = 64;
{
  const g = glow.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255, 196, 120, 0.85)');
  grad.addColorStop(0.4, 'rgba(255, 130, 40, 0.28)');
  grad.addColorStop(1, 'rgba(255, 80, 20, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
}

const rand = (min, max) => min + Math.random() * (max - min);
const particles = [];
const pointer = { x: -400, y: -400, gx: -400, gy: -400, seen: false };
let last = null;
let travelled = 0;
let ambientDebt = 0;
let lastFrameMs = performance.now();

function spawnEmber(x, y, ambient = false) {
  particles.push({
    kind: 'ember',
    x,
    y,
    vx: rand(-26, 26),
    vy: ambient ? rand(-62, -34) : rand(-14, 26),
    born: performance.now() / 1000,
    life: rand(EMBER_LIFE[0], EMBER_LIFE[1]) * (ambient ? 1.5 : 1),
    size: rand(2.2, 4.6),
    ff: rand(FLICKER_FREQ * 0.6, FLICKER_FREQ * 1.4),
    ph: rand(0, Math.PI * 2),
  });
}

function spawnAsh(x, y) {
  particles.push({
    kind: 'ash',
    x,
    y,
    vx: rand(-10, 10),
    vy: rand(16, 40),
    born: performance.now() / 1000,
    life: rand(1.8, 3.2),
    size: rand(1.4, 2.6),
    ph: rand(0, Math.PI * 2),
  });
}

window.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  pointer.x = x;
  pointer.y = y;
  if (!pointer.seen) {
    pointer.gx = x;
    pointer.gy = y;
    pointer.seen = true;
  }
  if (last) travelled += Math.hypot(x - last.x, y - last.y);
  last = { x, y };
  while (travelled >= SPAWN_DISTANCE) {
    travelled -= SPAWN_DISTANCE;
    const jx = x + rand(-8, 8);
    const jy = y + rand(-8, 8);
    if (Math.random() < ASH_CHANCE) spawnAsh(jx, jy);
    else spawnEmber(jx, jy);
  }
});

function frame(nowMs) {
  const dt = Math.min(0.1, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
  lastFrameMs = nowMs;
  const now = nowMs / 1000;

  ambientDebt += dt * AMBIENT_RATE;
  while (ambientDebt >= 1) {
    ambientDebt -= 1;
    spawnEmber(rand(0, width), height + 8, true);
  }

  const ease = Math.min(1, dt * 5);
  pointer.gx += (pointer.x - pointer.gx) * ease;
  pointer.gy += (pointer.y - pointer.gy) * ease;

  ctx.clearRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'lighter';
  if (pointer.seen) {
    ctx.globalAlpha = 0.16;
    ctx.drawImage(glow, pointer.gx - 130, pointer.gy - 130, 260, 260);
    ctx.globalAlpha = 0.09;
    ctx.drawImage(glow, pointer.gx - 220, pointer.gy - 220, 440, 440);
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    const age = now - p.born;
    if (age >= p.life) {
      particles.splice(i, 1);
      continue;
    }
    const t = age / p.life;
    if (p.kind === 'ember') {
      p.vx += Math.sin(age * 3.1 + p.ph) * 22 * dt;
      p.vy -= BUOYANCY * dt * (0.4 + t);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const flicker = 0.62 + 0.38 * Math.sin(age * p.ff + p.ph);
      const alpha = Math.pow(1 - t, 1.35) * flicker;
      const halo = p.size * (5 + 5 * t);
      ctx.globalAlpha = alpha * 0.5;
      ctx.drawImage(glow, p.x - halo, p.y - halo, halo * 2, halo * 2);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = `hsl(${Math.round(44 - 30 * t)} 100% ${Math.round(66 - 26 * t)}%)`;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    } else {
      p.vx += Math.sin(age * 2.2 + p.ph) * 16 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 0.5 * Math.sin(Math.PI * Math.min(1, t));
      ctx.fillStyle = '#b9ac9d';
      ctx.fillRect(p.x, p.y, p.size, p.size);
      ctx.globalCompositeOperation = 'lighter';
    }
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
