/**
 * Particle Fountain Arc.
 * A steady central fountain launches glowing micro-particles upward into graceful parabolic
 * gravity arcs, with velocity streaks, subtle floor bounces and pre-rendered additive halos.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PARTICLE_COUNT = 420; // pooled active micro-particles
const GRAVITY = 640; // downward acceleration in px/s^2
const LAUNCH_SPEED = 690; // base upward velocity in px/s
const SPREAD = 235; // horizontal velocity envelope in px/s
const BOUNCE = 0.42; // restitution when sparks graze the floor horizon
const FIXED_DT = 1 / 60; // sub-step size for deterministic physics
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let originX = 640;
let floorY = 620;
let simTime = 0;
let lastWall = performance.now() / 1000;

// Deterministic LCG PRNG so initial plumes are well balanced.
let seed = 4219;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}

function makeGlow(inner, mid) {
  const c = document.createElement('canvas');
  c.width = 48;
  c.height = 48;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(24, 24, 0, 24, 24, 24);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.35, mid);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 48, 48);
  return c;
}

const goldGlow = makeGlow('rgba(255, 245, 214, 0.9)', 'rgba(255, 168, 66, 0.36)');
const emberGlow = makeGlow('rgba(255, 200, 120, 0.85)', 'rgba(240, 88, 38, 0.32)');
const nozzleGlow = makeGlow('rgba(255, 232, 175, 0.72)', 'rgba(255, 140, 52, 0.2)');

const particles = [];
for (let i = 0; i < PARTICLE_COUNT; i++) {
  particles.push({
    x: 0, y: 0, px: 0, py: 0,
    vx: 0, vy: 0,
    age: 0, life: 1,
    size: 2,
    hot: 0,
    bounced: false,
  });
}

function spawn(p, time) {
  const heightScale = Math.max(0.72, Math.min(1.15, height / 720));
  // Subtle harmonic sway shifts the jet rhythm visibly across frames.
  const sway = Math.sin(time * 2.4) * 52;
  const burst = 0.92 + 0.14 * Math.sin(time * 3.7);
  const spreadSign = rand() * 2 - 1;
  // Slightly bias distribution so outer parabolic arcs read cleanly.
  const spreadCurve = Math.sign(spreadSign) * Math.pow(Math.abs(spreadSign), 0.78);
  p.x = originX + (rand() - 0.5) * 8;
  p.y = floorY - 6;
  p.px = p.x;
  p.py = p.y;
  p.vx = (spreadCurve * SPREAD + sway) * heightScale;
  p.vy = -(LAUNCH_SPEED * (0.76 + rand() * 0.36) * burst) * heightScale;
  p.age = 0;
  p.life = 1.9 + rand() * 1.15;
  p.size = 1.5 + rand() * 2.4;
  p.hot = rand();
  p.bounced = false;
}

function stepPhysics(dt) {
  simTime += dt;
  const g = GRAVITY * Math.max(0.72, Math.min(1.15, height / 720));
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const p = particles[i];
    p.age += dt;
    if (p.age >= p.life) {
      spawn(p, simTime);
      continue;
    }
    p.px = p.x;
    p.py = p.y;
    p.vy += g * dt;
    p.vx *= 1 - 0.12 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    if (p.y >= floorY) {
      p.y = floorY;
      p.vy = -Math.abs(p.vy) * BOUNCE;
      p.vx *= 0.82;
      p.bounced = true;
    }
  }
}

let bgGrad = null;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  originX = width * 0.54;
  floorY = height * 0.88;

  bgGrad = ctx.createRadialGradient(originX, floorY, 20, originX, height * 0.52, Math.max(width, height) * 0.75);
  bgGrad.addColorStop(0, '#22150d');
  bgGrad.addColorStop(0.45, '#120d0a');
  bgGrad.addColorStop(1, '#0b0908');
}

function warmStart() {
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    spawn(particles[i], 0);
    // Stagger initial ages across the full lifetime so the plume is lush immediately.
    const advance = (i / PARTICLE_COUNT) * particles[i].life;
    const steps = Math.ceil(advance / FIXED_DT);
    const dt = advance / Math.max(1, steps);
    const g = GRAVITY * Math.max(0.72, Math.min(1.15, height / 720));
    const p = particles[i];
    for (let s = 0; s < steps; s++) {
      p.px = p.x;
      p.py = p.y;
      p.vy += g * dt;
      p.vx *= 1 - 0.12 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y >= floorY) {
        p.y = floorY;
        p.vy = -Math.abs(p.vy) * BOUNCE;
        p.vx *= 0.82;
        p.bounced = true;
      }
    }
    p.age = advance;
  }
}

function render() {
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Horizon floor line and subtle surface reflection zone.
  const floorGrad = ctx.createLinearGradient(0, floorY, 0, height);
  floorGrad.addColorStop(0, 'rgba(255, 178, 92, 0.12)');
  floorGrad.addColorStop(1, 'rgba(11, 9, 8, 0.95)');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, floorY, width, height - floorY);

  ctx.strokeStyle = 'rgba(255, 200, 128, 0.24)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(width * 0.06, floorY + 0.5);
  ctx.lineTo(width * 0.94, floorY + 0.5);
  ctx.stroke();

  // Central luminous fountain nozzle bloom.
  ctx.globalCompositeOperation = 'lighter';
  const pulse = 90 + Math.sin(simTime * 5.2) * 14;
  ctx.globalAlpha = 0.85;
  ctx.drawImage(nozzleGlow, originX - pulse, floorY - pulse * 0.9, pulse * 2, pulse * 1.4);

  // Draw parabolic particle arcs as glowing streaks + soft micro-halos.
  ctx.lineCap = 'round';
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const p = particles[i];
    const progress = p.age / p.life;
    const fade = Math.sin(Math.min(1, progress * 5) * Math.PI * 0.5) * Math.pow(1 - progress, 1.35);
    if (fade <= 0.02) continue;

    // Velocity-scaled parabolic tail.
    const tailX = p.x - p.vx * 0.036;
    const tailY = p.y - p.vy * 0.036;

    const r = 255;
    const g = Math.round(132 + (1 - progress) * 112);
    const b = Math.round(52 + (1 - progress) * (p.hot > 0.45 ? 165 : 75));

    ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${(fade * 0.88).toFixed(3)})`;
    ctx.lineWidth = p.size * (0.7 + (1 - progress) * 0.5);
    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();

    const halo = p.size * (3.8 + (1 - progress) * 2.2);
    ctx.globalAlpha = fade * 0.72;
    ctx.drawImage(p.hot > 0.42 ? goldGlow : emberGlow, p.x - halo, p.y - halo, halo * 2, halo * 2);

    // Subtle mirror reflection shimmer below floor for low particles.
    const aboveFloor = floorY - p.y;
    if (aboveFloor >= 0 && aboveFloor < 95) {
      const reflY = floorY + aboveFloor * 0.55;
      const reflAlpha = (1 - aboveFloor / 95) * fade * 0.22;
      ctx.globalAlpha = reflAlpha;
      ctx.drawImage(emberGlow, p.x - halo * 0.9, reflY - halo * 0.45, halo * 1.8, halo * 0.9);
    }
  }

  // Crisp hot emitter core at nozzle aperture.
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#fff5db';
  ctx.beginPath();
  ctx.ellipse(originX, floorY - 2, 18, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
}

new ResizeObserver(() => {
  layout();
  warmStart();
  render();
}).observe(hero);

layout();
warmStart();
render();

function frame(now) {
  const wall = now / 1000;
  const elapsed = Math.min(0.4, Math.max(0, wall - lastWall));
  lastWall = wall;
  const steps = Math.max(1, Math.min(24, Math.ceil(elapsed / FIXED_DT)));
  const subDt = elapsed / steps;
  for (let s = 0; s < steps; s++) stepPhysics(subDt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
