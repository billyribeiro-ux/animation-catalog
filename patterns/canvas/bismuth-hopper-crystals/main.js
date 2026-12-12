/**
 * Bismuth hopper crystals. A silver melt cools in a steel pan and sprouts staircase
 * terraces; every terrace carries a thin-film hue keyed to its angle, so the cluster
 * bands through the peacock spectrum as it climbs. The whole run is a pure function of
 * a loop clock, so it warms up, holds its cluster and quenches without keeping state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SEED = 9;
const NUCLEATE = 0.4; // seconds before the first tip pierces the melt
const GROW = 4.4; // seconds of active terrace growth
const HOLD = 3.4; // seconds the finished cluster holds before the quench
const FADE = 0.8; // seconds of the quench fade before the melt refills
const POOL_FRAC = 0.3; // melt depth as a fraction of the stage height
const STEPS = 9; // terraces per crystal
const HUE_BASE = 168; // thin-film hue of a level terrace, degrees
const HUE_SPAN = 150; // hue spread from the lowest to the top terrace
const CRYSTALS = [
  // u: across the width · s: height as a fraction of the stage · d: delay after nucleation
  // lean: sideways drift per pixel of height · hue: extra film offset in degrees
  { u: 0.645, s: 0.44, d: 0.0, lean: -0.06, hue: 0 },
  { u: 0.515, s: 0.317, d: 0.3, lean: 0.08, hue: 46 },
  { u: 0.765, s: 0.29, d: 0.55, lean: 0.05, hue: -38 },
  { u: 0.405, s: 0.238, d: 0.8, lean: -0.1, hue: 84 },
  { u: 0.875, s: 0.211, d: 1.05, lean: -0.04, hue: -84 },
  { u: 0.36, s: 0.155, d: 1.3, lean: 0.1, hue: 22 },
  { u: 0.595, s: 0.123, d: 1.55, lean: -0.12, hue: -12 },
];
// ---------------------------------------------------------------------------------------------

const LOOP = NUCLEATE + GROW + HOLD + FADE;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const readout = document.querySelector('[data-readout]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let poolY = 1;
let vignette = null;
let whiteGlint = null;
let tealGlow = null;
let warmGlint = null;
let fadeA = 1;

let seed = SEED;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const flecks = [];
for (let i = 0; i < 80; i++) flecks.push([rnd(), rnd() * (1 - POOL_FRAC), 0.5 + rnd() * 1.4, 0.04 + rnd() * 0.16]);

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeOut = (v) => 1 - (1 - v) * (1 - v);

function makeSprite(size, stops) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, col] of stops) grad.addColorStop(at, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  poolY = H * (1 - POOL_FRAC);
  vignette = ctx.createRadialGradient(W * 0.55, H * 0.42, H * 0.22, W * 0.52, H * 0.45, Math.max(W, H) * 0.78);
  vignette.addColorStop(0, 'rgba(13,16,22,0)');
  vignette.addColorStop(1, 'rgba(5,7,10,0.88)');
}

function blit(sprite, x, y, r, alpha) {
  ctx.globalAlpha = fadeA * alpha;
  ctx.drawImage(sprite, x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = fadeA;
}

function crystalHue(k, t, off) {
  const drift = 14 * Math.sin(t * 0.7 + k * 1.7);
  return (((HUE_BASE + (HUE_SPAN * k) / STEPS + off + drift) % 360) + 360) % 360;
}

function drawCrystal(c, g, t) {
  const hFull = H * c.s;
  const grown = hFull * g;
  if (grown < 3) return;
  const baseX = W * c.u;
  const baseY = poolY + 4;
  const w0 = hFull * 0.9;
  const stepH = hFull / STEPS;
  const done = grown / hFull;
  for (let k = 0; k < STEPS; k++) {
    const frac = clamp01(done * STEPS - k);
    if (frac <= 0) break;
    const hK = stepH * frac;
    const wK = w0 * (1 - (k / STEPS) * 0.5);
    const xC = baseX + c.lean * k * stepH;
    const yB = baseY - k * stepH;
    const yT = yB - hK;
    const ox = wK * 0.34;
    const oy = wK * 0.26;
    const xL = xC - wK / 2;
    const xR = xC + wK / 2;
    const hue = crystalHue(k, t, c.hue);
    const tip = frac < 1;
    const lit = tip ? 12 : 0;
    ctx.fillStyle = `hsl(${hue},42%,${23 + lit}%)`;
    ctx.fillRect(xL, yT, wK, hK);
    ctx.beginPath();
    ctx.moveTo(xR, yT);
    ctx.lineTo(xR + ox, yT - oy);
    ctx.lineTo(xR + ox, yT - oy + hK);
    ctx.lineTo(xR, yB);
    ctx.closePath();
    ctx.fillStyle = `hsl(${hue},48%,${33 + lit}%)`;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(xL, yT);
    ctx.lineTo(xR, yT);
    ctx.lineTo(xR + ox, yT - oy);
    ctx.lineTo(xL + ox, yT - oy);
    ctx.closePath();
    ctx.fillStyle = `hsl(${hue},62%,${57 + lit}%)`;
    ctx.fill();
    ctx.strokeStyle = `hsla(${hue},75%,78%,${tip ? 0.85 : 0.55})`;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    const mx = (xL + xR + ox) / 2;
    const my = yT - oy / 2;
    for (let inset = 1; inset <= 2; inset++) {
      const f = 1 - inset * 0.26;
      ctx.beginPath();
      ctx.moveTo(mx + (xL - mx) * f, my + (yT - my) * f);
      ctx.lineTo(mx + (xR - mx) * f, my + (yT - my) * f);
      ctx.lineTo(mx + (xR + ox - mx) * f, my + (yT - oy - my) * f);
      ctx.lineTo(mx + (xL + ox - mx) * f, my + (yT - oy - my) * f);
      ctx.closePath();
      ctx.strokeStyle = `hsla(${hue},70%,72%,0.5)`;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    if (tip) blit(whiteGlint, xC, yT - oy * 0.6, wK * 0.85, 0.5);
  }
  blit(warmGlint, baseX, baseY, w0 * 0.9, 0.35);
}

function drawPool(t) {
  const melt = ctx.createLinearGradient(0, poolY, 0, H);
  melt.addColorStop(0, '#eef1f5');
  melt.addColorStop(0.22, '#c9cfda');
  melt.addColorStop(1, '#666e7c');
  ctx.fillStyle = melt;
  ctx.fillRect(0, poolY, W, H - poolY);
  ctx.fillStyle = '#383f4a';
  ctx.fillRect(0, poolY - 5, W, 5);
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect(0, poolY - 5, W, 1);
  for (let i = 0; i < 5; i++) {
    const x = W * (0.16 + 0.17 * i) + Math.sin(t * 1.15 + i * 1.9) * 20;
    blit(whiteGlint, x, poolY + 3, 46, 0.4);
  }
  for (let i = 0; i < 4; i++) {
    const x = W * (0.2 + 0.18 * i) + Math.sin(t * 0.5 + i * 2.4) * 30;
    const y = poolY + 26 + (i % 2) * (H - poolY) * 0.42;
    blit(warmGlint, x, y, (H - poolY) * 0.4, 0.08);
  }
}

function phaseName(t) {
  if (t < NUCLEATE) return 'melt at 271 °C';
  if (t < NUCLEATE + GROW * 0.55) return 'nucleating';
  if (t < NUCLEATE + GROW) return 'terraces climbing';
  if (t < NUCLEATE + GROW + HOLD) return 'lattice complete · 20 °C';
  return 'quench';
}

function render(t) {
  fadeA = 1;
  const q0 = NUCLEATE + GROW + HOLD;
  if (t > q0) fadeA = clamp01(1 - (t - q0) / FADE);
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#11151d');
  sky.addColorStop(1, '#0a0d13');
  ctx.globalAlpha = 1;
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = fadeA;
  ctx.fillStyle = '#dfe6ee';
  for (const [fx, fy, fs, fa] of flecks) {
    ctx.globalAlpha = fadeA * fa;
    ctx.fillRect(fx * W, fy * H, fs, fs);
  }
  blit(tealGlow, W * 0.58, H * 0.4, H * 0.62, 0.14);
  drawPool(t);
  for (const c of CRYSTALS) {
    drawCrystal(c, easeOut(clamp01((t - NUCLEATE - c.d) / GROW)), t);
  }
  ctx.globalAlpha = fadeA;
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;
  readout.textContent = `${phaseName(t)} · t+${t.toFixed(1)} s`;
}

function frame(now) {
  render((now / 1000 + 0.2) % LOOP);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
layout();
whiteGlint = makeSprite(128, [[0, 'rgba(255,255,255,0.9)'], [0.4, 'rgba(255,255,255,0.28)'], [1, 'rgba(255,255,255,0)']]);
tealGlow = makeSprite(256, [[0, 'rgba(64,224,190,0.55)'], [1, 'rgba(64,224,190,0)']]);
warmGlint = makeSprite(128, [[0, 'rgba(255,214,170,0.8)'], [0.5, 'rgba(255,196,150,0.2)'], [1, 'rgba(255,196,150,0)']]);
requestAnimationFrame(frame);
