/**
 * Spiral galaxy: 4,200 star dots distributed along four logarithmic spiral arms and a central
 * bulge, rotating differentially in 3D and perspective-projected onto a 2D canvas.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STAR_COUNT = 4200; // stars inside the galaxy disk and bulge
const BG_STARS = 220; // distant static background stars
const ARMS = 4; // number of logarithmic spiral arms
const ARM_TWIST = 3.9; // radians the arms wind from core to outer rim
const ARM_SPREAD = 0.42; // angular scatter around each arm ridge
const ROTATION_SPEED = 0.62; // base angular speed in radians per second
const INCLINATION = 0.94; // disk tilt toward the viewer in radians (~54 deg)
const ROLL = -0.22; // roll angle of the major axis in radians
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const phaseEl = document.querySelector('[data-phase]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let unit = 1;
let centerX = 0;
let centerY = 0;
let galaxyR = 320;

// Pre-bake soft radial glow sprites for core and star-forming knots.
function makeGlow(stops, size = 128) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const h = size * 0.5;
  const grad = g.createRadialGradient(h, h, 0, h, h, h);
  for (let i = 0; i < stops.length; i++) grad.addColorStop(stops[i][0], stops[i][1]);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

const coreGlow = makeGlow(
  [
    [0, 'rgba(255, 248, 224, 0.92)'],
    [0.18, 'rgba(255, 210, 138, 0.52)'],
    [0.48, 'rgba(130, 165, 255, 0.16)'],
    [1, 'rgba(15, 22, 48, 0)'],
  ],
  256
);
const blueGlow = makeGlow(
  [
    [0, 'rgba(215, 240, 255, 0.9)'],
    [0.35, 'rgba(105, 180, 255, 0.35)'],
    [1, 'rgba(60, 120, 255, 0)'],
  ],
  64
);
const roseGlow = makeGlow(
  [
    [0, 'rgba(255, 200, 230, 0.85)'],
    [0.4, 'rgba(245, 95, 165, 0.32)'],
    [1, 'rgba(190, 40, 115, 0)'],
  ],
  64
);
const goldGlow = makeGlow(
  [
    [0, 'rgba(255, 244, 210, 0.9)'],
    [0.38, 'rgba(255, 188, 96, 0.34)'],
    [1, 'rgba(220, 120, 40, 0)'],
  ],
  64
);

let seed = 2049;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const gauss = () => (rand() + rand() + rand() - 1.5) * 0.85;

// Flat typed arrays for zero-allocation 3D projection.
const sRad = new Float32Array(STAR_COUNT);
const sAngle = new Float32Array(STAR_COUNT);
const sHeight = new Float32Array(STAR_COUNT);
const sSpeed = new Float32Array(STAR_COUNT);
const sSize = new Float32Array(STAR_COUNT);
const sBright = new Float32Array(STAR_COUNT);
const sKind = new Uint8Array(STAR_COUNT); // 0=gold core, 1=blue arm, 2=white arm, 3=rose nebula
const sGlow = new Uint8Array(STAR_COUNT); // 1 if star draws a halo sprite

const PALETTE = ['#ffd99a', '#8fd0ff', '#eef4ff', '#ff7fb8'];

for (let i = 0; i < STAR_COUNT; i++) {
  const isCore = i < STAR_COUNT * 0.22;
  const r = isCore ? Math.pow(rand(), 1.65) * 0.26 : 0.08 + Math.pow(rand(), 1.12) * 0.92;
  const arm = i % ARMS;
  const armBase = (arm / ARMS) * Math.PI * 2;
  const spread = isCore ? rand() * Math.PI * 2 : gauss() * ARM_SPREAD * (0.45 + r * 0.85);
  const angle = isCore ? spread : armBase + r * ARM_TWIST + spread;

  sRad[i] = r;
  sAngle[i] = angle;
  // Thicker vertical bulge near the center, razor-thin outer disk.
  sHeight[i] = gauss() * (0.09 * Math.exp(-r * 5.2) + 0.018);
  // Differential orbital velocity: inner stars revolve faster than outer rim.
  sSpeed[i] = ROTATION_SPEED * (0.75 + 0.65 / (0.35 + r));
  sSize[i] = 0.9 + Math.pow(rand(), 3.2) * 2.4;
  sBright[i] = 0.35 + rand() * 0.65;

  if (r < 0.22) {
    sKind[i] = 0;
  } else if (rand() < 0.11 && Math.abs(spread) < ARM_SPREAD * 0.45) {
    sKind[i] = 3;
  } else if (rand() < 0.56) {
    sKind[i] = 1;
  } else {
    sKind[i] = 2;
  }
  sGlow[i] = sKind[i] === 3 || (sSize[i] > 2.35 && rand() < 0.45) ? 1 : 0;
}

const bgX = new Float32Array(BG_STARS);
const bgY = new Float32Array(BG_STARS);
const bgA = new Float32Array(BG_STARS);
const bgS = new Float32Array(BG_STARS);
for (let i = 0; i < BG_STARS; i++) {
  bgX[i] = rand();
  bgY[i] = rand();
  bgA[i] = 0.14 + rand() * 0.46;
  bgS[i] = 0.8 + rand() * 1.3;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.65, Math.min(1.25, Math.min(width / 1280, height / 720)));
  centerX = width * 0.61;
  centerY = height * 0.51;
  galaxyR = Math.min(width * 0.42, height * 0.56);
}

const cosTilt = Math.cos(INCLINATION);
const sinTilt = Math.sin(INCLINATION);
const cosRoll = Math.cos(ROLL);
const sinRoll = Math.sin(ROLL);

function render(t) {
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#05060c';
  ctx.fillRect(0, 0, width, height);

  // Subtle deep-field star backdrop.
  ctx.fillStyle = '#cfd9f2';
  for (let i = 0; i < BG_STARS; i++) {
    const twinkle = 0.72 + 0.28 * Math.sin(t * 1.8 + i * 2.1);
    ctx.globalAlpha = bgA[i] * twinkle;
    const s = bgS[i];
    ctx.fillRect(bgX[i] * width, bgY[i] * height, s, s);
  }

  // Luminous galactic bulge halo.
  ctx.globalCompositeOperation = 'lighter';
  const haloW = galaxyR * 1.35;
  const haloH = galaxyR * 0.85;
  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.rotate(ROLL);
  ctx.globalAlpha = 0.78;
  ctx.drawImage(coreGlow, -haloW * 0.5, -haloH * 0.5, haloW, haloH);
  ctx.restore();

  const fov = 2.6;
  const camDist = 2.55;

  for (let i = 0; i < STAR_COUNT; i++) {
    const r = sRad[i];
    const theta = sAngle[i] + t * sSpeed[i];
    const gx = Math.cos(theta) * r;
    const gz = Math.sin(theta) * r;
    const gy = sHeight[i];

    // Tilt disk around X, then roll around Z.
    const y1 = gy * cosTilt - gz * sinTilt;
    const z1 = gy * sinTilt + gz * cosTilt;
    const x2 = gx * cosRoll - y1 * sinRoll;
    const y2 = gx * sinRoll + y1 * cosRoll;

    const depth = camDist + z1;
    if (depth <= 0.3) continue;
    const persp = fov / depth;
    const sx = centerX + x2 * galaxyR * persp;
    const sy = centerY + y2 * galaxyR * persp;

    // Slight depth cue: nearer rim appears crisper and brighter.
    const depthFade = Math.max(0.25, Math.min(1.15, (1.4 - z1 * 0.45)));
    const alpha = Math.min(1, sBright[i] * depthFade);
    const sz = sSize[i] * unit * persp * 0.82;
    const kind = sKind[i];

    if (sGlow[i] === 1) {
      const sprite = kind === 3 ? roseGlow : kind === 0 ? goldGlow : blueGlow;
      const gs = sz * (kind === 3 ? 9.5 : 5.5);
      ctx.globalAlpha = alpha * (kind === 3 ? 0.42 : 0.55);
      ctx.drawImage(sprite, sx - gs * 0.5, sy - gs * 0.5, gs, gs);
    }

    ctx.globalAlpha = alpha;
    ctx.fillStyle = PALETTE[kind];
    ctx.fillRect(sx - sz * 0.5, sy - sz * 0.5, sz, sz);
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  const deg = Math.round(((t * ROTATION_SPEED * 180) / Math.PI) % 360);
  phaseEl.textContent = `${String(deg).padStart(3, '0')}°`;
}

const t0 = performance.now();
function loop(now) {
  render((now - t0) / 1000);
  requestAnimationFrame(loop);
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);
requestAnimationFrame(loop);
