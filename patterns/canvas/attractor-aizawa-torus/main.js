/**
 * Projected Aizawa strange attractor weaving glowing toroidal filaments across a dark canvas.
 *
 * Integrates six closely spaced trajectories through the Aizawa differential system via RK4.
 * A pre-warmed history establishes the full toroidal shell on load, while continuous integration
 * and slow 3D precession keep the copper, coral and violet filaments weaving through the axis.
 */

// --- Tunables ---------------------------------------------------------------------------------
const A = 0.95; // vertical expansion coefficient
const B = 0.70; // torus balance offset
const C = 0.60; // axial drift constant
const D = 3.50; // azimuthal rotation frequency
const E = 0.25; // radial feedback coupling
const F = 0.10; // cubic symmetry breaking factor
const NUM_FILAMENTS = 6; // simultaneous orbital ribbons
const TRAIL_LEN = 520; // stored 3D points per filament
const DT = 0.014; // RK4 time step
const WARMUP_STEPS = 1250; // synchronous pre-integration before first frame
const STEPS_PER_SEC = 180; // integration rate per wall-clock second
const SPIN_SPEED = 0.34; // radians per second of toroidal camera spin
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const azEl = document.querySelector('[data-az]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;

// Cached warm-gold glow sprite for filament heads.
const headGlow = document.createElement('canvas');
headGlow.width = 64;
headGlow.height = 64;
const hg = headGlow.getContext('2d');
const grad = hg.createRadialGradient(32, 32, 1, 32, 32, 32);
grad.addColorStop(0, 'rgba(255, 252, 240, 1)');
grad.addColorStop(0.28, 'rgba(247, 178, 103, 0.8)');
grad.addColorStop(0.65, 'rgba(242, 95, 92, 0.28)');
grad.addColorStop(1, 'rgba(242, 95, 92, 0)');
hg.fillStyle = grad;
hg.fillRect(0, 0, 64, 64);

function deriv(x, y, z, out) {
  out[0] = (z - B) * x - D * y;
  out[1] = D * x + (z - B) * y;
  out[2] = C + A * z - (z * z * z) / 3 - (x * x + y * y) * (1 + E * z) + F * z * x * x * x;
}

const k1 = new Float64Array(3);
const k2 = new Float64Array(3);
const k3 = new Float64Array(3);
const k4 = new Float64Array(3);

function stepRK4(fil) {
  const { x, y, z } = fil;
  deriv(x, y, z, k1);
  deriv(x + 0.5 * DT * k1[0], y + 0.5 * DT * k1[1], z + 0.5 * DT * k1[2], k2);
  deriv(x + 0.5 * DT * k2[0], y + 0.5 * DT * k2[1], z + 0.5 * DT * k2[2], k3);
  deriv(x + DT * k3[0], y + DT * k3[1], z + DT * k3[2], k4);

  fil.x = x + (DT / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
  fil.y = y + (DT / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
  fil.z = z + (DT / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]);

  const h = fil.head;
  fil.px[h] = fil.x;
  fil.py[h] = fil.y;
  fil.pz[h] = fil.z;
  fil.head = (h + 1) % TRAIL_LEN;
  if (fil.count < TRAIL_LEN) fil.count++;
}

const filaments = [];
for (let i = 0; i < NUM_FILAMENTS; i++) {
  const angle = (i / NUM_FILAMENTS) * Math.PI * 2;
  const fil = {
    x: 0.12 * Math.cos(angle),
    y: 0.12 * Math.sin(angle),
    z: 0.04 * (i - 2.5),
    px: new Float32Array(TRAIL_LEN),
    py: new Float32Array(TRAIL_LEN),
    pz: new Float32Array(TRAIL_LEN),
    head: 0,
    count: 0,
    hueOffset: i * 14,
  };
  for (let s = 0; s < WARMUP_STEPS + i * 75; s++) stepRK4(fil);
  filaments.push(fil);
}

let bgGlow = null;
function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const cx = width * 0.56;
  const cy = height * 0.48;
  bgGlow = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.min(width, height) * 0.58);
  bgGlow.addColorStop(0, 'rgba(130, 56, 84, 0.22)');
  bgGlow.addColorStop(0.5, 'rgba(56, 26, 58, 0.1)');
  bgGlow.addColorStop(1, 'rgba(10, 7, 11, 0)');
}

