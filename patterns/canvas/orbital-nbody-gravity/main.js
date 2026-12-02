/**
 * Orbital N-body gravity: a glowing planetary system integrated with Velocity Verlet
 * Newtonian gravity around a central star, drawing elliptical trails whose hue shifts
 * continuously with instantaneous orbital speed.
 */

// --- Tunables ---------------------------------------------------------------------------------
const G_STAR = 165000; // gravitational parameter (G * M_star) in simulation units
const PLANET_G = 28; // mild mutual planet-to-planet gravitational perturbation
const SOFTENING = 14; // Plummer softening radius preventing close-encounter singularities
const TRAIL_LENGTH = 150; // trail history points per planet
const SIM_RATE = 1.9; // simulation seconds advanced per wall-clock second
const SUBSTEP = 0.008; // fixed Verlet integration timestep
const WARMUP_SEC = 7.5; // pre-integrated orbital arc present at load
const STAR_COUNT = 110; // background astrometric starfield points
const BG_COLOR = '#06070d';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const velEl = document.querySelector('[data-vel]');
const epochEl = document.querySelector('[data-epoch]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let cx = 820;
let cy = 360;
let unitScale = 1;

// Pre-bake star and body glow sprites once so the frame loop makes zero gradient allocations.
function makeGlow(size, stops) {
  const s = document.createElement('canvas');
  s.width = size;
  s.height = size;
  const g = s.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  for (const [offset, color] of stops) grad.addColorStop(offset, color);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return s;
}

const sunGlow = makeGlow(128, [
  [0, 'rgba(255, 250, 232, 1)'],
  [0.18, 'rgba(255, 206, 118, 0.85)'],
  [0.45, 'rgba(255, 134, 52, 0.25)'],
  [1, 'rgba(6, 7, 13, 0)'],
]);
const warmGlow = makeGlow(48, [
  [0, 'rgba(255, 240, 205, 0.95)'],
  [0.4, 'rgba(255, 152, 74, 0.38)'],
  [1, 'rgba(6, 7, 13, 0)'],
]);
const coolGlow = makeGlow(48, [
  [0, 'rgba(220, 244, 255, 0.95)'],
  [0.4, 'rgba(84, 168, 255, 0.36)'],
  [1, 'rgba(6, 7, 13, 0)'],
]);

// Deterministic background starfield.
let seed = 6151;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};
const stars = Array.from({ length: STAR_COUNT }, () => ({
  x: rand(),
  y: rand(),
  r: 0.5 + rand() * 1.15,
  a: 0.18 + rand() * 0.55,
}));

// Six planetary bodies initialized on clean elliptical Keplerian orbits (eccentricity 0.14–0.42).
const PLANET_DEFS = [
  { r: 78, ecc: 0.24, angle: 0.4, mass: 1.0, size: 3.8, label: 'I' },
  { r: 118, ecc: 0.34, angle: 2.2, mass: 1.4, size: 4.5, label: 'II' },
  { r: 160, ecc: 0.18, angle: 4.1, mass: 2.0, size: 5.4, label: 'III' },
  { r: 204, ecc: 0.38, angle: 1.1, mass: 1.6, size: 4.8, label: 'IV' },
  { r: 248, ecc: 0.22, angle: 3.4, mass: 2.6, size: 6.0, label: 'V' },
  { r: 294, ecc: 0.30, angle: 5.3, mass: 1.8, size: 4.6, label: 'VI' },
];

const bodies = PLANET_DEFS.map((def) => {
  // Start at periapsis or apoapsis rotated by def.angle for clean elliptical spread.
  const r0 = def.r * (1 - def.ecc);
  const vPeri = Math.sqrt((G_STAR * (1 + def.ecc)) / r0);
  const cos = Math.cos(def.angle);
  const sin = Math.sin(def.angle);
  const x = r0 * cos;
  const y = r0 * sin;
  const vx = -vPeri * sin;
  const vy = vPeri * cos;
  const vMin = Math.sqrt((G_STAR * (1 - def.ecc)) / (def.r * (1 + def.ecc)));
  return {
    x,
    y,
    vx,
    vy,
    ax: 0,
    ay: 0,
    mass: def.mass,
    size: def.size,
    vMin,
    vMax: vPeri,
    trail: [],
  };
});

