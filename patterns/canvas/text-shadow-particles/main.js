/**
 * Text shadow particles: samples a monumental display headline into anchor points and projects
 * thousands of drifting shadow grains away from a smoothly orbiting overhead light source.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'SOLSTICE'; // headline casting the particle shadow
const PARTICLE_COUNT = 4600; // number of shadow stipple particles
const ORBIT_PERIOD = 5.6; // seconds for the light to sweep left-to-right-to-left
const SHADOW_LENGTH = 0.68; // projection multiplier away from the light source
const SCATTER = 38; // maximum lateral dispersion at the shadow tail in px
const DRIFT_SPEED = 1.6; // gentle breeze velocity inside the umbra
const DISPLAY_FONT = "'Mona Sans Var', 'Inter Var', system-ui, sans-serif";
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const angleReadout = document.querySelector('[data-angle]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let unit = 1;
let fontSize = 150;
let textY = 0;

// Pre-bake a warm sunlit orb halo once at init.
function makeSunSprite(size = 160) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const gctx = c.getContext('2d');
  const h = size * 0.5;
  const g = gctx.createRadialGradient(h, h, 0, h, h, h);
  g.addColorStop(0, 'rgba(226, 94, 42, 0.58)');
  g.addColorStop(0.28, 'rgba(226, 118, 56, 0.22)');
  g.addColorStop(1, 'rgba(226, 118, 56, 0)');
  gctx.fillStyle = g;
  gctx.fillRect(0, 0, size, size);
  return c;
}
const sunHalo = makeSunSprite(180);

// Flat typed arrays for zero-allocation shadow projection.
const pX = new Float32Array(PARTICLE_COUNT);
const pY = new Float32Array(PARTICLE_COUNT);
const pDepth = new Float32Array(PARTICLE_COUNT);
const pSeed = new Float32Array(PARTICLE_COUNT);
const pSpread = new Float32Array(PARTICLE_COUNT);
const pSize = new Float32Array(PARTICLE_COUNT);
let ready = false;

let seed = 8821;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function buildShadowSamples() {
  const offW = 820;
  const offH = 180;
  const off = document.createElement('canvas');
  off.width = offW;
  off.height = offH;
  const octx = off.getContext('2d');
  octx.clearRect(0, 0, offW, offH);
  octx.fillStyle = '#000000';
  octx.textAlign = 'center';
  octx.textBaseline = 'middle';
  octx.font = `800 108px ${DISPLAY_FONT}`;
  octx.fillText(WORD, offW * 0.5, offH * 0.52);

  const data = octx.getImageData(0, 0, offW, offH).data;
  const pts = [];
  for (let y = 0; y < offH; y += 2) {
    for (let x = 0; x < offW; x += 2) {
      if (data[(y * offW + x) * 4 + 3] > 120) {
        pts.push((x - offW * 0.5) / 108, (y - offH * 0.52) / 108);
      }
    }
  }
  const n = pts.length / 2;
  if (n === 0) return;

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const pick = Math.floor(rand() * n) * 2;
    pX[i] = pts[pick];
    pY[i] = pts[pick + 1];
    // Concentrate slightly more grains near the base of the cast shadow for a natural penumbra.
    const u = rand();
    pDepth[i] = 0.04 + Math.pow(u, 1.32) * 0.96;
    pSeed[i] = rand() * Math.PI * 2;
    pSpread[i] = (rand() - 0.5) * 2;
    pSize[i] = 1.65 + (1 - pDepth[i]) * 2.25 + rand() * 0.8;
  }
  ready = true;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.65, Math.min(1.25, Math.min(width / 1280, height / 720)));
  fontSize = Math.round(Math.min(width * 0.128, 154 * unit));
  textY = height * 0.45;
}

function render(t) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#eee9df';
  ctx.fillRect(0, 0, width, height);

  const cx = width * 0.5;

  // Sweep the light smoothly across an elevated arc from upper-left to upper-right.
  const sweep = Math.cos((t / ORBIT_PERIOD) * Math.PI * 2 + 0.35);
  const lx = cx - sweep * width * 0.34;
  const ly = height * 0.17 + Math.abs(sweep) * height * 0.045;

  // Subtle architectural light-track arc showing the lamp trajectory.
  ctx.save();
  ctx.strokeStyle = 'rgba(21, 20, 18, 0.1)';
  ctx.setLineDash([4, 6]);
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= 32; i++) {
    const f = -1 + (i / 32) * 2;
    const ax = cx - f * width * 0.34;
    const ay = height * 0.17 + Math.abs(f) * height * 0.045;
    if (i === 0) ctx.moveTo(ax, ay);
    else ctx.lineTo(ax, ay);
  }
  ctx.stroke();
  ctx.restore();

  // Subtle directional rays from the moving light orb toward the typography.
  ctx.save();
  ctx.strokeStyle = 'rgba(217, 78, 40, 0.09)';
  ctx.lineWidth = 1;
  for (let r = -2; r <= 2; r++) {
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(cx + r * fontSize * 1.15, textY);
    ctx.stroke();
  }
  ctx.restore();

  // Warm overhead sun/lamp indicator.
  const haloSize = 150 * unit;
  ctx.drawImage(sunHalo, lx - haloSize * 0.5, ly - haloSize * 0.5, haloSize, haloSize);
  ctx.fillStyle = '#d94e28';
  ctx.beginPath();
  ctx.arc(lx, ly, 7.5 * unit, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(217, 78, 40, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(lx, ly, 15 * unit, 0, Math.PI * 2);
  ctx.stroke();

  // Project shadow particles away from (lx, ly) through each sampled letter point.
  if (ready) {
    const scatterPx = SCATTER * unit;
    ctx.fillStyle = '#1d1b18';

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const ax = cx + pX[i] * fontSize;
      const ay = textY + pY[i] * fontSize;
      const dx = ax - lx;
      const dy = ay - ly;
      const d = pDepth[i];

      // Penumbra widens and drifts gently with curl noise as depth increases.
      const breezeX = Math.sin(t * DRIFT_SPEED + pSeed[i] + d * 4.2) * scatterPx * 0.55 * d;
      const breezeY = Math.cos(t * DRIFT_SPEED * 0.8 + pSeed[i] * 1.3) * scatterPx * 0.35 * d;
      const spreadX = pSpread[i] * scatterPx * d * d;

      const sx = ax + dx * SHADOW_LENGTH * d + breezeX + spreadX;
      const sy = ay + dy * SHADOW_LENGTH * d + breezeY + d * d * 24 * unit;

      const alpha = (1 - d * 0.82) * 0.72;
      if (alpha <= 0.03) continue;
      const sz = pSize[i] * unit;

      ctx.globalAlpha = alpha;
      ctx.fillRect(sx - sz * 0.5, sy - sz * 0.5, sz, sz);
    }
  }

  // Crisp monumental foreground text resting cleanly over its particle shadow.
  ctx.globalAlpha = 1;
  ctx.font = `800 ${fontSize}px ${DISPLAY_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#151412';
  ctx.fillText(WORD, cx, textY);

  // Thin warm specular highlight along the top edge facing the lamp.
  ctx.lineWidth = Math.max(1, 1.4 * unit);
  ctx.strokeStyle = 'rgba(217, 78, 40, 0.25)';
  ctx.strokeText(WORD, cx, textY);

  const deg = Math.round(90 - sweep * 48);
  angleReadout.textContent = `AZ ${String(deg).padStart(3, '0')}° · EL 42°`;
}

const t0 = performance.now();
function loop(now) {
  render((now - t0) / 1000);
  requestAnimationFrame(loop);
}

new ResizeObserver(layout).observe(hero);
layout();
document.fonts.ready.then(() => {
  buildShadowSamples();
  render((performance.now() - t0) / 1000);
});
buildShadowSamples();
render(0);
requestAnimationFrame(loop);
