/**
 * Swirling vortex particles: micro-particles drift gently across a dark studio field and whip
 * into tangential orbits with stretched motion streaks around the moving pointer.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PARTICLE_COUNT = 1300; // micro-dust motes (well within software rendering budget)
const VORTEX_RADIUS = 245; // px outer capture radius of the vortex field
const EYE_RADIUS = 38; // px calm eye radius at the center of the swirl
const SWIRL_FORCE = 1650; // tangential angular acceleration inside the vortex
const RADIAL_PULL = 520; // gentle inward containment toward the swirl ring
const DRAG = 2.6; // velocity damping per second
const FOLLOW_SPEED = 11; // pointer tracking smoothing rate
const STREAK_SCALE = 0.042; // seconds of velocity used to elongate fast vortex motes
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const countEl = document.querySelector('[data-count]');
const stateEl = document.querySelector('[data-state]');
countEl.textContent = String(PARTICLE_COUNT);

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;

// Pre-bake one soft warm amber vortex halo offscreen so the loop does zero allocations.
const haloSprite = (() => {
  const size = 256;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  const c = size / 2;
  const g = octx.createRadialGradient(c, c, c * 0.08, c, c, c);
  g.addColorStop(0, 'rgba(18, 12, 8, 0)');
  g.addColorStop(0.24, 'rgba(244, 186, 102, 0.22)');
  g.addColorStop(0.55, 'rgba(218, 114, 58, 0.09)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  octx.fillStyle = g;
  octx.fillRect(0, 0, size, size);
  return off;
})();

const COLORS = ['#f8e6c8', '#f2bf72', '#e48d4a', '#cfa47e'];
const px = new Float32Array(PARTICLE_COUNT);
const py = new Float32Array(PARTICLE_COUNT);
const vx = new Float32Array(PARTICLE_COUNT);
const vy = new Float32Array(PARTICLE_COUNT);
const pSize = new Float32Array(PARTICLE_COUNT);
const pPhase = new Float32Array(PARTICLE_COUNT);
const pColor = new Uint8Array(PARTICLE_COUNT);

let seed = 3191;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

let initialized = false;
function initParticles() {
  seed = 3191;
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    px[i] = rand() * width;
    py[i] = rand() * height;
    const ang = rand() * Math.PI * 2;
    const spd = 8 + rand() * 18;
    vx[i] = Math.cos(ang) * spd;
    vy[i] = Math.sin(ang) * spd;
    pSize[i] = 1.0 + rand() * 1.8;
    pPhase[i] = rand() * Math.PI * 2;
    pColor[i] = Math.floor(rand() * COLORS.length);
  }
  initialized = true;
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!initialized) initParticles();
}

const pointer = { x: 0, y: 0, tx: 0, ty: 0, active: false, strength: 0 };

function handleMove(event) {
  const rect = stage.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  if (!pointer.active) {
    pointer.x = x;
    pointer.y = y;
  }
  pointer.tx = x;
  pointer.ty = y;
  pointer.active = true;
}

stage.addEventListener('pointerenter', handleMove);
stage.addEventListener('pointermove', handleMove);
stage.addEventListener('pointerleave', () => {
  pointer.active = false;
});

new ResizeObserver(resize).observe(stage);
resize();

function integrateStep(stepDt, time) {
  const dragFactor = Math.exp(-DRAG * stepDt);
  const strength = pointer.strength;
  const vRadSq = VORTEX_RADIUS * VORTEX_RADIUS;
  const mx = pointer.x;
  const my = pointer.y;

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    let x = px[i];
    let y = py[i];
    let ux = vx[i];
    let uy = vy[i];

    // Gentle ambient studio air convection
    const driftAng = pPhase[i] + time * 0.35 + (x * 0.002 + y * 0.002);
    ux += Math.cos(driftAng) * 26 * stepDt;
    uy += Math.sin(driftAng) * 26 * stepDt;

    if (strength > 0.01) {
      const dx = x - mx;
      const dy = y - my;
      const d2 = dx * dx + dy * dy;
      if (d2 < vRadSq && d2 > 4) {
        const dist = Math.sqrt(d2);
        const inv = 1 / dist;
        const rx = dx * inv;
        const ry = dy * inv;
        // Tangential direction (clockwise swirl)
        const tx = -ry;
        const ty = rx;

        const norm = 1 - dist / VORTEX_RADIUS;
        const swirlFalloff = norm * norm * (0.35 + 0.65 * Math.min(1, dist / EYE_RADIUS));
        const swirl = SWIRL_FORCE * strength * swirlFalloff;

        // Pull inward toward a dense orbiting halo just outside EYE_RADIUS; push out of the eye.
        const radialOffset = dist - EYE_RADIUS * 1.45;
        const radialDir = radialOffset > 0 ? -1 : 1.5;
        const radial = RADIAL_PULL * strength * norm * radialDir;

        ux += (tx * swirl + rx * radial) * stepDt;
        uy += (ty * swirl + ry * radial) * stepDt;
      }
    }

    ux *= dragFactor;
    uy *= dragFactor;
    x += ux * stepDt;
    y += uy * stepDt;

    if (x < -10) x += width + 20;
    else if (x > width + 10) x -= width + 20;
    if (y < -10) y += height + 20;
    else if (y > height + 10) y -= height + 20;

    px[i] = x;
    py[i] = y;
    vx[i] = ux;
    vy[i] = uy;
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.12, (now - last) / 1000);
  last = now;
  const time = now / 1000;

  const followK = 1 - Math.exp(-FOLLOW_SPEED * dt);
  pointer.x += (pointer.tx - pointer.x) * followK;
  pointer.y += (pointer.ty - pointer.y) * followK;
  const targetStrength = pointer.active ? 1 : 0;
  pointer.strength += (targetStrength - pointer.strength) * (1 - Math.exp(-9 * dt));

  // Sub-step physics so curves remain smooth even under software-rendered frame rates.
  const subSteps = Math.max(1, Math.min(6, Math.ceil(dt / 0.018)));
  const stepDt = dt / subSteps;
  for (let s = 0; s < subSteps; s++) {
    integrateStep(stepDt, time);
  }

  ctx.clearRect(0, 0, width, height);

  if (pointer.strength > 0.02) {
    const haloSize = VORTEX_RADIUS * 2.15;
    ctx.globalAlpha = pointer.strength;
    ctx.drawImage(haloSprite, pointer.x - haloSize / 2, pointer.y - haloSize / 2, haloSize, haloSize);
    ctx.globalAlpha = 1;
  }

  // Batch particles by color band for fast software compositing.
  ctx.lineCap = 'round';
  for (let c = 0; c < COLORS.length; c++) {
    ctx.strokeStyle = COLORS[c];
    ctx.fillStyle = COLORS[c];

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      if (pColor[i] !== c) continue;
      const x = px[i];
      const y = py[i];
      const ux = vx[i];
      const uy = vy[i];
      const speedSq = ux * ux + uy * uy;
      const size = pSize[i];

      if (speedSq > 2600) {
        const speed = Math.sqrt(speedSq);
        const alpha = Math.min(0.96, 0.42 + speed / 420);
        ctx.globalAlpha = alpha;
        ctx.lineWidth = size * (0.95 + Math.min(0.65, speed / 520));
        ctx.beginPath();
        ctx.moveTo(x - ux * STREAK_SCALE, y - uy * STREAK_SCALE);
        ctx.lineTo(x, y);
        ctx.stroke();
      } else {
        ctx.globalAlpha = 0.28 + 0.16 * Math.sin(time * 1.6 + pPhase[i]);
        ctx.fillRect(x - size * 0.5, y - size * 0.5, size, size);
      }
    }
  }
  ctx.globalAlpha = 1;

  stateEl.textContent = pointer.active ? 'Cyclone Active' : 'Ambient Drift';
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
