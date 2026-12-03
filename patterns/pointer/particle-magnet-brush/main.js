/**
 * Particle magnet brush.
 *
 * Resting particles distributed across the stage flock briskly into a tight swirling luminous
 * halo around the moving pointer, leaving a subtle swept void behind them before returning
 * smoothly to equilibrium.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PARTICLE_COUNT = 1350; // total particles across the canvas
const MAGNET_RADIUS = 370; // capture radius pulling resting particles toward the pointer
const HALO_RADIUS = 76; // tight orbital ring radius around the pointer in px
const ATTRACT_STRENGTH = 42; // brisk acceleration into the luminous halo ring
const SWIRL_SPEED = 4.2; // tangential orbital angular speed inside the halo
const HOME_SPRING = 7.5; // spring rate returning released particles to their resting spots
const DAMPING = 5.4; // velocity damping
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const capturedEl = document.querySelector('[data-captured]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Pre-bake glowing particle sprites + halo aura sprite once (never allocate gradients in RAF).
function makeGlowSprite(size, inner, mid, outer) {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const g = off.getContext('2d');
  const h = size / 2;
  const grad = g.createRadialGradient(h, h, 0, h, h, h);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.35, mid);
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return off;
}

const restSprite = makeGlowSprite(16, 'rgba(195, 224, 255, 0.9)', 'rgba(92, 162, 255, 0.28)', 'rgba(92, 162, 255, 0)');
const cyanSprite = makeGlowSprite(18, 'rgba(220, 252, 255, 0.95)', 'rgba(64, 224, 255, 0.42)', 'rgba(64, 224, 255, 0)');
const goldSprite = makeGlowSprite(18, 'rgba(255, 245, 214, 0.95)', 'rgba(255, 184, 88, 0.44)', 'rgba(255, 184, 88, 0)');
const haloAura = makeGlowSprite(256, 'rgba(92, 225, 255, 0.16)', 'rgba(54, 152, 255, 0.06)', 'rgba(54, 152, 255, 0)');

let width = 1280;
let height = 720;
const particles = [];
const pointer = { x: -9999, y: -9999, smoothX: -9999, smoothY: -9999, active: false, energy: 0 };

let seed = 9187;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

function buildParticles() {
  seed = 9187;
  particles.length = 0;
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const hx = rand() * width;
    const hy = rand() * height;
    particles.push({
      x: hx,
      y: hy,
      hx,
      hy,
      vx: 0,
      vy: 0,
      angle: rand() * Math.PI * 2,
      ringJitter: (rand() - 0.5) * 44,
      size: 2.6 + rand() * 3.4,
      warm: rand() > 0.68,
      charge: 0,
      phase: rand() * Math.PI * 2,
    });
  }
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildParticles();
}

function stepPhysics(dt, time) {
  if (pointer.active) {
    const pk = 1 - Math.exp(-18 * dt);
    pointer.smoothX += (pointer.x - pointer.smoothX) * pk;
    pointer.smoothY += (pointer.y - pointer.smoothY) * pk;
    pointer.energy = Math.min(1, pointer.energy + dt * 4.5);
  } else {
    pointer.energy = Math.max(0, pointer.energy - dt * 2.5);
  }

  let captured = 0;
  const px = pointer.smoothX;
  const py = pointer.smoothY;
  const damp = Math.exp(-DAMPING * dt);

  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    const homeDist = pointer.active ? Math.hypot(p.hx - px, p.hy - py) : Infinity;
    const curDist = pointer.active ? Math.hypot(p.x - px, p.y - py) : Infinity;
    const inside = pointer.active && (homeDist < MAGNET_RADIUS || curDist < MAGNET_RADIUS * 0.85);

    if (inside) {
      captured++;
      p.angle += SWIRL_SPEED * dt * (p.warm ? -1.15 : 1);
      const targetR = HALO_RADIUS + p.ringJitter;
      const gx = px + Math.cos(p.angle) * targetR;
      const gy = py + Math.sin(p.angle) * targetR;
      p.vx = (p.vx + (gx - p.x) * ATTRACT_STRENGTH * dt) * damp;
      p.vy = (p.vy + (gy - p.y) * ATTRACT_STRENGTH * dt) * damp;
      p.charge = Math.min(1, p.charge + dt * 5.2);
    } else {
      const driftX = Math.cos(time * 0.55 + p.phase) * 5;
      const driftY = Math.sin(time * 0.48 + p.phase * 1.2) * 5;
      p.vx = (p.vx + (p.hx + driftX - p.x) * HOME_SPRING * dt) * damp;
      p.vy = (p.vy + (p.hy + driftY - p.y) * HOME_SPRING * dt) * damp;
      p.charge = Math.max(0, p.charge - dt * 3.0);
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }

  capturedEl.textContent = String(captured).padStart(3, '0');
}

function draw() {
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, width, height);

  if (pointer.energy > 0.01) {
    const auraR = HALO_RADIUS * 3.2;
    ctx.globalAlpha = pointer.energy;
    ctx.drawImage(haloAura, pointer.smoothX - auraR, pointer.smoothY - auraR, auraR * 2, auraR * 2);

    ctx.beginPath();
    ctx.arc(pointer.smoothX, pointer.smoothY, HALO_RADIUS, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(130, 240, 255, ${(0.34 * pointer.energy).toFixed(2)})`;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  ctx.globalCompositeOperation = 'lighter';

  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    const c = p.charge;
    const s = p.size * (0.95 + c * 0.55);

    if (c > 0.15) {
      const speed = Math.hypot(p.vx, p.vy);
      if (speed > 38) {
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.042, p.y - p.vy * 0.042);
        ctx.strokeStyle = p.warm ? `rgba(255, 196, 110, ${(0.34 * c).toFixed(2)})` : `rgba(98, 232, 255, ${(0.36 * c).toFixed(2)})`;
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
      ctx.globalAlpha = 0.24 + c * 0.34;
      const sprite = p.warm ? goldSprite : cyanSprite;
      ctx.drawImage(sprite, p.x - s, p.y - s, s * 2, s * 2);
    } else {
      ctx.globalAlpha = 0.52;
      ctx.drawImage(restSprite, p.x - s * 0.85, p.y - s * 0.85, s * 1.7, s * 1.7);
    }
  }

  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

stage.addEventListener('pointermove', (e) => {
  const rect = stage.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;
  if (!pointer.active) {
    pointer.smoothX = px;
    pointer.smoothY = py;
  }
  pointer.x = px;
  pointer.y = py;
  pointer.active = true;
});

stage.addEventListener('pointerleave', () => {
  pointer.active = false;
});

new ResizeObserver(resize).observe(stage);
resize();
draw();

let last = performance.now();
function frame(now) {
  const elapsed = Math.min(0.25, (now - last) / 1000);
  last = now;
  const steps = Math.max(1, Math.ceil(elapsed / (1 / 60)));
  const subDt = elapsed / steps;
  for (let s = 0; s < steps; s++) {
    stepPhysics(subDt, now / 1000);
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
