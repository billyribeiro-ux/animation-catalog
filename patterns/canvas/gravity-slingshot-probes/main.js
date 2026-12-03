/**
 * Gravity slingshot probes. Pre-integrates real 2D Newtonian inverse-square trajectories
 * (velocity Verlet) for a fleet of probes approaching a massive central planet from the left
 * edge, then replays each hyperbolic whip-around with tapered ion trails and planet lighting.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PROBE_COUNT = 14; // probes continuously cycling through the gravity well
const GRAVITY_MU = 0.24; // normalized gravitational parameter GM of the central planet
const CYCLE_SECONDS = 4.6; // seconds for a probe to traverse its full slingshot trajectory
const TRAIL_SAMPLES = 34; // historical samples drawn behind each probe as an ion streak
const PLANET_X = 0.56; // central planet x (fraction of viewport width)
const PLANET_Y = 0.51; // central planet y (fraction of viewport height)
const WARMUP = 1.9; // seconds elapsed on load so probes are actively whipping around periapsis
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const countEl = document.querySelector('[data-count]');
const velEl = document.querySelector('[data-vel]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const STEPS = 320;
const DT = 0.011;

// Pre-integrate true inverse-square hyperbolic trajectories in planet-centered units
// where 1 unit = min(width, height) * 0.42.
const PROBES = Array.from({ length: PROBE_COUNT }, (_, idx) => {
  const side = idx % 2 === 0 ? -1 : 1;
  const band = (Math.floor(idx / 2) / Math.ceil(PROBE_COUNT / 2));
  const impactY = side * (0.28 + band * 0.62);
  const startX = -1.65;
  const speed = 0.72 + (idx % 4) * 0.085;

  let x = startX;
  let y = impactY;
  let vx = speed;
  let vy = -side * 0.04;

  const xs = new Float32Array(STEPS);
  const ys = new Float32Array(STEPS);
  const sp = new Float32Array(STEPS);

  const accel = (px, py) => {
    const r2 = px * px + py * py + 0.012;
    const inv = -GRAVITY_MU / (r2 * Math.sqrt(r2));
    return [px * inv, py * inv];
  };

  let [ax, ay] = accel(x, y);
  for (let s = 0; s < STEPS; s++) {
    xs[s] = x;
    ys[s] = y;
    sp[s] = Math.hypot(vx, vy);

    // Velocity Verlet step for clean energy-conserving hyperbolic flyby.
    x += vx * DT + 0.5 * ax * DT * DT;
    y += vy * DT + 0.5 * ay * DT * DT;
    const [nax, nay] = accel(x, y);
    vx += 0.5 * (ax + nax) * DT;
    vy += 0.5 * (ay + nay) * DT;
    ax = nax;
    ay = nay;
  }

  return {
    xs,
    ys,
    sp,
    phase: idx / PROBE_COUNT,
    warm: idx % 3 === 0,
  };
});

// Pre-render probe flare sprites once (cyan-white and solar-amber).
function makeFlare(core, mid) {
  const size = 48;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  const h = size / 2;
  const g = octx.createRadialGradient(h, h, 0, h, h, h);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.22, core);
  g.addColorStop(0.55, mid);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  octx.fillStyle = g;
  octx.fillRect(0, 0, size, size);
  return off;
}

const cyanFlare = makeFlare('rgba(130, 238, 255, 0.95)', 'rgba(60, 175, 255, 0.22)');
const amberFlare = makeFlare('rgba(255, 212, 138, 0.95)', 'rgba(255, 132, 62, 0.22)');

// Deterministic background starfield.
let seed = 4099;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const STARS = Array.from({ length: 120 }, () => ({
  x: rand(),
  y: rand(),
  s: 0.6 + rand() * 1.1,
  a: 0.14 + rand() * 0.34,
}));

let width = 1;
let height = 1;
let unit = 260;
let planetSprite = null;
let planetSize = 180;

function bakePlanet(radius) {
  const pad = radius * 2.1;
  const size = Math.ceil(pad * 2);
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  // Outer gravitational atmosphere halo.
  const halo = octx.createRadialGradient(cx, cy, radius * 0.85, cx, cy, pad);
  halo.addColorStop(0, 'rgba(255, 152, 92, 0.32)');
  halo.addColorStop(0.45, 'rgba(92, 148, 224, 0.11)');
  halo.addColorStop(1, 'rgba(6, 8, 16, 0)');
  octx.fillStyle = halo;
  octx.fillRect(0, 0, size, size);

  // Shaded planet body with directional rim lighting.
  const body = octx.createRadialGradient(
    cx - radius * 0.34,
    cy - radius * 0.32,
    radius * 0.12,
    cx,
    cy,
    radius,
  );
  body.addColorStop(0, '#f4ba86');
  body.addColorStop(0.42, '#9e4c38');
  body.addColorStop(0.78, '#281e2c');
  body.addColorStop(1, '#0e101c');

  octx.beginPath();
  octx.arc(cx, cy, radius, 0, Math.PI * 2);
  octx.fillStyle = body;
  octx.fill();

  // Crisp bright solar limb arc.
  octx.strokeStyle = 'rgba(255, 220, 178, 0.45)';
  octx.lineWidth = 1.6;
  octx.beginPath();
  octx.arc(cx, cy, radius - 0.8, -Math.PI * 0.92, -Math.PI * 0.12);
  octx.stroke();

  planetSprite = off;
  planetSize = size;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.min(width * 0.46, height * 0.48);
  bakePlanet(Math.max(28, unit * 0.165));
}

function render(elapsed) {
  const t = elapsed + WARMUP;
  const cx = width * PLANET_X;
  const cy = height * PLANET_Y;

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#060810';
  ctx.fillRect(0, 0, width, height);

  // Distant stars.
  ctx.fillStyle = '#c8d7f0';
  for (let i = 0; i < STARS.length; i++) {
    const st = STARS[i];
    ctx.globalAlpha = st.a;
    ctx.fillRect(st.x * width, st.y * height, st.s, st.s);
  }
  ctx.globalAlpha = 1;

  // Concentric gravitational potential contours around the central planet.
  ctx.strokeStyle = 'rgba(130, 198, 255, 0.08)';
  ctx.lineWidth = 1;
  for (const rMul of [0.32, 0.56, 0.86, 1.22]) {
    ctx.beginPath();
    ctx.arc(cx, cy, unit * rMul, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Faint orbital corridor guide arcs for visual structure.
  ctx.strokeStyle = 'rgba(121, 229, 255, 0.055)';
  ctx.lineWidth = 0.8;
  for (let p = 0; p < PROBES.length; p += 2) {
    const pr = PROBES[p];
    ctx.beginPath();
    for (let s = 0; s < STEPS; s += 4) {
      const px = cx + pr.xs[s] * unit;
      const py = cy + pr.ys[s] * unit;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // Central massive planet.
  if (planetSprite) {
    ctx.drawImage(planetSprite, cx - planetSize * 0.5, cy - planetSize * 0.5, planetSize, planetSize);
  }

  // Draw glowing probes and tapered velocity streaks.
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  let maxSpeed = 0;

  for (let p = 0; p < PROBES.length; p++) {
    const pr = PROBES[p];
    const progress = ((t / CYCLE_SECONDS) + pr.phase) % 1;
    const headF = progress * (STEPS - 1);
    const headIdx = Math.floor(headF);
    const tailStart = Math.max(0, headIdx - TRAIL_SAMPLES);
    const speed = pr.sp[headIdx];
    if (speed > maxSpeed) maxSpeed = speed;

    const fade = Math.min(1, headIdx / 12) * Math.min(1, (STEPS - 1 - headIdx) / 22);
    if (fade <= 0.01) continue;

    // Tapered ion trail segments brighten sharply during high-speed periapsis whip.
    const boost = Math.min(1.5, speed * 0.75);
    const baseRgb = pr.warm ? '255, 186, 108' : '116, 232, 255';
    for (let s = tailStart; s < headIdx; s++) {
      const u = (s - tailStart) / Math.max(1, headIdx - tailStart);
      ctx.strokeStyle = `rgba(${baseRgb}, ${(u * u * 0.78 * fade * boost).toFixed(3)})`;
      ctx.lineWidth = 0.8 + u * 2.4;
      ctx.beginPath();
      ctx.moveTo(cx + pr.xs[s] * unit, cy + pr.ys[s] * unit);
      ctx.lineTo(cx + pr.xs[s + 1] * unit, cy + pr.ys[s + 1] * unit);
      ctx.stroke();
    }

    // Glowing probe core flare.
    const hx = cx + pr.xs[headIdx] * unit;
    const hy = cy + pr.ys[headIdx] * unit;
    const flare = (14 + speed * 8) * fade;
    ctx.globalAlpha = fade;
    ctx.drawImage(pr.warm ? amberFlare : cyanFlare, hx - flare * 0.5, hy - flare * 0.5, flare, flare);
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  countEl.textContent = String(PROBE_COUNT).padStart(2, '0');
  velEl.textContent = `${(maxSpeed * 11.4).toFixed(1)} km/s`;
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

const start = performance.now();
function frame(now) {
  render((now - start) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
