/**
 * Torch flame flickering under gusting crosswind and shedding embers on 2D canvas.
 *
 * A time-varying gust envelope bends both a sculpted layered flame core and buoyant
 * volumetric fire puffs while peeling turbulent embers away along the leeward airstream.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GUST_PERIOD = 3.2; // seconds per primary wind-gust oscillation
const BASE_WIND = 110; // baseline rightward breeze in px/s
const GUST_PEAK = 360; // extra wind velocity during sharp crosswind gusts
const FLAME_PUFFS = 78; // pooled volumetric fire sprites
const EMBER_COUNT = 110; // pooled rising & wind-blown embers
const FLAME_HEIGHT = 195; // nominal upright flame tongue height in px at 1280x720
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const gustOut = document.querySelector('[data-gust]');
const tiltOut = document.querySelector('[data-tilt]');

function makeSprite(stops) {
  const s = document.createElement('canvas');
  s.width = 96;
  s.height = 96;
  const gctx = s.getContext('2d');
  const grad = gctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  for (const [offset, col] of stops) grad.addColorStop(offset, col);
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, 96, 96);
  return s;
}

const hotSprite = makeSprite([
  [0, 'rgba(255, 252, 224, 0.95)'],
  [0.25, 'rgba(255, 212, 92, 0.72)'],
  [0.62, 'rgba(255, 110, 26, 0.24)'],
  [1, 'rgba(180, 30, 6, 0)'],
]);
const redSprite = makeSprite([
  [0, 'rgba(255, 134, 38, 0.78)'],
  [0.4, 'rgba(218, 48, 12, 0.34)'],
  [1, 'rgba(120, 14, 4, 0)'],
]);
const ambientGlow = makeSprite([
  [0, 'rgba(255, 146, 52, 0.38)'],
  [0.42, 'rgba(220, 74, 18, 0.14)'],
  [1, 'rgba(8, 9, 13, 0)'],
]);
const smokeSprite = makeSprite([
  [0, 'rgba(58, 52, 56, 0.28)'],
  [0.5, 'rgba(36, 34, 40, 0.12)'],
  [1, 'rgba(14, 15, 20, 0)'],
]);

let width = 1280;
let height = 720;
let scale = 1;
let simTime = 0;

let seed = 61243;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};

function currentWind(t) {
  // Asymmetric gust wave: calm moments alternating with strong rightward surges.
  const wave = 0.5 + 0.5 * Math.sin((t / GUST_PERIOD) * Math.PI * 2 - 0.8);
  const gust = Math.pow(wave, 1.8) * GUST_PEAK + Math.sin(t * 5.3) * 42;
  return BASE_WIND + gust;
}

function torchTop() {
  return { x: width * 0.62, y: height * 0.62 };
}

const puffs = Array.from({ length: FLAME_PUFFS }, () => ({
  active: false,
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  r: 24,
  age: 0,
  life: 0.55,
  isSmoke: false,
}));

const embers = Array.from({ length: EMBER_COUNT }, () => ({
  active: false,
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  age: 0,
  life: 1.4,
  size: 2,
  phase: 0,
}));

let puffCursor = 0;
let emberCursor = 0;
let puffCarry = 0;
let emberCarry = 0;

function step(dt) {
  simTime += dt;
  const { x: tx, y: ty } = torchTop();
  const wind = currentWind(simTime);

  puffCarry += 125 * dt;
  const nPuffs = Math.min(18, Math.floor(puffCarry));
  puffCarry -= nPuffs;
  for (let i = 0; i < nPuffs; i++) {
    const p = puffs[puffCursor];
    puffCursor = (puffCursor + 1) % FLAME_PUFFS;
    const isSmoke = rand() < 0.22;
    p.active = true;
    p.isSmoke = isSmoke;
    p.x = tx + (rand() - 0.5) * 26 * scale;
    p.y = ty - (isSmoke ? 45 + rand() * 35 : rand() * 14) * scale;
    p.vx = ((rand() - 0.5) * 45 + wind * (isSmoke ? 0.45 : 0.14)) * scale;
    p.vy = -(isSmoke ? 130 + rand() * 70 : 195 + rand() * 125) * scale;
    p.r = (isSmoke ? 24 + rand() * 20 : 22 + rand() * 22) * scale;
    p.age = 0;
    p.life = isSmoke ? 0.9 + rand() * 0.6 : 0.36 + rand() * 0.32;
  }

  emberCarry += 68 * dt * (0.65 + wind / 350);
  const nEmbers = Math.min(14, Math.floor(emberCarry));
  emberCarry -= nEmbers;
  for (let i = 0; i < nEmbers; i++) {
    const e = embers[emberCursor];
    emberCursor = (emberCursor + 1) % EMBER_COUNT;
    e.active = true;
    e.x = tx + (rand() - 0.35) * 38 * scale;
    e.y = ty - (24 + rand() * 75) * scale;
    e.vx = (wind * (0.55 + rand() * 0.65) + (rand() - 0.5) * 80) * scale;
    e.vy = -(130 + rand() * 185) * scale;
    e.age = 0;
    e.life = 0.85 + rand() * 1.45;
    e.size = (1.3 + rand() * 2.1) * scale;
    e.phase = rand() * Math.PI * 2;
  }

  for (let i = 0; i < FLAME_PUFFS; i++) {
    const p = puffs[i];
    if (!p.active) continue;
    p.age += dt;
    if (p.age >= p.life) {
      p.active = false;
      continue;
    }
    const frac = p.age / p.life;
    // Higher flame tongues catch more crosswind shear.
    p.vx += (wind * (0.9 + frac * 1.5) - p.vx) * 3.2 * dt;
    p.vy -= 110 * dt * scale;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }

  for (let i = 0; i < EMBER_COUNT; i++) {
    const e = embers[i];
    if (!e.active) continue;
    e.age += dt;
    if (e.age >= e.life || e.x > width + 40 || e.y < -40) {
      e.active = false;
      continue;
    }
    // Gusting aerodynamic drag plus buoyant eddy curl.
    const curl = Math.sin(simTime * 7.5 + e.phase + e.age * 5) * 145 * scale;
    e.vx += (wind * 1.05 * scale - e.vx) * 2.2 * dt;
    e.vy += (-58 * scale + curl - e.vy * 0.8) * dt;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
  }
}

function drawTorchHardware(tx, ty, flicker) {
  // Subtle distant masonry/night gradient already on background; draw forged iron bracket & handle.
  ctx.save();
  ctx.translate(tx, ty);

  // Wooden pine shaft tapering downward.
  const shaftGrad = ctx.createLinearGradient(-16 * scale, 0, 16 * scale, 0);
  shaftGrad.addColorStop(0, '#17110d');
  shaftGrad.addColorStop(0.42, '#4a3122');
  shaftGrad.addColorStop(0.75, '#2b1b13');
  shaftGrad.addColorStop(1, '#110c09');
  ctx.fillStyle = shaftGrad;
  ctx.beginPath();
  ctx.moveTo(-17 * scale, 10 * scale);
  ctx.lineTo(17 * scale, 10 * scale);
  ctx.lineTo(10 * scale, height - ty + 20);
  ctx.lineTo(-10 * scale, height - ty + 20);
  ctx.closePath();
  ctx.fill();

  // Iron fire-basket collar cradling the burning pitch head.
  const iron = ctx.createLinearGradient(-28 * scale, 0, 28 * scale, 0);
  iron.addColorStop(0, '#141315');
  iron.addColorStop(0.35, '#4b403a');
  iron.addColorStop(0.65, '#2c2522');
  iron.addColorStop(1, '#100f11');
  ctx.fillStyle = iron;
  ctx.beginPath();
  ctx.moveTo(-27 * scale, -6 * scale);
  ctx.lineTo(27 * scale, -6 * scale);
  ctx.lineTo(20 * scale, 22 * scale);
  ctx.lineTo(-20 * scale, 22 * scale);
  ctx.closePath();
  ctx.fill();

  // Glowing charred pitch crown heated by the flickering flame.
  ctx.fillStyle = `rgba(255, ${108 + Math.round(flicker * 40)}, 28, 0.85)`;
  ctx.beginPath();
  ctx.ellipse(0, -5 * scale, 21 * scale, 7.5 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Riveted iron rings around the handle.
  ctx.fillStyle = '#302926';
  ctx.fillRect(-19 * scale, 22 * scale, 38 * scale, 8 * scale);
  ctx.fillRect(-16 * scale, 56 * scale, 32 * scale, 7 * scale);
  ctx.strokeStyle = `rgba(255, 178, 92, ${0.22 + flicker * 0.16})`;
  ctx.lineWidth = 1.4 * scale;
  ctx.beginPath();
  ctx.moveTo(-26 * scale, -5 * scale);
  ctx.lineTo(26 * scale, -5 * scale);
  ctx.stroke();

  ctx.restore();
}

function drawFlameTongue(tx, ty, wind, flicker) {
  const lean = (wind / 460) * 145 * scale;
  const h = (FLAME_HEIGHT + flicker * 26) * scale;
  const w = (32 + flicker * 6) * scale;
  const sway = Math.sin(simTime * 15.5) * 14 * scale + Math.cos(simTime * 23) * 7 * scale;

  // Outer crimson-orange flame envelope.
  const drawLayer = (hMul, wMul, leanMul, color) => {
    const tipX = tx + lean * leanMul + sway * leanMul;
    const tipY = ty - h * hMul;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(tx - w * wMul, ty - 2 * scale);
    ctx.bezierCurveTo(
      tx - w * wMul * 1.15 + lean * 0.25 * leanMul,
      ty - h * hMul * 0.36,
      tipX - w * wMul * 0.55,
      ty - h * hMul * 0.74,
      tipX,
      tipY
    );
    ctx.bezierCurveTo(
      tipX + w * wMul * 0.35,
      ty - h * hMul * 0.65,
      tx + w * wMul * 1.15 + lean * 0.38 * leanMul,
      ty - h * hMul * 0.32,
      tx + w * wMul,
      ty - 2 * scale
    );
    ctx.closePath();
    ctx.fill();
  };

  drawLayer(1.04, 1.05, 1.05, 'rgba(235, 62, 12, 0.62)');
  drawLayer(0.84, 0.78, 0.85, 'rgba(255, 152, 34, 0.78)');
  drawLayer(0.58, 0.5, 0.62, 'rgba(255, 242, 178, 0.92)');
}

function render() {
  const { x: tx, y: ty } = torchTop();
  const wind = currentWind(simTime);
  const flicker = 0.5 + 0.3 * Math.sin(simTime * 19.3) + 0.2 * Math.sin(simTime * 31.7);

  ctx.fillStyle = '#08090d';
  ctx.fillRect(0, 0, width, height);

  // Subtle ambient warm glow cast by the torchlight across the dark stone backdrop.
  const haloR = (380 + flicker * 42) * scale;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(ambientGlow, tx + wind * 0.14 * scale - haloR, ty - 80 * scale - haloR, haloR * 2, haloR * 2);
  ctx.restore();

  // Faint wind-stream streaks across the night air during strong gusts.
  const gustStrength = Math.max(0, (wind - BASE_WIND) / GUST_PEAK);
  if (gustStrength > 0.08) {
    ctx.strokeStyle = `rgba(170, 194, 224, ${gustStrength * 0.11})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 14; i++) {
      const sy = (0.14 + (i * 0.056)) * height;
      const sx = ((simTime * (280 + (i % 4) * 90) + i * 197) % (width + 240)) - 120;
      const len = (60 + gustStrength * 110) * scale;
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + len, sy - 6 * scale);
    }
    ctx.stroke();
  }

  // Dark smoke wisps drifting above the leeward flame tip.
  for (let i = 0; i < FLAME_PUFFS; i++) {
    const p = puffs[i];
    if (!p.active || !p.isSmoke) continue;
    const frac = p.age / p.life;
    const rad = p.r * (0.9 + frac * 1.8);
    ctx.globalAlpha = (1 - frac) * 0.65;
    ctx.drawImage(smokeSprite, p.x - rad, p.y - rad, rad * 2, rad * 2);
  }
  ctx.globalAlpha = 1;

  drawTorchHardware(tx, ty, flicker);

  // Additive luminous fire volume + sculpted leaning flame core + embers.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (let i = 0; i < FLAME_PUFFS; i++) {
    const p = puffs[i];
    if (!p.active || p.isSmoke) continue;
    const frac = p.age / p.life;
    const rad = p.r * (1.15 - frac * 0.45);
    ctx.globalAlpha = (1 - frac) * 0.68;
    ctx.drawImage(frac < 0.48 ? hotSprite : redSprite, p.x - rad, p.y - rad, rad * 2, rad * 2);
  }

  ctx.globalAlpha = 1;
  drawFlameTongue(tx, ty, wind, flicker);

  // Shedding glowing embers swept downwind.
  ctx.lineCap = 'round';
  for (let i = 0; i < EMBER_COUNT; i++) {
    const e = embers[i];
    if (!e.active) continue;
    const frac = e.age / e.life;
    const alpha = Math.pow(1 - frac, 1.15) * (0.65 + 0.35 * Math.sin(simTime * 26 + e.phase));
    const tail = 0.032;
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = frac < 0.3 ? '#fff3c4' : frac < 0.65 ? '#ff9d3b' : '#c93812';
    ctx.lineWidth = e.size * (1 - frac * 0.4);
    ctx.beginPath();
    ctx.moveTo(e.x - e.vx * tail, e.y - e.vy * tail);
    ctx.lineTo(e.x, e.y);
    ctx.stroke();
  }
  ctx.restore();

  const knots = (wind * 0.058).toFixed(1);
  const tiltDeg = Math.round(Math.atan2(wind * 0.85, 380) * (180 / Math.PI));
  gustOut.textContent = `${knots} KT →`;
  tiltOut.textContent = `+${tiltDeg}°`;
}

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.min(width / 1280, height / 720);
}

new ResizeObserver(resize).observe(hero);
resize();

// Warm-start with active flame puffs and wind-swept embers already streaming leeward.
for (let i = 0; i < 48; i++) step(0.025);
render();

let lastMs = performance.now();
function frame(nowMs) {
  const wallDt = Math.min(0.45, Math.max(0.001, (nowMs - lastMs) / 1000));
  lastMs = nowMs;

  const subSteps = Math.max(1, Math.min(10, Math.ceil(wallDt / 0.025)));
  const subDt = wallDt / subSteps;
  for (let s = 0; s < subSteps; s++) step(subDt);

  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
