/**
 * Pendulum Spiral Rosette.
 * A three-arm compound pendulum rotates continuously around a central pivot, sweeping
 * an intricate luminous rose-gold and lavender rosette trail that fades gradually over time.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ARM_RATIOS = [0.46, 0.34, 0.2]; // fractional arm lengths summing to 1.0
const ARM_SPEEDS = [1.0, -3.04, 7.08]; // near-harmonic ratios produce slowly precessing rosettes
const TRAIL_POINTS = 1500; // retained curve vertices before full trail fade
const DRAW_SPEED = 1.65; // radians per second of base pendulum rotation
const FIXED_DT = 1 / 90; // smooth curve sampling step
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let cx = 760;
let cy = 360;
let maxR = 260;
let bgGrad = null;
let simTime = 0;
let lastWall = performance.now() / 1000;

function makeTipGlow() {
  const c = document.createElement('canvas');
  c.width = 80;
  c.height = 80;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(40, 40, 0, 40, 40, 40);
  grad.addColorStop(0, 'rgba(255, 248, 232, 0.98)');
  grad.addColorStop(0.28, 'rgba(255, 162, 198, 0.56)');
  grad.addColorStop(0.65, 'rgba(182, 128, 255, 0.18)');
  grad.addColorStop(1, 'rgba(182, 128, 255, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 80, 80);
  return c;
}

const tipGlow = makeTipGlow();

// Ring buffer of normalized tip coordinates so resizing never breaks the rosette geometry.
const trailX = new Float32Array(TRAIL_POINTS);
const trailY = new Float32Array(TRAIL_POINTS);
const trailHue = new Float32Array(TRAIL_POINTS);
let trailHead = 0;
let trailCount = 0;

function jointsAt(t) {
  const a1 = t * ARM_SPEEDS[0] - Math.PI * 0.5;
  const a2 = t * ARM_SPEEDS[1] + 0.6;
  const a3 = t * ARM_SPEEDS[2] - 0.35;

  const x1 = Math.cos(a1) * ARM_RATIOS[0];
  const y1 = Math.sin(a1) * ARM_RATIOS[0];
  const x2 = x1 + Math.cos(a2) * ARM_RATIOS[1];
  const y2 = y1 + Math.sin(a2) * ARM_RATIOS[1];
  const x3 = x2 + Math.cos(a3) * ARM_RATIOS[2];
  const y3 = y2 + Math.sin(a3) * ARM_RATIOS[2];
  return { x1, y1, x2, y2, x3, y3 };
}

function pushSample(t) {
  const j = jointsAt(t);
  trailX[trailHead] = j.x3;
  trailY[trailHead] = j.y3;
  trailHue[trailHead] = (t * 28) % 360;
  trailHead = (trailHead + 1) % TRAIL_POINTS;
  if (trailCount < TRAIL_POINTS) trailCount++;
}

function warmStart() {
  simTime = 0;
  trailHead = 0;
  trailCount = 0;
  // Pre-draw multiple revolutions so frame 0 opens with a lush woven rosette and visible fade.
  const totalSteps = Math.round(16 / FIXED_DT);
  for (let i = 0; i < totalSteps; i++) {
    simTime += FIXED_DT * DRAW_SPEED;
    pushSample(simTime);
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  cx = width >= 900 ? width * 0.62 : width * 0.5;
  cy = height * 0.5;
  maxR = Math.min(width * 0.33, height * 0.42);

  bgGrad = ctx.createRadialGradient(cx, cy, 18, cx, cy, Math.max(width, height) * 0.72);
  bgGrad.addColorStop(0, '#1d1228');
  bgGrad.addColorStop(0.48, '#100b18');
  bgGrad.addColorStop(1, '#0b0810');
}

function render() {
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle brass astrolabe reference rings around the central bearing.
  ctx.strokeStyle = 'rgba(255, 206, 224, 0.075)';
  ctx.lineWidth = 1;
  for (let ring = 0.36; ring <= 1.06; ring += 0.35) {
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * ring, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Draw the glowing rosette trail in grouped buckets for smooth fade and high speed.
  if (trailCount > 1) {
    const startIdx = (trailHead - trailCount + TRAIL_POINTS) % TRAIL_POINTS;
    const buckets = 36;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalCompositeOperation = 'lighter';

    for (let b = 0; b < buckets; b++) {
      const from = Math.floor((b / buckets) * (trailCount - 1));
      const to = Math.floor(((b + 1) / buckets) * (trailCount - 1));
      if (to <= from) continue;

      const ageFrac = (b + 0.5) / buckets; // 0 = oldest faded tail, 1 = bright fresh head
      const fade = Math.pow(ageFrac, 1.85);

      // Color sweeps gracefully from soft lavender at older arcs -> rose-gold -> warm champagne at tip.
      const r = Math.round(166 + ageFrac * 89);
      const g = Math.round(118 + Math.pow(ageFrac, 1.3) * 114);
      const bl = Math.round(245 - ageFrac * 42);

      ctx.beginPath();
      for (let k = from; k <= to; k++) {
        const idx = (startIdx + k) % TRAIL_POINTS;
        const px = cx + trailX[idx] * maxR;
        const py = cy + trailY[idx] * maxR;
        if (k === from) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }

      // Soft bloom pass.
      ctx.strokeStyle = `rgba(${r}, ${g}, ${bl}, ${(fade * 0.25).toFixed(3)})`;
      ctx.lineWidth = 2.2 + ageFrac * 6.2;
      ctx.stroke();

      // Crisp luminous filament core.
      ctx.strokeStyle = `rgba(${Math.min(255, r + 24)}, ${Math.min(255, g + 28)}, ${Math.min(255, bl + 16)}, ${(fade * 0.94).toFixed(3)})`;
      ctx.lineWidth = 0.8 + ageFrac * 1.9;
      ctx.stroke();
    }
  }

  // Articulated 3-arm compound pendulum mechanism.
  const j = jointsAt(simTime);
  const p0x = cx;
  const p0y = cy;
  const p1x = cx + j.x1 * maxR;
  const p1y = cy + j.y1 * maxR;
  const p2x = cx + j.x2 * maxR;
  const p2y = cy + j.y2 * maxR;
  const p3x = cx + j.x3 * maxR;
  const p3y = cy + j.y3 * maxR;

  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = 'rgba(255, 224, 200, 0.52)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p0x, p0y);
  ctx.lineTo(p1x, p1y);
  ctx.lineTo(p2x, p2y);
  ctx.lineTo(p3x, p3y);
  ctx.stroke();

  // Bearing joints at pivot and elbows.
  const joints = [
    [p0x, p0y, 5.5, '#f5d2a8'],
    [p1x, p1y, 4.2, '#f5c2d4'],
    [p2x, p2y, 3.6, '#d4b8ff'],
  ];
  for (let i = 0; i < joints.length; i++) {
    const [jx, jy, jr, color] = joints[i];
    ctx.fillStyle = '#120b1a';
    ctx.beginPath();
    ctx.arc(jx, jy, jr + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(jx, jy, jr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Luminous stylus tip with pre-rendered soft glow.
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.95;
  ctx.drawImage(tipGlow, p3x - 32, p3y - 32, 64, 64);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#fff9f2';
  ctx.beginPath();
  ctx.arc(p3x, p3y, 4.5, 0, Math.PI * 2);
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
  const steps = Math.max(1, Math.min(48, Math.ceil(elapsed / FIXED_DT)));
  const subDt = elapsed / steps;
  for (let s = 0; s < steps; s++) {
    simTime += subDt * DRAW_SPEED;
    pushSample(simTime);
  }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
