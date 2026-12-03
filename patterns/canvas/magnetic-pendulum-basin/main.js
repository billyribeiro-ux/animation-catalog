/**
 * Magnetic Pendulum Basin.
 * A swinging pendulum bob moves over three fixed magnets in an equilateral triangle.
 * RK4 integration with gentle energy regulation keeps the bob tracing shifting chaotic
 * orbits with color-coded luminous trails.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPRING_K = 1.15; // central gravitational restoring pull
const MAGNET_STRENGTH = 1.55; // attractive strength of each fixed magnet
const PENDULUM_Z = 0.34; // clearance height above the magnet plane
const TRAIL_LENGTH = 340; // trail points stored for the glowing path
const FIXED_DT = 1 / 120; // RK4 integration sub-step
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let cx = 760;
let cy = 360;
let scale = 190;
let lastWall = performance.now() / 1000;

const MAGNETS = [
  { angle: -Math.PI / 2, r: 0.92, rgb: [255, 181, 79], hex: '#ffb54f', label: 'A' },
  { angle: -Math.PI / 2 + (Math.PI * 2) / 3, r: 0.92, rgb: [75, 232, 255], hex: '#4be8ff', label: 'B' },
  { angle: -Math.PI / 2 + (Math.PI * 4) / 3, r: 0.92, rgb: [185, 122, 255], hex: '#b97aff', label: 'C' },
].map((m) => ({
  ...m,
  x: Math.cos(m.angle) * m.r,
  y: Math.sin(m.angle) * m.r,
}));

function makeGlow(r, g, b) {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const gctx = c.getContext('2d');
  const grad = gctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.9)`);
  grad.addColorStop(0.32, `rgba(${r}, ${g}, ${b}, 0.34)`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, 96, 96);
  return c;
}

const magnetGlows = MAGNETS.map((m) => makeGlow(m.rgb[0], m.rgb[1], m.rgb[2]));
const bobGlow = makeGlow(240, 248, 255);

const bob = { x: 1.05, y: -0.45, vx: -0.42, vy: 1.48 };
const trail = [];
let simTime = 0;

function accel(x, y, vx, vy) {
  let ax = -SPRING_K * x;
  let ay = -SPRING_K * y;
  const z2 = PENDULUM_Z * PENDULUM_Z;

  for (let i = 0; i < MAGNETS.length; i++) {
    const m = MAGNETS[i];
    const dx = m.x - x;
    const dy = m.y - y;
    const d2 = dx * dx + dy * dy + z2;
    const inv = MAGNET_STRENGTH / (d2 * Math.sqrt(d2));
    ax += dx * inv;
    ay += dy * inv;
  }

  // Gentle speed-band thermostat keeps the chaotic trajectory perpetual and dramatic.
  const speed = Math.hypot(vx, vy);
  const targetSpeed = 1.95 + 0.35 * Math.sin(simTime * 0.7);
  const gain = (targetSpeed - speed) * 0.16;
  if (speed > 0.001) {
    ax += (vx / speed) * gain;
    ay += (vy / speed) * gain;
  }
  return [ax, ay];
}

function nearestMagnetColor(x, y) {
  let w0 = 0;
  let w1 = 0;
  let w2 = 0;
  const weights = [0, 0, 0];
  let sum = 0;
  for (let i = 0; i < 3; i++) {
    const dx = MAGNETS[i].x - x;
    const dy = MAGNETS[i].y - y;
    const w = 1 / (dx * dx + dy * dy + 0.18);
    weights[i] = w;
    sum += w;
  }
  w0 = weights[0] / sum;
  w1 = weights[1] / sum;
  w2 = weights[2] / sum;
  const r = Math.round(MAGNETS[0].rgb[0] * w0 + MAGNETS[1].rgb[0] * w1 + MAGNETS[2].rgb[0] * w2);
  const g = Math.round(MAGNETS[0].rgb[1] * w0 + MAGNETS[1].rgb[1] * w1 + MAGNETS[2].rgb[1] * w2);
  const b = Math.round(MAGNETS[0].rgb[2] * w0 + MAGNETS[1].rgb[2] * w1 + MAGNETS[2].rgb[2] * w2);
  return [r, g, b];
}

function stepRK4(dt) {
  simTime += dt;
  const { x, y, vx, vy } = bob;

  const [ax1, ay1] = accel(x, y, vx, vy);
  const k1x = vx;
  const k1y = vy;

  const [ax2, ay2] = accel(x + k1x * dt * 0.5, y + k1y * dt * 0.5, vx + ax1 * dt * 0.5, vy + ay1 * dt * 0.5);
  const k2x = vx + ax1 * dt * 0.5;
  const k2y = vy + ay1 * dt * 0.5;

  const [ax3, ay3] = accel(x + k2x * dt * 0.5, y + k2y * dt * 0.5, vx + ax2 * dt * 0.5, vy + ay2 * dt * 0.5);
  const k3x = vx + ax2 * dt * 0.5;
  const k3y = vy + ay2 * dt * 0.5;

  const [ax4, ay4] = accel(x + k3x * dt, y + k3y * dt, vx + ax3 * dt, vy + ay3 * dt);
  const k4x = vx + ax3 * dt;
  const k4y = vy + ay3 * dt;

  bob.x += (dt / 6) * (k1x + 2 * k2x + 2 * k3x + k4x);
  bob.y += (dt / 6) * (k1y + 2 * k2y + 2 * k3y + k4y);
  bob.vx += (dt / 6) * (ax1 + 2 * ax2 + 2 * ax3 + ax4);
  bob.vy += (dt / 6) * (ay1 + 2 * ay2 + 2 * ay3 + ay4);

  // Soft outer safety wall in normalized space.
  const rad = Math.hypot(bob.x, bob.y);
  if (rad > 1.75) {
    bob.x *= 1.75 / rad;
    bob.y *= 1.75 / rad;
    bob.vx *= -0.7;
    bob.vy *= -0.7;
  }
}

let sampleAccum = 0;
function advanceSim(dt) {
  stepRK4(dt);
  sampleAccum += dt;
  if (sampleAccum >= 0.016) {
    sampleAccum = 0;
    const rgb = nearestMagnetColor(bob.x, bob.y);
    trail.push({ x: bob.x, y: bob.y, r: rgb[0], g: rgb[1], b: rgb[2] });
    if (trail.length > TRAIL_LENGTH) trail.shift();
  }
}

function warmStart() {
  bob.x = 1.08;
  bob.y = -0.38;
  bob.vx = -0.35;
  bob.vy = 1.52;
  simTime = 0;
  trail.length = 0;
  sampleAccum = 0;
  for (let i = 0; i < 420; i++) advanceSim(FIXED_DT);
}

let bgGrad = null;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  cx = width >= 900 ? width * 0.61 : width * 0.5;
  cy = height * 0.51;
  scale = Math.min(width * 0.27, height * 0.34);

  bgGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.max(width, height) * 0.72);
  bgGrad.addColorStop(0, '#101830');
  bgGrad.addColorStop(0.55, '#080c19');
  bgGrad.addColorStop(1, '#060913');
}

function render() {
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Calibrated polar basin contours around the pivot.
  ctx.strokeStyle = 'rgba(148, 172, 232, 0.08)';
  ctx.lineWidth = 1;
  for (let ring = 1; ring <= 4; ring++) {
    ctx.beginPath();
    ctx.arc(cx, cy, scale * ring * 0.42, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Subtle triangle connecting the three fixed magnet poles.
  ctx.strokeStyle = 'rgba(170, 192, 245, 0.12)';
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const mx = cx + MAGNETS[i].x * scale;
    const my = cy + MAGNETS[i].y * scale;
    if (i === 0) ctx.moveTo(mx, my);
    else ctx.lineTo(mx, my);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);

  // Fixed magnet poles with concentric field rings and soft additive halos.
  for (let i = 0; i < 3; i++) {
    const m = MAGNETS[i];
    const mx = cx + m.x * scale;
    const my = cy + m.y * scale;
    const pulse = 1 + 0.08 * Math.sin(simTime * 2.6 + i * 2.1);

    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.65;
    const halo = 64 * pulse;
    ctx.drawImage(magnetGlows[i], mx - halo, my - halo, halo * 2, halo * 2);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;

    ctx.strokeStyle = `rgba(${m.rgb[0]}, ${m.rgb[1]}, ${m.rgb[2]}, 0.32)`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(mx, my, 24 * pulse, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = m.hex;
    ctx.beginPath();
    ctx.arc(mx, my, 8.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(mx, my, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glowing curved orbital trail colored by local magnetic dominance.
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (let i = 1; i < trail.length; i++) {
    const p0 = trail[i - 1];
    const p1 = trail[i];
    const frac = i / trail.length;
    const alpha = Math.pow(frac, 1.55) * 0.92;
    const x0 = cx + p0.x * scale;
    const y0 = cy + p0.y * scale;
    const x1 = cx + p1.x * scale;
    const y1 = cy + p1.y * scale;

    // Soft outer bloom pass.
    ctx.strokeStyle = `rgba(${p1.r}, ${p1.g}, ${p1.b}, ${(alpha * 0.28).toFixed(3)})`;
    ctx.lineWidth = 2 + frac * 7;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    // Crisp luminous core ribbon.
    ctx.strokeStyle = `rgba(${Math.min(255, p1.r + 40)}, ${Math.min(255, p1.g + 40)}, ${Math.min(255, p1.b + 40)}, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 1 + frac * 2.4;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }

  // Pendulum suspension tether from central overhead pivot to the swinging bob.
  const bx = cx + bob.x * scale;
  const by = cy + bob.y * scale;
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = 'rgba(225, 236, 255, 0.34)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(bx, by);
  ctx.stroke();

  // Central pivot anchor dot.
  ctx.fillStyle = 'rgba(225, 236, 255, 0.7)';
  ctx.beginPath();
  ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Swinging luminous bob.
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.95;
  ctx.drawImage(bobGlow, bx - 38, by - 38, 76, 76);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bx, by, 7.5, 0, Math.PI * 2);
  ctx.fill();
}

new ResizeObserver(() => {
  layout();
  render();
}).observe(hero);

layout();
warmStart();
render();

function frame(now) {
  const wall = now / 1000;
  const elapsed = Math.min(0.4, Math.max(0, wall - lastWall));
  lastWall = wall;
  // Run simulation slightly faster than 1x so sweeping orbit shifts read vividly between captures.
  const simElapsed = elapsed * 1.45;
  const steps = Math.max(1, Math.min(48, Math.ceil(simElapsed / FIXED_DT)));
  const subDt = simElapsed / steps;
  for (let s = 0; s < steps; s++) advanceSim(subDt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
