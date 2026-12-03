/**
 * 2D LiDAR beam sweeping a minimalist architectural room silhouette.
 *
 * 360 angular samples pre-intersect an architectural wall-segment map from the scanner origin.
 * Each frame advances the beam azimuth by wall-clock time, lighting the leading wedge and
 * computing phosphor decay for every distance return dot around the room perimeter.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RAY_COUNT = 360; // angular distance samples per full revolution
const SWEEP_SPEED = 1.95; // radians per second (rotational velocity)
const BEAM_ARC = 0.68; // radians of trailing luminous sweep wedge
const DECAY_RAD = 6.1; // radians behind beam before point returns dim out
const MAX_RANGE = 0.94; // maximum normalized scan radius
const PALETTE = {
  bg: '#060a0e',
  ring: 'rgba(56, 242, 180, 0.13)',
  wallHint: 'rgba(148, 198, 210, 0.16)',
  beamCore: '#9effde',
  dotHot: '#d4fff0',
  dotMid: '#38f2b4',
  dotCool: '#22b8cf',
};
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const azOut = document.querySelector('[data-az]');
const distOut = document.querySelector('[data-dist]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;

// Normalized architectural room segments around sensor at (0, 0) in [-1, 1] space.
const SEGMENTS = [
  // Outer faceted gallery walls with recessed alcoves
  [-0.78, -0.58, -0.18, -0.58],
  [-0.18, -0.58, -0.18, -0.78],
  [-0.18, -0.78, 0.42, -0.78],
  [0.42, -0.78, 0.78, -0.42],
  [0.78, -0.42, 0.78, 0.24],
  [0.78, 0.24, 0.56, 0.24],
  [0.56, 0.24, 0.56, 0.68],
  [0.56, 0.68, -0.12, 0.76],
  [-0.12, 0.76, -0.62, 0.62],
  [-0.62, 0.62, -0.82, 0.22],
  [-0.82, 0.22, -0.64, 0.04],
  [-0.64, 0.04, -0.78, -0.58],
  // Interior structural pillar (square column)
  [0.24, -0.34, 0.40, -0.34],
  [0.40, -0.34, 0.40, -0.18],
  [0.40, -0.18, 0.24, -0.18],
  [0.24, -0.18, 0.24, -0.34],
  // Angled partition baffle
  [-0.44, 0.14, -0.16, 0.42],
  [-0.16, 0.42, -0.22, 0.47],
  [-0.22, 0.47, -0.50, 0.19],
  [-0.50, 0.19, -0.44, 0.14],
  // Secondary desk obstacle
  [0.22, 0.34, 0.42, 0.28],
  [0.42, 0.28, 0.45, 0.38],
  [0.45, 0.38, 0.25, 0.44],
  [0.25, 0.44, 0.22, 0.34],
];

// Analytical ray-segment intersection from origin (0, 0) along angle theta.
function castRay(theta) {
  const dx = Math.cos(theta);
  const dy = Math.sin(theta);
  let bestT = MAX_RANGE;
  let hit = false;

  for (let i = 0; i < SEGMENTS.length; i++) {
    const [x1, y1, x2, y2] = SEGMENTS[i];
    const sx = x2 - x1;
    const sy = y2 - y1;
    const denom = dx * sy - dy * sx;
    if (Math.abs(denom) < 1e-6) continue;
    const t = (x1 * sy - y1 * sx) / denom;
    const u = (x1 * dy - y1 * dx) / denom;
    if (t > 0.02 && t < bestT && u >= 0 && u <= 1) {
      bestT = t;
      hit = true;
    }
  }
  return { dist: bestT, hit };
}

// Precompute 360 ray return coordinates with subtle micro-jitter like a real sensor.
const samples = Array.from({ length: RAY_COUNT }, (_, i) => {
  const angle = (i / RAY_COUNT) * Math.PI * 2;
  const res = castRay(angle);
  const jitter = (Math.sin(i * 12.9898) * 43758.5453) % 1;
  const dist = res.dist + jitter * 0.0045;
  return {
    angle,
    dist,
    hit: res.hit,
    x: Math.cos(angle) * dist,
    y: Math.sin(angle) * dist,
  };
});

// Pre-bake luminous return glow sprite once.
const dotSprite = document.createElement('canvas');
dotSprite.width = 24;
dotSprite.height = 24;
const dctx = dotSprite.getContext('2d');
const dg = dctx.createRadialGradient(12, 12, 1, 12, 12, 12);
dg.addColorStop(0, 'rgba(180, 255, 228, 1)');
dg.addColorStop(0.35, 'rgba(56, 242, 180, 0.65)');
dg.addColorStop(1, 'rgba(56, 242, 180, 0)');
dctx.fillStyle = dg;
dctx.fillRect(0, 0, 24, 24);

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function render(now) {
  const TWO_PI = Math.PI * 2;
  const sweepAngle = (now * SWEEP_SPEED + 0.55) % TWO_PI;
  const leadIdx = Math.floor((sweepAngle / TWO_PI) * RAY_COUNT) % RAY_COUNT;
  const leadSample = samples[leadIdx];

  azOut.textContent = `${String(Math.round((sweepAngle * 180) / Math.PI)).padStart(3, '0')}°`;
  distOut.textContent = `${(leadSample.dist * 7.4).toFixed(2)} m`;

  const cx = width * 0.65;
  const cy = height * 0.51;
  const scale = Math.min(width * 0.36, height * 0.44);

  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, width, height);

  // Polar range rings and cardinal crosshairs.
  ctx.strokeStyle = PALETTE.ring;
  ctx.lineWidth = 1;
  for (let r = 1; r <= 4; r++) {
    ctx.beginPath();
    ctx.arc(cx, cy, (scale * r) / 4, 0, TWO_PI);
    ctx.stroke();
  }
  ctx.beginPath();
  for (let a = 0; a < 8; a++) {
    const ang = (a * Math.PI) / 4;
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ang) * scale * 1.04, cy + Math.sin(ang) * scale * 1.04);
  }
  ctx.stroke();

  // Faint blueprint outline of the room silhouette.
  ctx.strokeStyle = PALETTE.wallHint;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < SEGMENTS.length; i++) {
    const [x1, y1, x2, y2] = SEGMENTS[i];
    ctx.moveTo(cx + x1 * scale, cy + y1 * scale);
    ctx.lineTo(cx + x2 * scale, cy + y2 * scale);
  }
  ctx.stroke();

  // Sweeping conical beam wedge clipped to hit distances.
  const wedgeSteps = 26;
  for (let s = 0; s < wedgeSteps; s++) {
    const frac0 = s / wedgeSteps;
    const frac1 = (s + 1) / wedgeSteps;
    const a0 = sweepAngle - frac0 * BEAM_ARC;
    const a1 = sweepAngle - frac1 * BEAM_ARC;
    const idx = Math.floor((((a0 % TWO_PI) + TWO_PI) % TWO_PI) / TWO_PI * RAY_COUNT) % RAY_COUNT;
    const dist = samples[idx].dist * scale;
    const alpha = Math.pow(1 - frac0, 2.2) * 0.24;
    ctx.fillStyle = `rgba(56, 242, 180, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a0) * dist, cy + Math.sin(a0) * dist);
    ctx.lineTo(cx + Math.cos(a1) * dist, cy + Math.sin(a1) * dist);
    ctx.closePath();
    ctx.fill();
  }

  // Crisp leading laser ray line.
  const leadX = cx + leadSample.x * scale;
  const leadY = cy + leadSample.y * scale;
  ctx.strokeStyle = PALETTE.beamCore;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(leadX, leadY);
  ctx.stroke();

  // Luminous LiDAR point-cloud distance returns with phosphor persistence.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < RAY_COUNT; i++) {
    const s = samples[i];
    if (!s.hit) continue;
    let delta = sweepAngle - s.angle;
    if (delta < 0) delta += TWO_PI;
    const freshness = Math.max(0.28, 1 - delta / DECAY_RAD);
    const px = cx + s.x * scale;
    const py = cy + s.y * scale;

    if (delta < 1.55) {
      const glowFactor = 1 - delta / 1.55;
      const sz = 12 * glowFactor + 4.5;
      ctx.globalAlpha = glowFactor * 0.85;
      ctx.drawImage(dotSprite, px - sz, py - sz, sz * 2, sz * 2);
    }

    ctx.globalAlpha = freshness;
    ctx.fillStyle = delta < 0.7 ? PALETTE.dotHot : delta < 3.0 ? PALETTE.dotMid : PALETTE.dotCool;
    const r = delta < 0.55 ? 3.8 : delta < 2.4 ? 2.8 : 2.3;
    ctx.fillRect(px - r * 0.5, py - r * 0.5, r, r);
  }
  ctx.restore();

  // Active impact reticle on the leading ray.
  ctx.strokeStyle = PALETTE.dotHot;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(leadX, leadY, 7, 0, TWO_PI);
  ctx.stroke();

  // Central sensor housing node.
  ctx.fillStyle = '#0d1a20';
  ctx.strokeStyle = PALETTE.beamCore;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(cx, cy, 8, 0, TWO_PI);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.beamCore;
  ctx.beginPath();
  ctx.arc(cx, cy, 2.8, 0, TWO_PI);
  ctx.fill();
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
