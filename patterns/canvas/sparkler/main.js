/**
 * Sparkler throwing sparks.
 *
 * Traces a glowing handheld sparkler wand along a sweeping figure-eight ribbon (or toward
 * the visitor's pointer), spraying high-velocity golden-white sparks with air drag, gravity,
 * long-exposure light trails and signature dendritic starburst crackles at the end of flight.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPARK_RATE = 460; // sparks emitted per second from the incandescent burn tip
const MAX_SPARKS = 520; // pre-allocated particle pool size
const GRAVITY = 380; // downward acceleration in px/s^2
const AIR_DRAG = 2.6; // exponential velocity damping per second
const CRACKLE_CHANCE = 0.34; // fraction of sparks that branch into dendritic starbursts
const TRAIL_LENGTH = 34; // number of tip samples in the long-exposure ribbon
const WARMUP_SECONDS = 1.6; // seconds simulated before the first painted frame
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let scale = 1;
let simTime = 0;
let emitCarry = 0;

let tipX = 860;
let tipY = 340;
let tipVx = 0;
let tipVy = 0;
let pointerActive = false;
let pointerX = 860;
let pointerY = 340;

let seed = 9157;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Pre-bake core glow and spark halo sprites once for fast software rendering.
function makeGlow(size, stops) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  for (const [offset, color] of stops) grad.addColorStop(offset, color);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

const coreGlow = makeGlow(160, [
  [0, 'rgba(255, 255, 250, 1)'],
  [0.16, 'rgba(255, 240, 185, 0.92)'],
  [0.42, 'rgba(255, 182, 72, 0.42)'],
  [0.75, 'rgba(235, 110, 28, 0.12)'],
  [1, 'rgba(200, 60, 0, 0)'],
]);

const sparkGlow = makeGlow(24, [
  [0, 'rgba(255, 254, 236, 1)'],
  [0.45, 'rgba(255, 206, 102, 0.72)'],
  [1, 'rgba(255, 120, 24, 0)'],
]);

const sparks = [];
let sparkCursor = 0;
for (let i = 0; i < MAX_SPARKS; i++) {
  sparks.push({
    active: false,
    x: 0,
    y: 0,
    px: 0,
    py: 0,
    vx: 0,
    vy: 0,
    age: 0,
    life: 0.5,
    willCrackle: false,
    crackleAngle: 0,
    crackleSize: 0,
    bright: 1,
  });
}

const trail = [];

function targetTip(t) {
  const wide = width >= 900;
  const cx = wide ? width * 0.68 : width * 0.52;
  const cy = wide ? height * 0.46 : height * 0.58;
  const rx = Math.min(width * (wide ? 0.21 : 0.32), 260);
  const ry = Math.min(height * 0.24, 175);
  return {
    x: cx + Math.sin(t * 1.45) * rx,
    y: cy + Math.sin(t * 2.9 + 0.3) * ry * 0.85,
  };
}

function spawnSpark() {
  const s = sparks[sparkCursor];
  sparkCursor = (sparkCursor + 1) % MAX_SPARKS;

  const angle = rand() * Math.PI * 2;
  // Mix of fast sharp streamers and medium glowing embers.
  const speed = (150 + Math.pow(rand(), 0.72) * 460) * scale;
  s.active = true;
  s.x = tipX + (rand() - 0.5) * 4 * scale;
  s.y = tipY + (rand() - 0.5) * 4 * scale;
  s.px = s.x;
  s.py = s.y;
  s.vx = Math.cos(angle) * speed + tipVx * 0.24;
  s.vy = Math.sin(angle) * speed + tipVy * 0.24;
  s.age = 0;
  s.life = 0.24 + rand() * 0.52;
  s.willCrackle = rand() < CRACKLE_CHANCE;
  s.crackleAngle = rand() * Math.PI * 2;
  s.crackleSize = (10 + rand() * 16) * scale;
  s.bright = 0.65 + rand() * 0.35;
}

function stepPhysics(dt) {
  simTime += dt;

  const desired = pointerActive ? { x: pointerX, y: pointerY } : targetTip(simTime);
  const prevTipX = tipX;
  const prevTipY = tipY;
  const follow = pointerActive ? Math.min(1, dt * 11) : Math.min(1, dt * 16);
  tipX += (desired.x - tipX) * follow;
  tipY += (desired.y - tipY) * follow;
  tipVx = (tipX - prevTipX) / dt;
  tipVy = (tipY - prevTipY) / dt;

  trail.push({ x: tipX, y: tipY });
  if (trail.length > TRAIL_LENGTH) trail.shift();

  emitCarry += SPARK_RATE * dt;
  while (emitCarry >= 1) {
    emitCarry -= 1;
    spawnSpark();
  }

  const drag = Math.exp(-AIR_DRAG * dt);
  for (let i = 0; i < MAX_SPARKS; i++) {
    const s = sparks[i];
    if (!s.active) continue;
    s.age += dt;
    if (s.age >= s.life) {
      s.active = false;
      continue;
    }
    s.px = s.x;
    s.py = s.y;
    s.vx *= drag;
    s.vy = s.vy * drag + GRAVITY * scale * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
  }
}

function render() {
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, width, height);

  // Subtle background ambient glow cast by the sparkler onto the dark room.
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 0.42;
  const roomGlow = 560 * scale;
  ctx.drawImage(coreGlow, tipX - roomGlow * 0.5, tipY - roomGlow * 0.5, roomGlow, roomGlow);
  ctx.restore();

  // Handheld sparkler metal wire + gray combustible coating below the burn tip.
  const gripX = width * 0.88;
  const gripY = height * 1.06;
  const dx = tipX - gripX;
  const dy = tipY - gripY;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;
  const coatLen = Math.min(dist * 0.42, 165 * scale);
  const coatStartX = tipX - ux * coatLen;
  const coatStartY = tipY - uy * coatLen;

  // Bare steel handle wire.
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#4b4754';
  ctx.lineWidth = 2.4 * scale;
  ctx.beginPath();
  ctx.moveTo(gripX, gripY);
  ctx.lineTo(coatStartX, coatStartY);
  ctx.stroke();

  // Specular metallic highlight on steel wire.
  ctx.strokeStyle = 'rgba(255, 232, 184, 0.32)';
  ctx.lineWidth = 1 * scale;
  ctx.beginPath();
  ctx.moveTo(gripX - 0.8, gripY);
  ctx.lineTo(coatStartX - 0.8, coatStartY);
  ctx.stroke();

  // Textured pyrotechnic coating approaching the glowing tip.
  ctx.strokeStyle = '#6a6368';
  ctx.lineWidth = 5.4 * scale;
  ctx.beginPath();
  ctx.moveTo(coatStartX, coatStartY);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();

  // Glowing hot slag band just behind the burn front.
  ctx.strokeStyle = '#ff9a38';
  ctx.lineWidth = 5.8 * scale;
  ctx.beginPath();
  ctx.moveTo(tipX - ux * 16 * scale, tipY - uy * 16 * scale);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Long-exposure warm gold light ribbon behind the moving tip.
  if (trail.length > 2) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 1; i < trail.length; i++) {
      const t = i / trail.length;
      ctx.strokeStyle = `rgba(255, 204, 108, ${t * t * 0.42})`;
      ctx.lineWidth = (1.5 + t * 7.5) * scale;
      ctx.beginPath();
      ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
      ctx.lineTo(trail[i].x, trail[i].y);
      ctx.stroke();
    }
  }

  // Draw flying sparks + dendritic starburst crackles.
  ctx.lineCap = 'round';
  for (let i = 0; i < MAX_SPARKS; i++) {
    const s = sparks[i];
    if (!s.active) continue;
    const t = s.age / s.life;
    const fade = Math.max(0, 1 - t);
    const tailX = s.x - s.vx * 0.032;
    const tailY = s.y - s.vy * 0.032;

    // Color shifts from pure white-gold to deep amber as the spark cools.
    const r = 255;
    const g = Math.round(252 - t * 120);
    const b = Math.round(220 - t * 195);

    ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${fade * s.bright})`;
    ctx.lineWidth = Math.max(0.85, (2.1 - t * 1.1) * scale);
    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(s.x, s.y);
    ctx.stroke();

    // Signature sparkler dendritic micro-burst near the end of flight.
    if (s.willCrackle && t > 0.56 && t < 0.94) {
      const burst = Math.sin(((t - 0.56) / 0.38) * Math.PI);
      const prongs = 5;
      const len = s.crackleSize * burst;
      ctx.strokeStyle = `rgba(255, 244, 194, ${burst * 0.92})`;
      ctx.lineWidth = 1.15 * scale;
      ctx.beginPath();
      for (let k = 0; k < prongs; k++) {
        const a = s.crackleAngle + (k / prongs) * Math.PI * 2;
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x + Math.cos(a) * len, s.y + Math.sin(a) * len);
      }
      ctx.stroke();

      const hs = (10 + burst * 10) * scale;
      ctx.globalAlpha = burst * 0.85;
      ctx.drawImage(sparkGlow, s.x - hs * 0.5, s.y - hs * 0.5, hs, hs);
      ctx.globalAlpha = 1;
    }
  }

  // Incandescent burn tip bloom + rotating star-flare needles.
  const pulse = 0.88 + 0.12 * Math.sin(simTime * 34) + 0.08 * Math.cos(simTime * 57);
  const bloom = 148 * scale * pulse;
  ctx.globalAlpha = 0.95;
  ctx.drawImage(coreGlow, tipX - bloom * 0.5, tipY - bloom * 0.5, bloom, bloom);

  ctx.globalAlpha = 0.86;
  ctx.strokeStyle = '#fff9df';
  ctx.lineWidth = 1.6 * scale;
  const rays = 10;
  for (let i = 0; i < rays; i++) {
    const a = simTime * 4.2 + (i / rays) * Math.PI * 2;
    const len = (24 + (i % 2 === 0 ? 28 : 14) + Math.sin(simTime * 27 + i * 3) * 12) * scale;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(tipX + Math.cos(a) * len, tipY + Math.sin(a) * len);
    ctx.stroke();
  }

  ctx.restore();
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.max(0.68, Math.min(1.25, Math.min(width / 1280, height / 720)));

  const start = targetTip(simTime);
  tipX = start.x;
  tipY = start.y;
  trail.length = 0;

  const steps = Math.round(WARMUP_SECONDS / 0.016);
  for (let i = 0; i < steps; i++) stepPhysics(0.016);
  render();
}

hero.addEventListener('pointermove', (e) => {
  const rect = hero.getBoundingClientRect();
  pointerX = e.clientX - rect.left;
  pointerY = e.clientY - rect.top;
  pointerActive = true;
});
hero.addEventListener('pointerleave', () => {
  pointerActive = false;
});

new ResizeObserver(layout).observe(hero);
layout();

let lastTime = performance.now();
function frame(now) {
  const elapsed = Math.min(0.45, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const substeps = Math.max(1, Math.min(20, Math.ceil(elapsed / 0.016)));
  const dt = elapsed / substeps;
  for (let i = 0; i < substeps; i++) stepPhysics(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