const pt = new Float64Array(2);
function project(wx, wy, wz, cosY, sinY, cosX, sinX, cx, cy, scale, out) {
  const cz = wz - 0.15;
  const rx = wx * cosY - wy * sinY;
  const ry = wx * sinY + wy * cosY;
  const ry2 = ry * cosX - cz * sinX;
  const rz2 = ry * sinX + cz * cosX;
  const persp = 4.6 / (4.6 + ry2 * 0.68);
  out[0] = cx + rx * scale * persp;
  out[1] = cy - rz2 * scale * persp;
}

function render(elapsed) {
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#0a070b';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = bgGlow;
  ctx.fillRect(0, 0, width, height);

  const yaw = 0.65 + elapsed * SPIN_SPEED;
  const pitch = 0.62 + Math.sin(elapsed * 0.45) * 0.24;
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const cosX = Math.cos(pitch);
  const sinX = Math.sin(pitch);

  const cx = width >= 900 ? width * 0.57 : width * 0.5;
  const cy = height * 0.48;
  const scale = Math.min(width, height) * 0.27;

  // Fine equatorial reference rings for spatial depth.
  ctx.strokeStyle = 'rgba(247, 184, 116, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(cx, cy, scale * 1.48, scale * 1.48 * Math.abs(Math.sin(pitch)) * 0.52, -0.15, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const CHUNK = 12;
  for (let f = 0; f < NUM_FILAMENTS; f++) {
    const fil = filaments[f];
    const baseIdx = (fil.head - fil.count + TRAIL_LEN) % TRAIL_LEN;

    for (let s = 0; s < fil.count - 1; s += CHUNK) {
      const end = Math.min(fil.count - 1, s + CHUNK);
      const frac = end / fil.count;
      const mid = (baseIdx + Math.floor((s + end) * 0.5)) % TRAIL_LEN;
      const rad = Math.hypot(fil.px[mid], fil.py[mid]);
      const wz = fil.pz[mid];

      // Core spine glows warm gold/white; outer shell sweeps coral to magenta-violet.
      const hue = (36 - rad * 26 + wz * 28 + fil.hueOffset + 360) % 360;
      const light = Math.round(48 + frac * 30 + (rad < 0.45 ? 12 : 0));
      const alpha = 0.05 + frac * frac * 0.68;

      ctx.strokeStyle = `hsla(${hue.toFixed(0)}, 88%, ${light}%, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 0.8 + frac * 1.85;
      ctx.beginPath();
      for (let i = s; i <= end; i++) {
        const idx = (baseIdx + i) % TRAIL_LEN;
        project(fil.px[idx], fil.py[idx], fil.pz[idx], cosY, sinY, cosX, sinX, cx, cy, scale, pt);
        if (i === s) ctx.moveTo(pt[0], pt[1]);
        else ctx.lineTo(pt[0], pt[1]);
      }
      ctx.stroke();
    }

    // Active luminous filament head.
    const headIdx = (fil.head - 1 + TRAIL_LEN) % TRAIL_LEN;
    project(fil.px[headIdx], fil.py[headIdx], fil.pz[headIdx], cosY, sinY, cosX, sinX, cx, cy, scale, pt);
    ctx.drawImage(headGlow, pt[0] - 24, pt[1] - 24, 48, 48);
    ctx.fillStyle = '#fff9f0';
    ctx.beginPath();
    ctx.arc(pt[0], pt[1], 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalCompositeOperation = 'source-over';
  const deg = Math.round(((yaw * 180) / Math.PI) % 360);
  azEl.textContent = `${String(deg).padStart(3, '0')}°`;
}

new ResizeObserver(() => {
  layout();
  render(0);
}).observe(hero);
layout();
render(0);

let lastNow = performance.now();
const startNow = lastNow;
let budget = 0;

function frame(now) {
  const dt = Math.min(0.2, Math.max(0.008, (now - lastNow) / 1000));
  lastNow = now;
  budget += dt * STEPS_PER_SEC;
  const steps = Math.min(64, Math.floor(budget));
  budget -= steps;
  for (let s = 0; s < steps; s++) {
    for (let f = 0; f < NUM_FILAMENTS; f++) stepRK4(filaments[f]);
  }
  render((now - startNow) / 1000);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
