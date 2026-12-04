/**
 * Layered 2D aurora curtains. Three bands are drawn as rows of vertical gradient strips —
 * one pre-rendered green sprite and one violet sprite per column, blitted with additive
 * compositing — whose heights and alphas follow slow folding waves and a faster ray
 * shimmer. Stars twinkle above a pre-rendered ridge of pine silhouettes.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STAR_COUNT = 130;
const COL_STEP = 14;      // px between curtain rays
const SHIMMER = 1.2;      // rad/s of the ray shimmer
const WAVE_SPEED = 0.5;   // rad/s of the curtain's slow fold
const BANDS = [
  { base: 0.64, amp: 0.3, green: 1, violet: 0.5, phase: 0 },
  { base: 0.56, amp: 0.35, green: 0.72, violet: 0.75, phase: 2.1 },
  { base: 0.48, amp: 0.4, green: 0.45, violet: 1, phase: 4.2 },
];
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;

function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const windEl = document.querySelector('[data-wind]');
const kpEl = document.querySelector('[data-kp]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let unit = 1;
let bg = null;
let stripG = null;
let stripV = null;
const stars = { x: new Float32Array(STAR_COUNT), y: new Float32Array(STAR_COUNT), sp: new Float32Array(STAR_COUNT), ph: new Float32Array(STAR_COUNT), s: new Float32Array(STAR_COUNT) };

function makeStrip(stops) {
  const c = document.createElement('canvas');
  c.width = 8;
  c.height = 256;
  const q = c.getContext('2d');
  const grad = q.createLinearGradient(0, 0, 0, 256);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  q.fillStyle = grad;
  q.fillRect(0, 0, 8, 256);
  return c;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.7, Math.min(1.3, Math.min(width / 1280, height / 720)));

  stripG = makeStrip([
    [0, 'rgba(96, 255, 178, 0)'],
    [0.45, 'rgba(96, 255, 178, 0.22)'],
    [1, 'rgba(140, 255, 200, 0.8)'],
  ]);
  stripV = makeStrip([
    [0, 'rgba(190, 130, 255, 0)'],
    [0.45, 'rgba(190, 130, 255, 0.2)'],
    [1, 'rgba(210, 150, 255, 0.62)'],
  ]);

  bg = document.createElement('canvas');
  bg.width = canvas.width;
  bg.height = canvas.height;
  const g = bg.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const sky = g.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#020610');
  sky.addColorStop(0.6, '#071626');
  sky.addColorStop(1, '#0d2338');
  g.fillStyle = sky;
  g.fillRect(0, 0, width, height);

  const pineRow = (baseY, hMin, hMax, step, color, salt) => {
    const rand = mulberry(salt);
    g.fillStyle = color;
    for (let x = -step; x < width + step; x += step * (0.55 + rand() * 0.9)) {
      const h = hMin + rand() * (hMax - hMin);
      const y = baseY + rand() * 10;
      const w = h * 0.46;
      for (let k = 0; k < 3; k++) {
        const yk = y - h * 0.22 * k;
        const hk = h * (0.52 - k * 0.09);
        const wk = w * (1 - k * 0.24);
        g.beginPath();
        g.moveTo(x - wk / 2, yk);
        g.lineTo(x, yk - hk);
        g.lineTo(x + wk / 2, yk);
        g.closePath();
        g.fill();
      }
    }
  };
  g.fillStyle = '#0a1a2c';
  g.fillRect(0, height * 0.9, width, height * 0.1);
  pineRow(height * 0.9, 28 * unit, 58 * unit, 42 * unit, '#08131f', 41);
  pineRow(height * 0.97, 44 * unit, 92 * unit, 58 * unit, '#030b13', 87);
  g.fillStyle = '#030b13';
  g.fillRect(0, height * 0.97, width, height * 0.03);

  const rand = mulberry(55);
  for (let i = 0; i < STAR_COUNT; i++) {
    stars.x[i] = rand() * width;
    stars.y[i] = rand() * height * 0.72;
    stars.sp[i] = 0.4 + rand() * 1.6;
    stars.ph[i] = rand() * TAU;
    stars.s[i] = rand() < 0.25 ? 2 : 1.2;
  }
}

let last = 0;
let uiClock = 1;

function render(now) {
  const t = now / 1000;
  const dt = Math.min(0.2, Math.max(0, t - last));
  last = t;

  ctx.drawImage(bg, 0, 0, width, height);

  // Twinkling stars, bucketed by brightness into three batched fills.
  const alphaOf = [0.32, 0.58, 0.95];
  for (let b = 0; b < 3; b++) {
    ctx.beginPath();
    for (let i = 0; i < STAR_COUNT; i++) {
      const a = 0.5 + 0.5 * Math.sin(t * stars.sp[i] + stars.ph[i]);
      if ((a > 0.66 ? 2 : a > 0.4 ? 1 : 0) !== b) continue;
      ctx.rect(stars.x[i], stars.y[i], stars.s[i], stars.s[i]);
    }
    ctx.fillStyle = 'rgba(226, 238, 252, ' + alphaOf[b] + ')';
    ctx.fill();
  }

  // Aurora curtains: additive columns of the two pre-rendered gradient strips.
  ctx.globalCompositeOperation = 'lighter';
  for (const band of BANDS) {
    for (let x = -COL_STEP; x < width + COL_STEP; x += COL_STEP) {
      const wave = Math.sin(x * 0.004 + t * WAVE_SPEED + band.phase) * 0.032 + Math.sin(x * 0.011 - t * WAVE_SPEED * 1.6 + band.phase * 2) * 0.018;
      const baseY = height * (band.base + wave);
      const ray = 0.5 + 0.5 * Math.sin(x * 0.026 + t * SHIMMER + Math.sin(x * 0.006 - t * 0.4) * 1.8 + band.phase);
      const hgt = height * band.amp * (0.5 + 0.62 * ray);
      ctx.globalAlpha = Math.min(1, ray * band.violet + 0.05);
      ctx.drawImage(stripV, x, baseY - hgt, COL_STEP + 1, hgt * 0.6);
      ctx.globalAlpha = Math.min(1, (0.3 + ray * 0.7) * band.green);
      ctx.drawImage(stripG, x, baseY - hgt * 0.58, COL_STEP + 1, hgt * 0.58);
    }
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';

  uiClock += dt;
  if (uiClock > 0.15) {
    uiClock = 0;
    const solar = 470 + 85 * Math.sin(t * 0.11 + 1) + 35 * Math.sin(t * 0.043);
    const kp = 3.6 + 1.2 * Math.sin(t * 0.07);
    windEl.textContent = Math.round(solar) + ' km/s';
    kpEl.textContent = kp.toFixed(1);
  }
}

layout();
new ResizeObserver(layout).observe(hero);

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
