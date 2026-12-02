/**
 * Drifting optical bokeh circles across three depth-of-field parallax planes.
 *
 * Twelve bokeh disc sprites (4 nocturnal palette colors x 3 depth sharpness profiles with
 * realistic spherical-aberration bright rims) are pre-baked once at startup and composited
 * with 'lighter' blending. A slow focus-rack wave pulses scale and glow across planes so
 * frames visibly evolve as circles drift across the boulevard backdrop.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CIRCLE_COUNT = 84; // total bokeh discs distributed across 3 depth layers
const DRIFT_SPEED = 0.055; // base horizontal/vertical parallax drift speed
const FOCUS_BREATH = 0.72; // cycles per second of gentle focus-rack breathing
const RIM_BRIGHTNESS = 0.42; // spherical aberration edge ring intensity on mid-plane discs
const PALETTE = [
  [255, 174, 84], // sodium amber
  [246, 98, 138], // neon rose
  [92, 206, 248], // twilight cyan
  [255, 240, 212], // warm champagne
];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;

// Pre-bake 3 optical bokeh profiles per color:
// 0 = far plane (soft Gaussian glow), 1 = mid plane (crisp bright rim), 2 = near plane (gossamer disc).
function makeBokehSprite([r, g, b], layer) {
  const size = 144;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  const c = size * 0.5;
  const rad = size * 0.46;
  const grad = octx.createRadialGradient(c, c, 0, c, c, rad);

  if (layer === 0) {
    // Far background: soft heavily diffused orb
    grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.42)`);
    grad.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, 0.26)`);
    grad.addColorStop(0.82, `rgba(${r}, ${g}, ${b}, 0.08)`);
    grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  } else if (layer === 1) {
    // Midground: classic optical lens disc with brighter spherical-aberration rim
    grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.24)`);
    grad.addColorStop(0.68, `rgba(${r}, ${g}, ${b}, 0.30)`);
    grad.addColorStop(0.86, `rgba(${r}, ${g}, ${b}, ${0.32 + RIM_BRIGHTNESS})`);
    grad.addColorStop(0.94, `rgba(${r}, ${g}, ${b}, 0.22)`);
    grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  } else {
    // Foreground: oversized translucent gossamer circle with faint outer ring
    grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.14)`);
    grad.addColorStop(0.76, `rgba(${r}, ${g}, ${b}, 0.18)`);
    grad.addColorStop(0.91, `rgba(${r}, ${g}, ${b}, 0.34)`);
    grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  }

  octx.fillStyle = grad;
  octx.beginPath();
  octx.arc(c, c, rad, 0, Math.PI * 2);
  octx.fill();
  return off;
}

const SPRITES = PALETTE.map((rgb) => [
  makeBokehSprite(rgb, 0),
  makeBokehSprite(rgb, 1),
  makeBokehSprite(rgb, 2),
]);

// Deterministic PRNG for balanced bokeh field composition.
let seed = 4219;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}

// Create circles biased slightly toward the right two-thirds for clean editorial balance,
// while still letting delicate orbs float behind the left headline.
const circles = Array.from({ length: CIRCLE_COUNT }, (_, i) => {
  const layer = i < CIRCLE_COUNT * 0.36 ? 0 : i < CIRCLE_COUNT * 0.8 ? 1 : 2;
  const speedMul = layer === 0 ? 0.55 : layer === 1 ? 1.05 : 1.75;
  const baseRadius =
    layer === 0
      ? 54 + rand() * 76
      : layer === 1
        ? 22 + rand() * 52
        : 84 + rand() * 88;
  const colorIndex = rand() < 0.36 ? 0 : rand() < 0.64 ? 1 : rand() < 0.86 ? 2 : 3;
  // Bias x subtly toward right side so headline has breathing room
  const xBias = rand() < 0.72 ? 0.25 + rand() * 0.85 : rand() * 0.45;
  return {
    layer,
    colorIndex,
    x0: xBias,
    y0: rand(),
    vx: (0.45 + rand() * 0.75) * DRIFT_SPEED * speedMul * (rand() < 0.18 ? -0.6 : 1),
    vy: -(0.35 + rand() * 0.65) * DRIFT_SPEED * speedMul,
    swayAmp: (0.015 + rand() * 0.025) * speedMul,
    swayFreq: 0.7 + rand() * 1.1,
    phase: rand() * Math.PI * 2,
    radius: baseRadius,
    alpha: layer === 0 ? 0.55 + rand() * 0.35 : layer === 1 ? 0.62 + rand() * 0.36 : 0.38 + rand() * 0.32,
  };
});

function render(t) {
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, width, height);

  ctx.globalCompositeOperation = 'lighter';

  const pad = 0.16;
  const span = 1 + pad * 2;
  const focusWave = Math.sin(t * FOCUS_BREATH * Math.PI * 2);

  for (let i = 0; i < circles.length; i++) {
    const c = circles[i];
    const nx = (((c.x0 + t * c.vx + pad) % span) + span) % span - pad;
    const ny =
      ((((c.y0 + t * c.vy + Math.sin(t * c.swayFreq + c.phase) * c.swayAmp + pad) % span) +
        span) %
        span) -
      pad;

    const px = nx * width;
    const py = ny * height;

    // Gentle optical focus breathing: near and far planes swell inversely
    const planeSign = c.layer === 0 ? -1 : c.layer === 2 ? 1 : 0.35;
    const scale = 1 + focusWave * 0.14 * planeSign + Math.sin(t * 1.3 + c.phase) * 0.08;
    const shimmer = 0.72 + 0.28 * Math.sin(t * 1.7 + c.phase);
    const diameter = c.radius * 2 * scale;

    // Subtle cat's-eye elliptical squash near outer frame corners (real fast-lens vignetting)
    const dx = (px - width * 0.5) / (width * 0.5);
    const dy = (py - height * 0.5) / (height * 0.5);
    const edgeDist = Math.min(1, Math.hypot(dx, dy));
    const squash = 1 - edgeDist * edgeDist * 0.18;

    ctx.save();
    ctx.translate(px, py);
    if (edgeDist > 0.25) {
      ctx.rotate(Math.atan2(dy, dx));
      ctx.scale(squash, 1);
    }
    ctx.globalAlpha = c.alpha * shimmer;
    ctx.drawImage(SPRITES[c.colorIndex][c.layer], -diameter * 0.5, -diameter * 0.5, diameter, diameter);
    ctx.restore();
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

layout();
render(0);

new ResizeObserver(() => {
  layout();
  render(performance.now() / 1000);
}).observe(hero);

const start = performance.now();
function frame(now) {
  render((now - start) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
