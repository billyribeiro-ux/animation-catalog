/**
 * Gravity well particles.
 *
 * Simulates ambient drifting particles on a 2D canvas that bend into tangential orbits and
 * accelerate smoothly toward the pointer when inside WELL_RADIUS. Uses a pre-rendered
 * offscreen glow sprite for the attractor core so software rendering stays crisp and fast.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PARTICLE_COUNT = 320; // total orbiting bodies on screen
const WELL_RADIUS = 320; // px influence radius of the gravitational attractor
const GRAVITY = 520; // inward radial acceleration strength
const SWIRL = 340; // tangential orbital acceleration around the pointer
const DRAG = 0.965; // velocity damping per 60fps step
const MAX_SPEED = 420; // px/s speed clamp near the core
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const readout = document.querySelector('[data-readout]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
const pointer = { x: 0, y: 0, active: false, strength: 0 };

// Deterministic seeded generator so the initial ambient starfield is balanced.
let seed = 42;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}

// Pre-render the soft attractor aura once to an offscreen canvas (no per-frame gradient allocations).
const glowSprite = document.createElement('canvas');
glowSprite.width = 256;
glowSprite.height = 256;
const gctx = glowSprite.getContext('2d');
const wellGrad = gctx.createRadialGradient(128, 128, 4, 128, 128, 128);
wellGrad.addColorStop(0, 'rgba(255, 206, 134, 0.42)');
wellGrad.addColorStop(0.28, 'rgba(116, 206, 255, 0.2)');
wellGrad.addColorStop(0.62, 'rgba(72, 118, 255, 0.06)');
wellGrad.addColorStop(1, 'rgba(6, 8, 17, 0)');
gctx.fillStyle = wellGrad;
gctx.fillRect(0, 0, 256, 256);

const particles = [];

function initParticles() {
  particles.length = 0;
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const x = rand() * width;
    const y = rand() * height;
    const angle = rand() * Math.PI * 2;
    const speed = 14 + rand() * 26;
    particles.push({
      x,
      y,
      px: x,
      py: y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 1.4 + rand() * 2.1,
      hue: rand(),
    });
  }
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (particles.length === 0) initParticles();
}

resize();
window.addEventListener('resize', resize);

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  pointer.x = event.clientX - rect.left;
  pointer.y = event.clientY - rect.top;
  pointer.active = true;
});

stage.addEventListener('pointerleave', () => {
  pointer.active = false;
});

let lastTime = performance.now();

function frame(now) {
  const elapsed = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const time = now / 1000;

  pointer.strength += ((pointer.active ? 1 : 0) - pointer.strength) * Math.min(1, elapsed * 8);

  const steps = Math.max(1, Math.ceil(elapsed / 0.016));
  const dt = elapsed / steps;
  const stepDrag = Math.pow(DRAG, dt * 60);

  let captured = 0;

  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    p.px = p.x;
    p.py = p.y;
    let pullEnergy = 0;

    for (let s = 0; s < steps; s++) {
      if (pointer.active) {
        const dx = pointer.x - p.x;
        const dy = pointer.y - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist < WELL_RADIUS) {
          const safe = Math.max(dist, 26);
          const falloff = 1 - dist / WELL_RADIUS;
          const nx = dx / safe;
          const ny = dy / safe;
          // Tangential orbit component keeps particles swirling instead of collapsing to a single dot.
          const tx = -ny;
          const ty = nx;
          const radial = dist < 44 ? -GRAVITY * 0.45 : GRAVITY * falloff;
          const tang = SWIRL * Math.pow(falloff, 0.7);
          p.vx += (nx * radial + tx * tang) * dt;
          p.vy += (ny * radial + ty * tang) * dt;
          pullEnergy = Math.max(pullEnergy, falloff);
        }
      }

      p.vx *= stepDrag;
      p.vy *= stepDrag;

      // Preserve gentle ambient drift velocity when outside the well.
      const spd = Math.hypot(p.vx, p.vy);
      if (spd < 18) {
        const driftAngle = p.hue * Math.PI * 2 + time * 0.25;
        p.vx += Math.cos(driftAngle) * 14 * dt;
        p.vy += Math.sin(driftAngle) * 14 * dt;
      } else if (spd > MAX_SPEED) {
        p.vx = (p.vx / spd) * MAX_SPEED;
        p.vy = (p.vy / spd) * MAX_SPEED;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.x < -20) p.x = width + 20;
      if (p.x > width + 20) p.x = -20;
      if (p.y < -20) p.y = height + 20;
      if (p.y > height + 20) p.y = -20;
    }

    p.energy = pullEnergy;
    if (pullEnergy > 0.08) captured++;
  }

  ctx.clearRect(0, 0, width, height);

  // Draw gravitational attractor rings and pre-rendered soft glow.
  if (pointer.strength > 0.01) {
    ctx.save();
    ctx.globalAlpha = pointer.strength;
    const size = WELL_RADIUS * 1.45;
    ctx.drawImage(glowSprite, pointer.x - size * 0.5, pointer.y - size * 0.5, size, size);

    ctx.strokeStyle = 'rgba(124, 216, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 8]);
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, WELL_RADIUS * 0.78, 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(246, 183, 107, 0.45)';
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 44, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#ffdfae';
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Draw velocity-stretched orbital streaks and bright particle heads.
  ctx.lineCap = 'round';
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    const e = p.energy || 0;
    const spd = Math.hypot(p.vx, p.vy);
    const trailLen = Math.min(34, spd * 0.085);
    const dirX = spd > 0.1 ? p.vx / spd : 0;
    const dirY = spd > 0.1 ? p.vy / spd : 0;

    const r = Math.round(132 + 123 * e);
    const g = Math.round(188 + 44 * e - 30 * (1 - p.hue) * (1 - e));
    const b = Math.round(255 - 125 * e);
    const alpha = 0.42 + 0.56 * e;

    if (trailLen > 2) {
      ctx.beginPath();
      ctx.moveTo(p.x - dirX * trailLen, p.y - dirY * trailLen);
      ctx.lineTo(p.x, p.y);
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${(alpha * 0.72).toFixed(3)})`;
      ctx.lineWidth = p.size * (0.75 + e * 0.5);
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (0.9 + e * 0.65), 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
    ctx.fill();
  }

  const mode = pointer.active ? 'WELL ACTIVE' : 'AMBIENT';
  readout.textContent = `CAPTURED ${String(captured).padStart(3, '0')} · ${mode}`;

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
