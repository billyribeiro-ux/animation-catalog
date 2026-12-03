/**
 * Spiral galaxy arms formed by differentially rotating nested elliptical orbits.
 *
 * Precessing Keplerian ellipses (density-wave theory) naturally crowd stars along two primary
 * logarithmic spiral arms while inner stars orbit faster than outer stars. Pre-baked glow
 * sprites keep rendering fast under software compositing.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STAR_COUNT = 220; // luminous orbiting galactic stars
const BG_STARS = 110; // distant static starfield specks
const ARM_TWIST = 3.2; // cumulative precession angle from core to rim
const ECCENTRICITY = 0.28; // orbital ellipticity producing spiral density crowding
const BASE_OMEGA = 0.62; // differential angular speed scale (rad/s)
const TILT_Y = 0.64; // foreshortening ratio for disk inclination
const TRAIL_ARC = 0.16; // angular trail length behind each star
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;

let rngState = 48271;
function rand() {
  rngState = (rngState * 16807) % 2147483647;
  return (rngState - 1) / 2147483646;
}

function makeGlowSprite(size, inner, mid, outer) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const gctx = c.getContext('2d');
  const h = size / 2;
  const g = gctx.createRadialGradient(h, h, 0, h, h, h);
  g.addColorStop(0, inner);
  g.addColorStop(0.32, mid);
  g.addColorStop(1, outer);
  gctx.fillStyle = g;
  gctx.fillRect(0, 0, size, size);
  return c;
}

const SPRITES = [
  makeGlowSprite(32, 'rgba(255, 248, 224, 1)', 'rgba(255, 206, 130, 0.55)', 'rgba(255, 160, 80, 0)'),
  makeGlowSprite(32, 'rgba(235, 246, 255, 1)', 'rgba(136, 196, 255, 0.55)', 'rgba(72, 130, 255, 0)'),
  makeGlowSprite(32, 'rgba(246, 232, 255, 1)', 'rgba(176, 130, 255, 0.5)', 'rgba(110, 60, 220, 0)'),
];

const CORE_SPRITE = makeGlowSprite(
  256,
  'rgba(255, 246, 220, 0.95)',
  'rgba(255, 194, 118, 0.34)',
  'rgba(88, 118, 210, 0)'
);

const bgStars = Array.from({ length: BG_STARS }, () => ({
  x: rand(),
  y: rand(),
  r: 0.6 + rand() * 1.1,
  a: 0.16 + rand() * 0.45,
}));

// Build 220 stars distributed radially along spiral arm density bands.
const stars = Array.from({ length: STAR_COUNT }, (_, i) => {
  const u = (i + 0.5) / STAR_COUNT;
  const r = 0.08 + Math.pow(u, 0.88) * 0.88;
  const arm = i % 2;
  const scatter = (rand() - 0.5) * (0.48 + r * 0.35);
  const phase = arm * Math.PI + scatter + rand() * 0.4;
  const omega = BASE_OMEGA / Math.pow(r + 0.12, 0.65);
  const spriteIndex = r < 0.28 ? 0 : rand() < 0.72 ? 1 : 2;
  const size = 4.5 + (1 - r * 0.45) * 8.5 * (0.6 + rand() * 0.8);
  const zOffset = (rand() - 0.5) * 0.05 * (1 - r * 0.5);
  return { r, phase, omega, spriteIndex, size, zOffset };
});

// Precompute faint elliptical density-wave guide rings.
const guideRadii = [0.22, 0.4, 0.58, 0.76, 0.92];

function orbitPoint(r, angle, cx, cy, rxScale, ryScale) {
  const twist = r * ARM_TWIST;
  const a = r;
  const b = r * (1 - ECCENTRICITY);
  const lx = Math.cos(angle) * a;
  const ly = Math.sin(angle) * b;
  const ct = Math.cos(twist);
  const st = Math.sin(twist);
  const wx = lx * ct - ly * st;
  const wy = lx * st + ly * ct;
  // Tilt galactic plane in 2D.
  const tiltRot = -0.26;
  const cr = Math.cos(tiltRot);
  const sr = Math.sin(tiltRot);
  const px = wx * cr - wy * sr;
  const py = (wx * sr + wy * cr) * TILT_Y;
  return [cx + px * rxScale, cy + py * ryScale];
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function render(now) {
  const cx = width * 0.58;
  const cy = height * 0.52;
  const radius = Math.min(width * 0.44, height * 0.56);

  ctx.fillStyle = '#05060c';
  ctx.fillRect(0, 0, width, height);

  // Subtle background starfield.
  ctx.fillStyle = '#d8e4ff';
  for (let i = 0; i < bgStars.length; i++) {
    const b = bgStars[i];
    ctx.globalAlpha = b.a;
    ctx.fillRect(b.x * width, b.y * height, b.r, b.r);
  }
  ctx.globalAlpha = 1;

  // Faint precessing elliptical orbit guides illustrating density wave crowding.
  ctx.strokeStyle = 'rgba(136, 178, 255, 0.08)';
  ctx.lineWidth = 1;
  for (let g = 0; g < guideRadii.length; g++) {
    const gr = guideRadii[g];
    ctx.beginPath();
    const segs = 64;
    for (let s = 0; s <= segs; s++) {
      const ang = (s / segs) * Math.PI * 2;
      const [px, py] = orbitPoint(gr, ang, cx, cy, radius, radius);
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // Luminous galactic core bulge (pre-baked sprite).
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const coreW = radius * 1.15;
  const coreH = coreW * TILT_Y * 1.05;
  ctx.drawImage(CORE_SPRITE, cx - coreW * 0.5, cy - coreH * 0.5, coreW, coreH);

  // Spiral arm trails and luminous orbiting stars.
  for (let i = 0; i < stars.length; i++) {
    const s = stars[i];
    const angle = s.phase + now * s.omega;
    const [x, y] = orbitPoint(s.r, angle, cx, cy, radius, radius);
    const [tx, ty] = orbitPoint(s.r, angle - TRAIL_ARC * (0.6 + 0.5 / (s.r + 0.3)), cx, cy, radius, radius);
    const yOff = s.zOffset * radius;

    ctx.globalAlpha = 0.28;
    ctx.strokeStyle = s.spriteIndex === 0 ? '#ffd89b' : s.spriteIndex === 1 ? '#8cc8ff' : '#b794ff';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(tx, ty + yOff);
    ctx.lineTo(x, y + yOff);
    ctx.stroke();

    ctx.globalAlpha = 0.92;
    const sz = s.size;
    ctx.drawImage(SPRITES[s.spriteIndex], x - sz, y + yOff - sz, sz * 2, sz * 2);
  }
  ctx.restore();
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
