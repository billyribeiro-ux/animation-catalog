/**
 * Falling Snow Parallax.
 *
 * Pre-renders soft hexagonal dendritic snowflakes across three distinct depth planes
 * (far mist, mid crystal, foreground bokeh) and integrates their descent and sinusoidal
 * wind gusts analytically in wall-clock time over a dark winter sky and alpine ridge.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LAYER_COUNTS = [150, 88, 34]; // snowflake counts for far, mid and near parallax planes
const FALL_SPEEDS = [34, 82, 168]; // downward speed in px/s per depth layer
const BASE_WIND = 36; // steady horizontal drift in px/s at mid depth
const GUST_AMP = 58; // peak sinusoidal wind gust amplitude in px/s
const GUST_FREQ = 0.68; // wind gust oscillation frequency in rad/s
const SPIN_SPEED = 0.75; // base crystal rotation speed in rad/s
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const gustEl = document.querySelector('[data-gust]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Draw a 6-fold hexagonal crystal onto an offscreen sprite canvas.
function makeSnowflakeSprite(size, detail, glowAlpha, strokeAlpha) {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const g = off.getContext('2d');
  const c = size * 0.5;
  const r = size * 0.37;

  // Soft outer frosted halo.
  const halo = g.createRadialGradient(c, c, 0, c, c, size * 0.5);
  halo.addColorStop(0, `rgba(235, 246, 255, ${glowAlpha})`);
  halo.addColorStop(0.42, `rgba(195, 224, 255, ${(glowAlpha * 0.42).toFixed(3)})`);
  halo.addColorStop(1, 'rgba(180, 215, 255, 0)');
  g.fillStyle = halo;
  g.fillRect(0, 0, size, size);

  // Inner translucent hexagonal plate.
  g.save();
  g.translate(c, c);
  g.fillStyle = `rgba(240, 248, 255, ${(strokeAlpha * 0.22).toFixed(3)})`;
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const x = Math.cos(a) * r * 0.42;
    const y = Math.sin(a) * r * 0.42;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
  g.fill();

  // Six symmetric hexagonal arms with dendritic side branches.
  g.strokeStyle = `rgba(244, 250, 255, ${strokeAlpha})`;
  g.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    g.save();
    g.rotate((i * Math.PI) / 3);
    g.lineWidth = detail >= 2 ? size * 0.032 : size * 0.045;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(r, 0);
    g.stroke();

    if (detail >= 1) {
      g.lineWidth = size * 0.022;
      const b1 = r * 0.52;
      const b2 = r * 0.78;
      const len1 = r * 0.34;
      const len2 = r * 0.22;
      g.beginPath();
      g.moveTo(b1, 0);
      g.lineTo(b1 + len1 * 0.65, len1 * 0.68);
      g.moveTo(b1, 0);
      g.lineTo(b1 + len1 * 0.65, -len1 * 0.68);
      if (detail >= 2) {
        g.moveTo(b2, 0);
        g.lineTo(b2 + len2 * 0.65, len2 * 0.68);
        g.moveTo(b2, 0);
        g.lineTo(b2 + len2 * 0.65, -len2 * 0.68);
      }
      g.stroke();
    }
    g.restore();
  }

  // Hexagonal core ring.
  g.strokeStyle = `rgba(244, 250, 255, ${(strokeAlpha * 0.72).toFixed(3)})`;
  g.lineWidth = size * 0.02;
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const x = Math.cos(a) * r * 0.36;
    const y = Math.sin(a) * r * 0.36;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
  g.stroke();
  g.restore();

  return off;
}

const sprites = [
  makeSnowflakeSprite(32, 0, 0.55, 0.65),
  makeSnowflakeSprite(56, 1, 0.42, 0.85),
  makeSnowflakeSprite(96, 2, 0.48, 0.78),
];

// Deterministic seeded flake properties across all three depth planes.
let seed = 48271;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

const totalFlakes = LAYER_COUNTS[0] + LAYER_COUNTS[1] + LAYER_COUNTS[2];
const fLayer = new Uint8Array(totalFlakes);
const fX0 = new Float32Array(totalFlakes);
const fY0 = new Float32Array(totalFlakes);
const fSize = new Float32Array(totalFlakes);
const fSpeed = new Float32Array(totalFlakes);
const fPhase = new Float32Array(totalFlakes);
const fSpin = new Float32Array(totalFlakes);
const fAlpha = new Float32Array(totalFlakes);

const sizeBands = [
  [8, 16],
  [20, 34],
  [44, 72],
];
const alphaBands = [
  [0.24, 0.48],
  [0.48, 0.78],
  [0.42, 0.74],
];

let cursor = 0;
for (let layer = 0; layer < 3; layer++) {
  const [minS, maxS] = sizeBands[layer];
  const [minA, maxA] = alphaBands[layer];
  for (let i = 0; i < LAYER_COUNTS[layer]; i++) {
    fLayer[cursor] = layer;
    fX0[cursor] = rand();
    fY0[cursor] = rand();
    fSize[cursor] = minS + rand() * (maxS - minS);
    fSpeed[cursor] = FALL_SPEEDS[layer] * (0.8 + rand() * 0.42);
    fPhase[cursor] = rand() * Math.PI * 2;
    fSpin[cursor] = (rand() > 0.5 ? 1 : -1) * (0.45 + rand() * 0.9) * SPIN_SPEED;
    fAlpha[cursor] = minA + rand() * (maxA - minA);
    cursor++;
  }
}

// Starfield points for the clear winter zenith.
const STAR_COUNT = 75;
const starX = new Float32Array(STAR_COUNT);
const starY = new Float32Array(STAR_COUNT);
const starR = new Float32Array(STAR_COUNT);
const starP = new Float32Array(STAR_COUNT);
for (let i = 0; i < STAR_COUNT; i++) {
  starX[i] = rand();
  starY[i] = rand() * 0.62;
  starR[i] = 0.6 + rand() * 1.4;
  starP[i] = rand() * Math.PI * 2;
}

let width = 1;
let height = 1;
let skyGrad = null;
let moonGlow = null;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0, '#050a15');
  skyGrad.addColorStop(0.55, '#0c1b32');
  skyGrad.addColorStop(1, '#193152');

  const mx = width * 0.78;
  const my = height * 0.22;
  moonGlow = ctx.createRadialGradient(mx, my, 4, mx, my, Math.max(width, height) * 0.44);
  moonGlow.addColorStop(0, 'rgba(182, 218, 255, 0.24)');
  moonGlow.addColorStop(0.28, 'rgba(118, 168, 224, 0.09)');
  moonGlow.addColorStop(1, 'rgba(12, 27, 50, 0)');
}

function drawRidge(baseY, amp, freq, phase, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, height);
  const steps = 48;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const x = u * width;
    const y =
      baseY -
      Math.sin(u * freq + phase) * amp -
      Math.sin(u * freq * 2.35 + phase * 1.7) * amp * 0.36;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();
}

function render(now) {
  const t = now + 2.4;

  // Instantaneous wind speed for live telemetry and subtle atmospheric ribbons.
  const windNow =
    BASE_WIND +
    GUST_AMP * Math.cos(t * GUST_FREQ) +
    GUST_AMP * 0.42 * Math.cos(t * GUST_FREQ * 1.85 + 0.9);
  const knots = windNow * 0.16;
  gustEl.textContent = `${knots >= 0 ? '+' : ''}${knots.toFixed(1)} kt`;

  // Dark Nordic winter sky + cold moonlit glow.
  ctx.globalAlpha = 1;
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = moonGlow;
  ctx.fillRect(0, 0, width, height);

  // Twinkling high-latitude stars.
  for (let i = 0; i < STAR_COUNT; i++) {
    const a = 0.22 + 0.34 * (0.5 + 0.5 * Math.sin(t * 1.6 + starP[i]));
    ctx.fillStyle = `rgba(218, 236, 255, ${a.toFixed(3)})`;
    ctx.fillRect(starX[i] * width, starY[i] * height, starR[i], starR[i]);
  }

  // Distant winter ridge silhouettes anchor depth perspective.
  drawRidge(height * 0.88, height * 0.065, 5.2, 0.7, '#0c1a2e');
  drawRidge(height * 0.94, height * 0.048, 7.6, 2.4, '#07111f');

  // Subtle translucent wind-gust stream curves in mid sky.
  ctx.save();
  ctx.strokeStyle = 'rgba(186, 220, 255, 0.055)';
  ctx.lineWidth = 1.5;
  for (let r = 0; r < 4; r++) {
    const ry = height * (0.2 + r * 0.19);
    const offset = ((t * (70 + r * 24)) % (width + 380)) - 220;
    ctx.beginPath();
    for (let s = 0; s <= 18; s++) {
      const u = s / 18;
      const sx = offset + u * 260;
      const sy = ry + Math.sin(u * Math.PI * 2 + t * 1.4 + r) * 14;
      if (s === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Closed-form integral of the global sinusoidal wind field for exact wall-clock parallax.
  const windDisp =
    BASE_WIND * t +
    (GUST_AMP / GUST_FREQ) * Math.sin(t * GUST_FREQ) +
    ((GUST_AMP * 0.42) / (GUST_FREQ * 1.85)) * Math.sin(t * GUST_FREQ * 1.85 + 0.9);
  const layerWindScale = [0.45, 1.0, 1.95];

  const pad = 80;
  const spanX = width + pad * 2;
  const spanY = height + pad * 2;

  for (let i = 0; i < totalFlakes; i++) {
    const layer = fLayer[i];
    const sprite = sprites[layer];
    const size = fSize[i];
    const sway = Math.sin(t * (0.9 + layer * 0.35) + fPhase[i]) * (12 + layer * 18);
    const rawX = fX0[i] * spanX + windDisp * layerWindScale[layer] + sway;
    const rawY = fY0[i] * spanY + fSpeed[i] * t;
    const x = (((rawX % spanX) + spanX) % spanX) - pad;
    const y = (((rawY % spanY) + spanY) % spanY) - pad;
    const angle = fPhase[i] + fSpin[i] * t;

    ctx.save();
    ctx.globalAlpha = fAlpha[i];
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.drawImage(sprite, -size * 0.5, -size * 0.5, size, size);
    ctx.restore();
  }
}

new ResizeObserver(() => {
  layout();
  render(performance.now() / 1000);
}).observe(hero);

layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
