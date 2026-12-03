/**
 * 2D projected Lorenz strange attractor tracing luminous twin-lobe butterfly orbits with soft
 * trail decay.
 *
 * Integrates five closely seeded trajectories via 4th-order Runge-Kutta and projects their
 * rolling orbital histories onto a gently rotating 2D viewport. Each lobe shifts across a
 * cyan-to-coral spectral gradient with cached additive glow halos on the active orbit heads.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SIGMA = 10.0; // Prandtl number
const RHO = 28.0; // Rayleigh number
const BETA = 8 / 3; // geometric factor
const NUM_TRAILS = 5; // simultaneous trajectories seeded close together
const TRAIL_LEN = 620; // stored points per orbital ribbon
const DT = 0.0055; // RK4 integration step
const WARMUP_STEPS = 860; // steps solved synchronously before frame 0
const STEPS_PER_SEC = 210; // orbital integration speed per wall-clock second
const YAW_SPEED = 0.32; // gentle 3D camera oscillation speed in radians per second
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const xyzEl = document.querySelector('[data-xyz]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;

// Pre-rendered additive glow sprites (cyan wing and coral wing).
function makeGlow(inner, mid, outer) {
  const c = document.createElement('canvas');
  c.width = 72;
  c.height = 72;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(36, 36, 1, 36, 36, 36);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.28, mid);
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  g.fillRect(0, 0, 72, 72);
  return c;
}
const cyanGlow = makeGlow('rgba(255,255,255,1)', 'rgba(84,225,255,0.75)', 'rgba(84,225,255,0)');
const coralGlow = makeGlow('rgba(255,255,255,1)', 'rgba(255,152,110,0.75)', 'rgba(255,152,110,0)');

function deriv(x, y, z, out) {
  out[0] = SIGMA * (y - x);
  out[1] = x * (RHO - z) - y;
  out[2] = x * y - BETA * z;
}

const k1 = new Float64Array(3);
const k2 = new Float64Array(3);
const k3 = new Float64Array(3);
const k4 = new Float64Array(3);

function stepRK4(trail) {
  const { x, y, z } = trail;
  deriv(x, y, z, k1);
  deriv(x + 0.5 * DT * k1[0], y + 0.5 * DT * k1[1], z + 0.5 * DT * k1[2], k2);
  deriv(x + 0.5 * DT * k2[0], y + 0.5 * DT * k2[1], z + 0.5 * DT * k2[2], k3);
  deriv(x + DT * k3[0], y + DT * k3[1], z + DT * k3[2], k4);

  trail.x = x + (DT / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
  trail.y = y + (DT / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
  trail.z = z + (DT / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]);

  const h = trail.head;
  trail.px[h] = trail.x;
  trail.py[h] = trail.y;
  trail.pz[h] = trail.z;
  trail.head = (h + 1) % TRAIL_LEN;
  if (trail.count < TRAIL_LEN) trail.count++;
}

const trails = [];
for (let i = 0; i < NUM_TRAILS; i++) {
  const trail = {
    x: 0.4 + i * 0.42,
    y: 0.8 - i * 0.25,
    z: 18 + i * 1.4,
    px: new Float32Array(TRAIL_LEN),
    py: new Float32Array(TRAIL_LEN),
    pz: new Float32Array(TRAIL_LEN),
    head: 0,
    count: 0,
    hueShift: i * 16 - 24,
  };
  for (let s = 0; s < WARMUP_STEPS; s++) stepRK4(trail);
  trails.push(trail);
}

// Persistent offscreen fade layer gives soft photographic phosphor persistence behind live trails.
const decayCanvas = document.createElement('canvas');
const decayCtx = decayCanvas.getContext('2d');

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  decayCanvas.width = canvas.width;
  decayCanvas.height = canvas.height;
  decayCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
  decayCtx.fillStyle = '#06070d';
  decayCtx.fillRect(0, 0, width, height);
}

function project(wx, wy, wz, cosY, sinY, cosP, sinP, cx, cy, scale, out) {
  const cz = wz - 26.5;
  const rx = wx * cosY - wy * sinY;
  const ry = wx * sinY + wy * cosY;
  const rz = cz * cosP - ry * sinP;
  const depth = ry * cosP + cz * sinP;
  const persp = 92 / (92 + depth * 0.65);
  out[0] = cx + rx * scale * persp;
  out[1] = cy - rz * scale * persp;
}

const ptA = new Float64Array(2);
const ptB = new Float64Array(2);

function render(elapsed) {
  // Soft trail decay onto the offscreen persistence buffer.
  decayCtx.globalCompositeOperation = 'source-over';
  decayCtx.fillStyle = 'rgba(6, 7, 13, 0.14)';
  decayCtx.fillRect(0, 0, width, height);

  // Face the twin butterfly wings directly (-pi/4 aligns the x=y wing plane across the viewport).
  const yaw = -0.78 + Math.sin(elapsed * YAW_SPEED) * 0.32;
  const pitch = 0.16 + Math.cos(elapsed * 0.38) * 0.12;
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);

  const cx = width >= 920 ? width * 0.37 : width * 0.5;
  const cy = height * 0.52;
  const scale = Math.min(width, height) * 0.0195;

  // Stamp recent active ribbon tips into the soft-decaying phosphor layer.
  decayCtx.globalCompositeOperation = 'lighter';
  decayCtx.lineCap = 'round';
  for (let t = 0; t < NUM_TRAILS; t++) {
    const tr = trails[t];
    const recent = Math.min(tr.count - 1, 24);
    const startOffset = tr.count - 1 - recent;
    const baseIdx = (tr.head - tr.count + TRAIL_LEN) % TRAIL_LEN;
    const idx0 = (baseIdx + startOffset) % TRAIL_LEN;
    project(tr.px[idx0], tr.py[idx0], tr.pz[idx0], cosY, sinY, cosP, sinP, cx, cy, scale, ptA);
    const lobeHue = tr.x >= 0 ? 196 + tr.hueShift : 18 + tr.hueShift;
    decayCtx.strokeStyle = `hsla(${lobeHue}, 92%, 62%, 0.24)`;
    decayCtx.lineWidth = 4.2;
    decayCtx.beginPath();
    decayCtx.moveTo(ptA[0], ptA[1]);
    for (let s = 1; s <= recent; s++) {
      const idx = (baseIdx + startOffset + s) % TRAIL_LEN;
      project(tr.px[idx], tr.py[idx], tr.pz[idx], cosY, sinY, cosP, sinP, cx, cy, scale, ptB);
      decayCtx.lineTo(ptB[0], ptB[1]);
    }
    decayCtx.stroke();
  }

  // Composite persistence backdrop to main canvas.
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(decayCanvas, 0, 0, width, height);

  // Subtle polar phase-space crosshairs behind the twin lobes.
  ctx.strokeStyle = 'rgba(140, 165, 220, 0.07)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, scale * 22, 0, Math.PI * 2);
  ctx.moveTo(cx - scale * 27, cy);
  ctx.lineTo(cx + scale * 27, cy);
  ctx.moveTo(cx, cy - scale * 24);
  ctx.lineTo(cx, cy + scale * 24);
  ctx.stroke();

  // Draw the full crisp tapered orbital ribbons with additive luminance.
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const CHUNK = 14;
  for (let t = 0; t < NUM_TRAILS; t++) {
    const tr = trails[t];
    const baseIdx = (tr.head - tr.count + TRAIL_LEN) % TRAIL_LEN;

    for (let s = 0; s < tr.count - 1; s += CHUNK) {
      const end = Math.min(tr.count - 1, s + CHUNK);
      const frac = end / tr.count;
      const midIdx = (baseIdx + Math.floor((s + end) * 0.5)) % TRAIL_LEN;
      const wx = tr.px[midIdx];
      const wz = tr.pz[midIdx];
      // Blend hue smoothly between cyan right lobe and warm coral/violet left lobe.
      const lobeMix = Math.max(0, Math.min(1, (wx + 16) / 32));
      const hue = 16 + lobeMix * 184 + (wz - 25) * 0.7 + tr.hueShift;
      const alpha = frac * frac * 0.72 + 0.03;

      ctx.strokeStyle = `hsla(${hue.toFixed(0)}, 92%, ${Math.round(52 + frac * 26)}%, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 0.8 + frac * 1.9;
      ctx.beginPath();
      for (let i = s; i <= end; i++) {
        const idx = (baseIdx + i) % TRAIL_LEN;
        project(tr.px[idx], tr.py[idx], tr.pz[idx], cosY, sinY, cosP, sinP, cx, cy, scale, ptA);
        if (i === s) ctx.moveTo(ptA[0], ptA[1]);
        else ctx.lineTo(ptA[0], ptA[1]);
      }
      ctx.stroke();
    }

    // Active glowing particle head.
    const headIdx = (tr.head - 1 + TRAIL_LEN) % TRAIL_LEN;
    project(tr.px[headIdx], tr.py[headIdx], tr.pz[headIdx], cosY, sinY, cosP, sinP, cx, cy, scale, ptA);
    const sprite = tr.x >= 0 ? cyanGlow : coralGlow;
    ctx.drawImage(sprite, ptA[0] - 28, ptA[1] - 28, 56, 56);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ptA[0], ptA[1], 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalCompositeOperation = 'source-over';
  const lead = trails[0];
  xyzEl.textContent = `(${lead.x.toFixed(1)}, ${lead.y.toFixed(1)}, ${lead.z.toFixed(1)})`;
}

new ResizeObserver(() => {
  layout();
  render(0);
}).observe(hero);
layout();
render(0);

let lastNow = performance.now();
const startNow = lastNow;
let stepBudget = 0;

function frame(now) {
  const dt = Math.min(0.2, Math.max(0.008, (now - lastNow) / 1000));
  lastNow = now;
  stepBudget += dt * STEPS_PER_SEC;
  const steps = Math.min(60, Math.floor(stepBudget));
  stepBudget -= steps;
  for (let s = 0; s < steps; s++) {
    for (let t = 0; t < NUM_TRAILS; t++) stepRK4(trails[t]);
  }
  render((now - startNow) / 1000);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
