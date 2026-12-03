/**
 * Soft translucent iridescent soap bubbles drifting, colliding elastically, and wobbling
 * inside a framed dark studio chamber. Bubble bases are pre-baked to offscreen glow canvases
 * while deformed harmonic rims and specular glints animate in wall-clock substeps.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BUBBLE_COUNT = 26; // total drifting soap bubbles
const MIN_RADIUS = 26; // px smallest bubble radius
const MAX_RADIUS = 84; // px largest bubble radius
const DRIFT_SPEED = 95; // px/sec baseline drift speed
const WOBBLE_DAMP = 1.9; // wobble decay rate per second
const WOBBLE_IMPULSE = 0.16; // radial wobble added on collision
const FRAME_INSET = 34; // px studio chamber wall inset
const SUBSTEP = 1 / 60; // fixed physics substep in seconds
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let collisions = 0;

// Deterministic PRNG for balanced studio composition
let seed = 4217;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Pre-bake 3 iridescent translucent bubble body sprites so the frame loop allocates zero gradients
const SPRITE_SIZE = 200;
const PALETTES = [
  ['rgba(122, 238, 255, 0.24)', 'rgba(214, 152, 255, 0.28)', 'rgba(255, 206, 158, 0.16)'],
  ['rgba(255, 148, 214, 0.24)', 'rgba(130, 224, 255, 0.28)', 'rgba(168, 255, 214, 0.16)'],
  ['rgba(154, 255, 224, 0.22)', 'rgba(166, 178, 255, 0.30)', 'rgba(255, 170, 210, 0.18)'],
];
const sprites = PALETTES.map(([c1, c2, c3]) => {
  const off = document.createElement('canvas');
  off.width = SPRITE_SIZE;
  off.height = SPRITE_SIZE;
  const c = off.getContext('2d');
  const half = SPRITE_SIZE / 2;
  const r = half - 6;

  // Inner translucent thin-film rim gradient
  const g = c.createRadialGradient(half - r * 0.22, half - r * 0.25, r * 0.08, half, half, r);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.02)');
  g.addColorStop(0.58, 'rgba(160, 190, 255, 0.04)');
  g.addColorStop(0.84, c1);
  g.addColorStop(0.95, c2);
  g.addColorStop(1, 'rgba(255, 255, 255, 0.02)');
  c.fillStyle = g;
  c.beginPath();
  c.arc(half, half, r, 0, Math.PI * 2);
  c.fill();

  // Secondary chromatic caustic lobe opposite the key light
  const g2 = c.createRadialGradient(half + r * 0.36, half + r * 0.38, 2, half + r * 0.24, half + r * 0.24, r * 0.72);
  g2.addColorStop(0, c3);
  g2.addColorStop(0.6, 'rgba(255, 255, 255, 0)');
  c.fillStyle = g2;
  c.beginPath();
  c.arc(half, half, r, 0, Math.PI * 2);
  c.fill();

  return off;
});

const bubbles = [];
function initBubbles() {
  bubbles.length = 0;
  for (let i = 0; i < BUBBLE_COUNT; i++) {
    const r = MIN_RADIUS + Math.pow(rand(), 1.3) * (MAX_RADIUS - MIN_RADIUS);
    const angle = rand() * Math.PI * 2;
    const speed = DRIFT_SPEED * (0.65 + rand() * 0.75);
    let x = FRAME_INSET + r + rand() * Math.max(80, width - (FRAME_INSET + r) * 2);
    let y = FRAME_INSET + r + rand() * Math.max(80, height - (FRAME_INSET + r) * 2);
    // Keep initial spawn gently separated from overlaps
    for (let tries = 0; tries < 18; tries++) {
      let ok = true;
      for (const b of bubbles) {
        if (Math.hypot(x - b.x, y - b.y) < r + b.r + 6) {
          ok = false;
          break;
        }
      }
      if (ok) break;
      x = FRAME_INSET + r + rand() * Math.max(80, width - (FRAME_INSET + r) * 2);
      y = FRAME_INSET + r + rand() * Math.max(80, height - (FRAME_INSET + r) * 2);
    }
    bubbles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r,
      mass: r * r,
      sprite: sprites[i % sprites.length],
      hue: rand() * 360,
      wobble: 0.045 + rand() * 0.04,
      wobblePhase: rand() * Math.PI * 2,
      wobbleAngle: rand() * Math.PI * 2,
      wobbleFreq: 4.5 + rand() * 2.5,
    });
  }
}

let bgGrad = null;
function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  bgGrad = ctx.createRadialGradient(width * 0.62, height * 0.25, 20, width * 0.55, height * 0.5, Math.max(width, height) * 0.85);
  bgGrad.addColorStop(0, '#191d2b');
  bgGrad.addColorStop(0.55, '#0e1018');
  bgGrad.addColorStop(1, '#08090d');
  if (bubbles.length === 0) initBubbles();
}

function step(dt) {
  const minX = FRAME_INSET;
  const maxX = width - FRAME_INSET;
  const minY = FRAME_INSET;
  const maxY = height - FRAME_INSET;

  for (const b of bubbles) {
    // Gentle buoyancy swirl keeps the raft constantly gliding
    b.vx += Math.sin(b.y * 0.008 + b.wobblePhase) * 14 * dt;
    b.vy += Math.cos(b.x * 0.008 + b.wobblePhase) * 14 * dt;
    const sp = Math.hypot(b.vx, b.vy);
    const maxSp = DRIFT_SPEED * 1.9;
    const minSp = DRIFT_SPEED * 0.55;
    if (sp > maxSp) {
      b.vx = (b.vx / sp) * maxSp;
      b.vy = (b.vy / sp) * maxSp;
    } else if (sp < minSp && sp > 0.001) {
      b.vx = (b.vx / sp) * minSp;
      b.vy = (b.vy / sp) * minSp;
    }

    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.wobblePhase += b.wobbleFreq * dt;
    b.hue = (b.hue + 28 * dt) % 360;
    b.wobble = Math.max(0.025, b.wobble * Math.exp(-WOBBLE_DAMP * dt));

    // Elastic chamber walls
    if (b.x - b.r < minX) {
      b.x = minX + b.r;
      b.vx = Math.abs(b.vx);
      b.wobble = Math.min(0.2, b.wobble + WOBBLE_IMPULSE * 0.7);
      b.wobbleAngle = 0;
    } else if (b.x + b.r > maxX) {
      b.x = maxX - b.r;
      b.vx = -Math.abs(b.vx);
      b.wobble = Math.min(0.2, b.wobble + WOBBLE_IMPULSE * 0.7);
      b.wobbleAngle = 0;
    }
    if (b.y - b.r < minY) {
      b.y = minY + b.r;
      b.vy = Math.abs(b.vy);
      b.wobble = Math.min(0.2, b.wobble + WOBBLE_IMPULSE * 0.7);
      b.wobbleAngle = Math.PI * 0.5;
    } else if (b.y + b.r > maxY) {
      b.y = maxY - b.r;
      b.vy = -Math.abs(b.vy);
      b.wobble = Math.min(0.2, b.wobble + WOBBLE_IMPULSE * 0.7);
      b.wobbleAngle = Math.PI * 0.5;
    }
  }

  // Pairwise elastic collisions
  for (let i = 0; i < bubbles.length; i++) {
    const a = bubbles[i];
    for (let j = i + 1; j < bubbles.length; j++) {
      const b = bubbles[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = a.r + b.r;
      if (dist > 0.001 && dist < minDist) {
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = (minDist - dist) * 0.52;
        const totalMass = a.mass + b.mass;
        a.x -= nx * overlap * (b.mass / totalMass) * 2;
        a.y -= ny * overlap * (b.mass / totalMass) * 2;
        b.x += nx * overlap * (a.mass / totalMass) * 2;
        b.y += ny * overlap * (a.mass / totalMass) * 2;

        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const velAlongNormal = rvx * nx + rvy * ny;
        if (velAlongNormal < 0) {
          const impulse = (-1.96 * velAlongNormal) / (1 / a.mass + 1 / b.mass);
          a.vx -= (impulse / a.mass) * nx;
          a.vy -= (impulse / a.mass) * ny;
          b.vx += (impulse / b.mass) * nx;
          b.vy += (impulse / b.mass) * ny;
          const impactAngle = Math.atan2(ny, nx);
          a.wobble = Math.min(0.22, a.wobble + WOBBLE_IMPULSE);
          b.wobble = Math.min(0.22, b.wobble + WOBBLE_IMPULSE);
          a.wobbleAngle = impactAngle;
          b.wobbleAngle = impactAngle;
          collisions++;
        }
      }
    }
  }
}

function drawBubble(b) {
  const stretch = Math.sin(b.wobblePhase) * b.wobble;
  const sx = 1 + stretch;
  const sy = 1 - stretch * 0.85;

  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.wobbleAngle);
  ctx.scale(sx, sy);

  // Translucent iridescent body sprite
  const d = b.r * 2.08;
  ctx.drawImage(b.sprite, -d * 0.5, -d * 0.5, d, d);

  // Iridescent thin-film rim stroke
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = `hsla(${b.hue}, 92%, 78%, 0.62)`;
  ctx.beginPath();
  ctx.arc(0, 0, b.r * 0.985, 0, Math.PI * 2);
  ctx.stroke();

  // Secondary opposite chromatic rim arc
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = `hsla(${(b.hue + 145) % 360}, 95%, 76%, 0.42)`;
  ctx.beginPath();
  ctx.arc(0, 0, b.r * 0.94, 0.35, 1.95);
  ctx.stroke();

  ctx.restore();

  // Crisp studio key-light specular highlight (unrotated so light stays top-left)
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = Math.max(2, b.r * 0.065);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, b.r * 0.76, -2.55, -1.85);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.beginPath();
  ctx.arc(-b.r * 0.48, -b.r * 0.46, Math.max(2.2, b.r * 0.06), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function render() {
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(28, 28, width - 56, height - 56, 18);
  ctx.clip();
  for (const b of bubbles) drawBubble(b);
  ctx.restore();

  readout.textContent = `${BUBBLE_COUNT} membranes · ${String(collisions).padStart(3, '0')} impacts`;
}

new ResizeObserver(layout).observe(hero);
layout();
// Warm up slightly so velocities and wobbles look natural on frame 0
for (let i = 0; i < 20; i++) step(SUBSTEP);
render();

let last = performance.now();
function frame(now) {
  let elapsed = Math.min(0.35, Math.max(0, (now - last) / 1000));
  last = now;
  while (elapsed >= SUBSTEP) {
    step(SUBSTEP);
    elapsed -= SUBSTEP;
  }
  if (elapsed > 0.001) step(elapsed);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
