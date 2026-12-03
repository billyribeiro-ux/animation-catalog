/**
 * Radar weather sweep. A rotating Doppler PPI scope reveals drifting multi-cell storm
 * precipitation clusters in green and amber, with angular phosphor persistence and
 * pre-baked radial echo sprites for fast software rendering.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP_SPEED = 1.95; // radar beam angular speed in radians per second
const DECAY_RATE = 0.52; // exponential phosphor fade per radian behind the sweep
const BASE_GLOW = 0.24; // minimum ambient echo brightness before next sweep
const WIND_X = 0.032; // normalized eastward storm drift per second
const WIND_Y = -0.014; // normalized northward storm drift per second
const SWEEP_ARC = 1.15; // luminous trailing sweep wedge span in radians
const RANGE_RINGS = 4; // concentric range graticule circles
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const azEl = document.querySelector('[data-az]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TWO_PI = Math.PI * 2;

// Pre-bake soft radial precipitation sprites (zero gradients inside the frame loop).
function makeSprite(size, stops) {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const g = off.getContext('2d');
  const half = size / 2;
  const grad = g.createRadialGradient(half, half, 0, half, half, half);
  for (const [offset, color] of stops) grad.addColorStop(offset, color);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return off;
}

const SPRITE_LIGHT = makeSprite(96, [
  [0, 'rgba(26, 198, 108, 0.78)'],
  [0.52, 'rgba(18, 152, 86, 0.48)'],
  [0.82, 'rgba(12, 88, 56, 0.14)'],
  [1, 'rgba(10, 60, 40, 0)'],
]);
const SPRITE_MOD = makeSprite(96, [
  [0, 'rgba(138, 232, 54, 0.88)'],
  [0.48, 'rgba(66, 208, 86, 0.62)'],
  [0.8, 'rgba(28, 162, 84, 0.14)'],
  [1, 'rgba(20, 120, 70, 0)'],
]);
const SPRITE_AMBER = makeSprite(96, [
  [0, 'rgba(255, 178, 24, 0.96)'],
  [0.44, 'rgba(246, 134, 18, 0.78)'],
  [0.76, 'rgba(214, 88, 16, 0.24)'],
  [1, 'rgba(180, 60, 14, 0)'],
]);
const SPRITE_CORE = makeSprite(64, [
  [0, 'rgba(255, 118, 30, 0.98)'],
  [0.45, 'rgba(235, 68, 26, 0.82)'],
  [0.78, 'rgba(196, 38, 22, 0.22)'],
  [1, 'rgba(160, 24, 18, 0)'],
]);

// Pre-bake smooth angular sweep phosphor wedge onto an offscreen canvas.
const WEDGE_SIZE = 512;
const wedgeCanvas = document.createElement('canvas');
wedgeCanvas.width = WEDGE_SIZE;
wedgeCanvas.height = WEDGE_SIZE;
{
  const g = wedgeCanvas.getContext('2d');
  const c = WEDGE_SIZE / 2;
  const slices = 34;
  for (let i = 0; i < slices; i++) {
    const f0 = i / slices;
    const f1 = (i + 1) / slices;
    const a0 = -SWEEP_ARC * f1;
    const a1 = -SWEEP_ARC * f0;
    const alpha = Math.pow(1 - f0, 2.2) * 0.34;
    g.beginPath();
    g.moveTo(c, c);
    g.arc(c, c, c - 2, a0, a1);
    g.closePath();
    g.fillStyle = `rgba(64, 246, 154, ${alpha.toFixed(4)})`;
    g.fill();
  }
}

// Multi-lobe drifting storm cells in normalized scope coordinates [-1..1].
const CELLS = [
  // Primary supercell front (upper right / east quadrant)
  { x: 0.22, y: -0.26, r: 0.40, tier: 0, phase: 0.3 },
  { x: 0.38, y: -0.14, r: 0.35, tier: 0, phase: 1.1 },
  { x: 0.14, y: -0.10, r: 0.30, tier: 0, phase: 2.0 },
  { x: 0.28, y: -0.22, r: 0.26, tier: 1, phase: 0.7 },
  { x: 0.37, y: -0.16, r: 0.21, tier: 1, phase: 1.6 },
  { x: 0.30, y: -0.21, r: 0.17, tier: 2, phase: 0.9 },
  { x: 0.36, y: -0.17, r: 0.12, tier: 2, phase: 1.4 },
  { x: 0.31, y: -0.20, r: 0.08, tier: 3, phase: 0.4 },
  // Squall line band (lower left / southwest quadrant)
  { x: -0.34, y: 0.28, r: 0.42, tier: 0, phase: 1.5 },
  { x: -0.16, y: 0.44, r: 0.36, tier: 0, phase: 2.4 },
  { x: -0.46, y: 0.10, r: 0.32, tier: 0, phase: 0.6 },
  { x: -0.32, y: 0.26, r: 0.26, tier: 1, phase: 2.1 },
  { x: -0.19, y: 0.40, r: 0.22, tier: 1, phase: 1.2 },
  { x: -0.30, y: 0.28, r: 0.17, tier: 2, phase: 1.8 },
  { x: -0.20, y: 0.39, r: 0.14, tier: 2, phase: 0.5 },
  { x: -0.29, y: 0.29, r: 0.08, tier: 3, phase: 2.6 },
  // Secondary convective cluster (southeast)
  { x: 0.34, y: 0.38, r: 0.33, tier: 0, phase: 0.9 },
  { x: 0.46, y: 0.26, r: 0.26, tier: 0, phase: 2.8 },
  { x: 0.37, y: 0.34, r: 0.20, tier: 1, phase: 1.4 },
  { x: 0.39, y: 0.33, r: 0.13, tier: 2, phase: 2.2 },
  // Northwest trailing shower band
  { x: -0.32, y: -0.42, r: 0.34, tier: 0, phase: 1.9 },
  { x: -0.14, y: -0.50, r: 0.28, tier: 0, phase: 0.2 },
  { x: -0.26, y: -0.44, r: 0.20, tier: 1, phase: 2.7 },
  { x: -0.24, y: -0.44, r: 0.12, tier: 2, phase: 1.0 },
];
const TIER_SPRITES = [SPRITE_LIGHT, SPRITE_MOD, SPRITE_AMBER, SPRITE_CORE];

let width = 1280;
let height = 720;
let cx = 800;
let cy = 360;
let radius = 290;
let bgGrad = null;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const wide = width >= 900;
  cx = wide ? width * 0.65 : width * 0.5;
  cy = height * 0.5;
  radius = Math.min(wide ? width * 0.31 : width * 0.42, height * 0.43);

  bgGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius * 1.35);
  bgGrad.addColorStop(0, '#091b16');
  bgGrad.addColorStop(0.72, '#06120f');
  bgGrad.addColorStop(1, '#040908');
}

function wrapCoord(v) {
  return ((((v + 1.15) % 2.3) + 2.3) % 2.3) - 1.15;
}

const startTime = performance.now();

function render(elapsed) {
  const sweepAngle = (-Math.PI * 0.35 + elapsed * SWEEP_SPEED) % TWO_PI;

  ctx.globalAlpha = 1;
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle background tactical coordinate grid.
  ctx.strokeStyle = 'rgba(72, 242, 158, 0.045)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  const step = 48;
  for (let x = cx % step; x < width; x += step) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = cy % step; y < height; y += step) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  // Scope bezel shadow and dark phosphor dish.
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 10, 0, TWO_PI);
  ctx.fillStyle = '#040c09';
  ctx.fill();
  ctx.strokeStyle = 'rgba(72, 242, 158, 0.24)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Clip everything inside the radar scope aperture.
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, TWO_PI);
  ctx.clip();

  // Draw drifting storm cells by reflectivity tier so amber/orange convective cores layer cleanly over green rain shields.
  ctx.globalCompositeOperation = 'source-over';
  for (let tier = 0; tier < TIER_SPRITES.length; tier++) {
    const sprite = TIER_SPRITES[tier];
    for (let i = 0; i < CELLS.length; i++) {
      const cell = CELLS[i];
      if (cell.tier !== tier) continue;
      const nx = wrapCoord(cell.x + elapsed * WIND_X + Math.sin(elapsed * 0.4 + cell.phase) * 0.025);
      const ny = wrapCoord(cell.y + elapsed * WIND_Y + Math.cos(elapsed * 0.35 + cell.phase) * 0.02);
      const px = cx + nx * radius;
      const py = cy + ny * radius;

      const theta = Math.atan2(py - cy, px - cx);
      const lag = (((sweepAngle - theta) % TWO_PI) + TWO_PI) % TWO_PI;
      const persistence = BASE_GLOW + (1 - BASE_GLOW) * Math.exp(-lag * DECAY_RATE);
      const breathe = 1 + 0.06 * Math.sin(elapsed * 1.4 + cell.phase);
      const size = cell.r * radius * 2 * breathe;

      ctx.globalAlpha = persistence;
      ctx.drawImage(sprite, px - size * 0.5, py - size * 0.5, size, size);
    }
  }
  ctx.globalAlpha = 1;

  // Graticule range rings and radial azimuth lines.
  ctx.strokeStyle = 'rgba(78, 240, 160, 0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let r = 1; r <= RANGE_RINGS; r++) {
    const rr = (radius * r) / RANGE_RINGS;
    ctx.moveTo(cx + rr, cy);
    ctx.arc(cx, cy, rr, 0, TWO_PI);
  }
  for (let a = 0; a < 8; a++) {
    const ang = (a * Math.PI) / 4;
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ang) * radius, cy + Math.sin(ang) * radius);
  }
  ctx.stroke();

  // Rotating luminous sweep phosphor fan + leading scan line.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(sweepAngle);
  ctx.drawImage(wedgeCanvas, -radius, -radius, radius * 2, radius * 2);

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(radius, 0);
  ctx.strokeStyle = '#7dffbe';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.restore();

  // Center emitter dot.
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, TWO_PI);
  ctx.fillStyle = '#a8ffd2';
  ctx.fill();
  ctx.restore();

  // Outer compass degree ticks & cardinal labels.
  ctx.strokeStyle = 'rgba(92, 242, 168, 0.36)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let deg = 0; deg < 360; deg += 10) {
    const rad = (deg * Math.PI) / 180;
    const major = deg % 30 === 0;
    const r0 = radius + 2;
    const r1 = radius + (major ? 10 : 5);
    ctx.moveTo(cx + Math.cos(rad) * r0, cy + Math.sin(rad) * r0);
    ctx.lineTo(cx + Math.cos(rad) * r1, cy + Math.sin(rad) * r1);
  }
  ctx.stroke();

  ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = 'rgba(130, 238, 182, 0.72)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cardinals = [
    ['000', -Math.PI / 2],
    ['090', 0],
    ['180', Math.PI / 2],
    ['270', Math.PI],
  ];
  for (const [label, ang] of cardinals) {
    ctx.fillText(label, cx + Math.cos(ang) * (radius + 22), cy + Math.sin(ang) * (radius + 22));
  }

  const deg = Math.round(((((sweepAngle + Math.PI / 2) % TWO_PI) + TWO_PI) % TWO_PI) * (180 / Math.PI)) % 360;
  azEl.textContent = `${String(deg).padStart(3, '0')}°`;
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render((now - startTime) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