function computeAccel() {
  for (let i = 0; i < bodies.length; i++) {
    const b = bodies[i];
    const r2 = b.x * b.x + b.y * b.y + SOFTENING * SOFTENING;
    const invR3 = 1 / (r2 * Math.sqrt(r2));
    b.ax = -G_STAR * b.x * invR3;
    b.ay = -G_STAR * b.y * invR3;
  }
  for (let i = 0; i < bodies.length; i++) {
    for (let j = i + 1; j < bodies.length; j++) {
      const a = bodies[i];
      const b = bodies[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const r2 = dx * dx + dy * dy + 225;
      const f = PLANET_G / (r2 * Math.sqrt(r2));
      a.ax += dx * f * b.mass;
      a.ay += dy * f * b.mass;
      b.ax -= dx * f * a.mass;
      b.ay -= dy * f * a.mass;
    }
  }
}

let simClock = 0;
let trailCounter = 0;

function stepVerlet(dt) {
  for (let i = 0; i < bodies.length; i++) {
    const b = bodies[i];
    b.vx += 0.5 * b.ax * dt;
    b.vy += 0.5 * b.ay * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }
  computeAccel();
  for (let i = 0; i < bodies.length; i++) {
    const b = bodies[i];
    b.vx += 0.5 * b.ax * dt;
    b.vy += 0.5 * b.ay * dt;
  }

  trailCounter++;
  if (trailCounter % 2 === 0) {
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      const speed = Math.hypot(b.vx, b.vy);
      const normV = Math.max(0, Math.min(1, (speed - b.vMin) / Math.max(1, b.vMax - b.vMin)));
      b.trail.push({ x: b.x, y: b.y, v: normV });
      if (b.trail.length > TRAIL_LENGTH) b.trail.shift();
    }
  }
  simClock += dt;
}

function speedColor(vNorm, alpha) {
  // Interpolate sapphire (#4a90ff) -> cyan (#72d6ff) -> warm amber (#ff9e4a) -> gold (#ffe08a).
  const r = Math.round(74 + vNorm * 181);
  const g = Math.round(144 + Math.sin(vNorm * Math.PI) * 58 + vNorm * 52);
  const b = Math.round(255 - vNorm * 165);
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const wide = width >= 920;
  cx = wide ? width * 0.65 : width * 0.5;
  cy = height * 0.5;
  unitScale = Math.min(wide ? width * 0.34 : width * 0.44, height * 0.45) / 315;
}

function render(now) {
  const targetSim = WARMUP_SEC + now * SIM_RATE;
  let guard = 0;
  while (simClock < targetSim && guard < 40) {
    stepVerlet(SUBSTEP);
    guard++;
  }

  ctx.fillStyle = BG_COLOR;
  ctx.fillRect(0, 0, width, height);

  // Subtle starfield.
  for (let i = 0; i < stars.length; i++) {
    const s = stars[i];
    ctx.fillStyle = `rgba(215, 228, 255, ${s.a})`;
    ctx.beginPath();
    ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Faint astrometric range circles around the central star.
  ctx.strokeStyle = 'rgba(155, 175, 215, 0.065)';
  ctx.lineWidth = 1;
  for (let r = 90; r <= 270; r += 90) {
    ctx.beginPath();
    ctx.arc(cx, cy, r * unitScale, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Central star glow sprite + crisp luminous photosphere.
  const starR = 112 * unitScale;
  ctx.drawImage(sunGlow, cx - starR, cy - starR, starR * 2, starR * 2);
  ctx.fillStyle = '#fff9e6';
  ctx.beginPath();
  ctx.arc(cx, cy, 11 * unitScale, 0, Math.PI * 2);
  ctx.fill();

  // Draw velocity-tinted elliptical trails and planetary bodies.
  let maxSpeed = 0;
  ctx.lineCap = 'round';
  for (let i = 0; i < bodies.length; i++) {
    const b = bodies[i];
    const len = b.trail.length;
    for (let k = 1; k < len; k++) {
      const p0 = b.trail[k - 1];
      const p1 = b.trail[k];
      const age = k / len;
      ctx.strokeStyle = speedColor(p1.v, 0.1 + age * age * 0.86);
      ctx.lineWidth = (1.1 + age * 2.4) * Math.max(0.85, unitScale);
      ctx.beginPath();
      ctx.moveTo(cx + p0.x * unitScale, cy + p0.y * unitScale);
      ctx.lineTo(cx + p1.x * unitScale, cy + p1.y * unitScale);
      ctx.stroke();
    }

    const px = cx + b.x * unitScale;
    const py = cy + b.y * unitScale;
    const speed = Math.hypot(b.vx, b.vy);
    if (speed > maxSpeed) maxSpeed = speed;
    const normV = Math.max(0, Math.min(1, (speed - b.vMin) / Math.max(1, b.vMax - b.vMin)));

    const halo = b.size * 4.4 * Math.max(0.85, unitScale);
    ctx.drawImage(normV > 0.5 ? warmGlow : coolGlow, px - halo, py - halo, halo * 2, halo * 2);

    ctx.fillStyle = speedColor(normV, 1);
    ctx.beginPath();
    ctx.arc(px, py, b.size * Math.max(0.85, unitScale), 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px, py, b.size * 0.42 * Math.max(0.85, unitScale), 0, Math.PI * 2);
    ctx.fill();
  }

  velEl.textContent = `${(maxSpeed * 0.24).toFixed(1)} km/s`;
  epochEl.textContent = `${(simClock * 42).toFixed(1).padStart(5, '0')} d`;
}

computeAccel();
while (simClock < WARMUP_SEC) stepVerlet(SUBSTEP);

new ResizeObserver(layout).observe(hero);
layout();
render(0);

const start = performance.now();
function frame(now) {
  render((now - start) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
