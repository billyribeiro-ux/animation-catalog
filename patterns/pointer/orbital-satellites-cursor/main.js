/**
 * Orbital Satellites Cursor.
 *
 * Three micro-satellites orbit a smoothly damped pointer anchor at distinct radii and
 * opposing angular velocities. Sweeping the pointer expands the concentric rings, while
 * slowing down contracts them tightly around the reticle.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BASE_RADII = [50, 88, 130]; // nominal orbital radii in pixels
const ORBIT_SPEEDS = [2.6, -1.65, 1.05]; // angular velocities in radians/sec
const TIGHTEN_FACTOR = 0.64; // radius multiplier when the pointer slows to rest
const EXPAND_FACTOR = 1.38; // radius multiplier during rapid sweeps
const FOLLOW_SMOOTHING = 9.5; // orbital center tracking responsiveness
const TRAIL_LENGTH = 26; // arc trail sample points behind each satellite
const SATELLITE_COLORS = [
  [246, 196, 83],
  [103, 232, 249],
  [244, 114, 182],
];
const SATELLITE_SIZES = [5.5, 7, 6];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const scaleEl = document.querySelector('[data-scale]');
const speedEl = document.querySelector('[data-speed]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;

// Pre-render soft luminous orb sprites (zero per-frame gradient allocations)
const SPRITE_SIZE = 64;
const sprites = SATELLITE_COLORS.map(([r, g, b]) => {
  const off = document.createElement('canvas');
  off.width = SPRITE_SIZE;
  off.height = SPRITE_SIZE;
  const octx = off.getContext('2d');
  const half = SPRITE_SIZE / 2;
  const grad = octx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.24, `rgba(${r}, ${g}, ${b}, 0.95)`);
  grad.addColorStop(0.58, `rgba(${r}, ${g}, ${b}, 0.28)`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  octx.fillStyle = grad;
  octx.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
  return off;
});

// Subtle deterministic starfield backdrop
let stars = [];
function buildStars() {
  let seed = 41;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  stars = Array.from({ length: 72 }, () => ({
    x: rand() * width,
    y: rand() * height,
    r: 0.7 + rand() * 1.4,
    a: 0.12 + rand() * 0.35,
  }));
}

const target = { x: 0, y: 0 };
const anchor = { x: 0, y: 0 };
let initialized = false;
let pointerSpeed = 0;
let smoothEnergy = 0;
let lastPointer = null;

const satellites = BASE_RADII.map((baseRadius, idx) => ({
  baseRadius,
  radius: baseRadius * TIGHTEN_FACTOR,
  speed: ORBIT_SPEEDS[idx],
  angle: idx * 2.15 + 0.4,
  size: SATELLITE_SIZES[idx],
  color: SATELLITE_COLORS[idx],
  sprite: sprites[idx],
  trail: [],
}));

function layout() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildStars();

  if (!initialized) {
    target.x = width * 0.72;
    target.y = height * 0.44;
    anchor.x = target.x;
    anchor.y = target.y;
    // Seed short initial comet trails so Frame 0 reads cleanly at first paint
    satellites.forEach((sat) => {
      sat.trail = [];
      for (let k = TRAIL_LENGTH - 1; k >= 0; k--) {
        const a = sat.angle - sat.speed * (k * 0.022);
        sat.trail.push({
          x: anchor.x + Math.cos(a) * sat.radius,
          y: anchor.y + Math.sin(a) * sat.radius,
        });
      }
    });
    initialized = true;
  }
}

function handleMove(clientX, clientY) {
  const rect = stage.getBoundingClientRect();
  const x = clientX - rect.left;
  const y = clientY - rect.top;
  const now = performance.now() / 1000;

  if (lastPointer) {
    const dt = Math.max(0.014, now - lastPointer.t);
    const dist = Math.hypot(x - lastPointer.x, y - lastPointer.y);
    const speed = Math.min(2600, dist / dt);
    pointerSpeed = Math.max(pointerSpeed * 0.65, speed);
  } else {
    pointerSpeed = 750;
  }
  lastPointer = { x, y, t: now };
  target.x = x;
  target.y = y;
}

stage.addEventListener('pointermove', (e) => handleMove(e.clientX, e.clientY));
stage.addEventListener('pointerenter', (e) => handleMove(e.clientX, e.clientY));

function render(dt) {
  const follow = 1 - Math.exp(-FOLLOW_SMOOTHING * dt);
  anchor.x += (target.x - anchor.x) * follow;
  anchor.y += (target.y - anchor.y) * follow;

  // Decay raw pointer velocity smoothly so orbits contract naturally as the cursor slows
  pointerSpeed *= Math.exp(-2.1 * dt);
  const targetEnergy = Math.min(1, pointerSpeed / 950);
  const energyRate = targetEnergy > smoothEnergy ? 9.0 : 2.4;
  smoothEnergy += (targetEnergy - smoothEnergy) * (1 - Math.exp(-energyRate * dt));

  const radiusScale = TIGHTEN_FACTOR + (EXPAND_FACTOR - TIGHTEN_FACTOR) * smoothEnergy;

  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, width, height);

  // Subtle background starfield
  for (let i = 0; i < stars.length; i++) {
    const st = stars[i];
    ctx.fillStyle = `rgba(218, 228, 255, ${st.a})`;
    ctx.fillRect(st.x, st.y, st.r, st.r);
  }

  // Central reticle crosshairs
  ctx.save();
  ctx.strokeStyle = 'rgba(238, 241, 247, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(anchor.x - 10, anchor.y);
  ctx.lineTo(anchor.x + 10, anchor.y);
  ctx.moveTo(anchor.x, anchor.y - 10);
  ctx.lineTo(anchor.x, anchor.y + 10);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(anchor.x, anchor.y, 3.2, 0, Math.PI * 2);
  ctx.fillStyle = '#eef1f7';
  ctx.fill();
  ctx.restore();

  // Draw concentric orbital tracks, trails, and satellites
  for (let i = 0; i < satellites.length; i++) {
    const sat = satellites[i];
    const [r, g, b] = sat.color;
    const goalRadius = sat.baseRadius * radiusScale;
    sat.radius += (goalRadius - sat.radius) * (1 - Math.exp(-7.5 * dt));
    sat.angle += sat.speed * (1 + smoothEnergy * 0.55) * dt;

    const sx = anchor.x + Math.cos(sat.angle) * sat.radius;
    const sy = anchor.y + Math.sin(sat.angle) * sat.radius;

    sat.trail.push({ x: sx, y: sy });
    if (sat.trail.length > TRAIL_LENGTH) sat.trail.shift();

    // Fine orbital ring
    ctx.save();
    ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${0.18 + smoothEnergy * 0.14})`;
    ctx.lineWidth = 1;
    if (i === 1) ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(anchor.x, anchor.y, sat.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Tapering luminous orbital wake
    if (sat.trail.length > 2) {
      for (let k = 1; k < sat.trail.length; k++) {
        const u = k / sat.trail.length;
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${u * u * 0.65})`;
        ctx.lineWidth = 1 + u * 2.2;
        ctx.beginPath();
        ctx.moveTo(sat.trail[k - 1].x, sat.trail[k - 1].y);
        ctx.lineTo(sat.trail[k].x, sat.trail[k].y);
        ctx.stroke();
      }
    }

    // Satellite glow sprite + crisp core
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glowR = sat.size * 3.4;
    ctx.drawImage(sat.sprite, sx - glowR, sy - glowR, glowR * 2, glowR * 2);
    ctx.restore();

    ctx.beginPath();
    ctx.arc(sx, sy, sat.size * 0.62, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }

  scaleEl.textContent = `${String(Math.round(radiusScale * 100)).padStart(3, '0')}%`;
  speedEl.textContent = `${String(Math.round(pointerSpeed)).padStart(4, '0')} px/s`;
}

new ResizeObserver(() => {
  layout();
  render(0.016);
}).observe(stage);

layout();
render(0.016);

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  render(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
