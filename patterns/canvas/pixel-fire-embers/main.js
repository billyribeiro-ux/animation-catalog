/**
 * Procedural 2D cellular fire buffer with buoyant rising embers.
 *
 * A compact offscreen heat grid propagates heat upward with stochastic cooling and lateral wind
 * drift, mapped through a 256-entry blackbody palette. Pre-baked glow sprites render rising
 * sparks over the upscaled flame field with zero per-frame gradient allocations.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FIRE_W = 200; // cellular heat buffer width
const FIRE_H = 112; // cellular heat buffer height
const COOLING = 2.6; // average vertical heat decay per row
const WIND_STRENGTH = 0.65; // lateral gust sway on flames and sparks
const EMBER_COUNT = 110; // rising spark particles
const STEP_RATE = 34; // fire cellular updates per second
const PIXEL_CRISP = false; // true for crisp retro pixels, false for smooth molten glow
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;

// Deterministic PRNG for repeatable texture and ember bursts.
let rngState = 133791;
function rand() {
  rngState = (rngState * 1664525 + 1013904223) >>> 0;
  return rngState / 4294967296;
}

// Offscreen cellular fire buffer and 256-color thermal LUT.
const fireCanvas = document.createElement('canvas');
fireCanvas.width = FIRE_W;
fireCanvas.height = FIRE_H;
const fireCtx = fireCanvas.getContext('2d');
const fireImage = fireCtx.createImageData(FIRE_W, FIRE_H);
const firePixels = fireImage.data;
const heat = new Uint8Array(FIRE_W * FIRE_H);

const paletteR = new Uint8Array(256);
const paletteG = new Uint8Array(256);
const paletteB = new Uint8Array(256);
const paletteA = new Uint8Array(256);

const stops = [
  [0, 8, 5, 5, 0],
  [28, 36, 7, 7, 160],
  [78, 128, 18, 10, 235],
  [132, 206, 56, 12, 255],
  [184, 245, 134, 22, 255],
  [226, 255, 208, 92, 255],
  [255, 255, 248, 224, 255],
];

for (let i = 0; i < 256; i++) {
  let s0 = stops[0];
  let s1 = stops[stops.length - 1];
  for (let k = 0; k < stops.length - 1; k++) {
    if (i >= stops[k][0] && i <= stops[k + 1][0]) {
      s0 = stops[k];
      s1 = stops[k + 1];
      break;
    }
  }
  const f = s1[0] === s0[0] ? 0 : (i - s0[0]) / (s1[0] - s0[0]);
  paletteR[i] = Math.round(s0[1] + (s1[1] - s0[1]) * f);
  paletteG[i] = Math.round(s0[2] + (s1[2] - s0[2]) * f);
  paletteB[i] = Math.round(s0[3] + (s1[3] - s0[3]) * f);
  paletteA[i] = Math.round(s0[4] + (s1[4] - s0[4]) * f);
}

// Pre-bake a soft spark glow sprite once.
const sparkSprite = document.createElement('canvas');
sparkSprite.width = 24;
sparkSprite.height = 24;
const sctx = sparkSprite.getContext('2d');
const grad = sctx.createRadialGradient(12, 12, 1, 12, 12, 12);
grad.addColorStop(0, 'rgba(255, 246, 210, 1)');
grad.addColorStop(0.32, 'rgba(255, 152, 38, 0.85)');
grad.addColorStop(0.7, 'rgba(220, 52, 12, 0.28)');
grad.addColorStop(1, 'rgba(220, 52, 12, 0)');
sctx.fillStyle = grad;
sctx.fillRect(0, 0, 24, 24);

// Seed embers with staggered lifetimes.
const embers = Array.from({ length: EMBER_COUNT }, () => ({
  x: rand(),
  y: 0.2 + rand() * 0.85,
  vx: (rand() - 0.5) * 0.08,
  vy: -(0.16 + rand() * 0.34),
  size: 4 + rand() * 10,
  phase: rand() * Math.PI * 2,
  life: rand(),
  decay: 0.25 + rand() * 0.4,
}));

function stepFire(t) {
  const baseRow = (FIRE_H - 1) * FIRE_W;
  const gust = Math.sin(t * 1.4) * WIND_STRENGTH;

  // Fuel the bottom two rows with undulating hot coals.
  for (let x = 0; x < FIRE_W; x++) {
    const u = x / FIRE_W;
    const hearth = 0.65 + 0.35 * Math.sin(u * Math.PI);
    const wave =
      0.5 +
      0.28 * Math.sin(u * 15 + t * 3.1) +
      0.22 * Math.cos(u * 29 - t * 4.7);
    const hot = Math.min(255, Math.max(0, Math.floor((185 + 70 * wave) * hearth + (rand() - 0.35) * 65)));
    heat[baseRow + x] = hot;
    heat[baseRow - FIRE_W + x] = Math.min(255, Math.max(0, hot - Math.floor(rand() * 14)));
  }

  // Propagate heat upward with turbulent lateral drift and cooling.
  for (let y = 1; y < FIRE_H - 1; y++) {
    const rowOff = y * FIRE_W;
    const belowOff = (y + 1) * FIRE_W;
    for (let x = 0; x < FIRE_W; x++) {
      const drift = Math.round((rand() - 0.5) * 2.1 + gust);
      let sx = x + drift;
      if (sx < 0) sx = 0;
      else if (sx >= FIRE_W) sx = FIRE_W - 1;

      const c1 = heat[belowOff + sx];
      const c2 = heat[belowOff + Math.max(0, sx - 1)];
      const c3 = heat[belowOff + Math.min(FIRE_W - 1, sx + 1)];
      const avg = (c1 * 2 + c2 + c3) >> 2;
      const cool = Math.floor(rand() * COOLING * 2.1);
      const next = avg - cool;
      heat[rowOff + x] = next > 0 ? next : 0;
    }
  }
}

function stepEmbers(dt, t) {
  const wind = Math.sin(t * 1.35) * 0.09 * WIND_STRENGTH;
  for (let i = 0; i < embers.length; i++) {
    const e = embers[i];
    e.life -= dt * e.decay;
    if (e.life <= 0 || e.y < -0.05) {
      e.x = 0.05 + rand() * 0.9;
      e.y = 0.88 + rand() * 0.14;
      e.vx = (rand() - 0.5) * 0.08;
      e.vy = -(0.18 + rand() * 0.36);
      e.size = 4 + rand() * 10;
      e.life = 0.7 + rand() * 0.5;
    } else {
      const swirl = Math.sin(t * 3.4 + e.phase + e.y * 8) * 0.06;
      e.x += (e.vx + wind + swirl) * dt;
      e.y += e.vy * dt;
    }
  }
}

function flushFireTexture() {
  for (let i = 0; i < heat.length; i++) {
    const v = heat[i];
    const p = i << 2;
    firePixels[p] = paletteR[v];
    firePixels[p + 1] = paletteG[v];
    firePixels[p + 2] = paletteB[v];
    firePixels[p + 3] = paletteA[v];
  }
  fireCtx.putImageData(fireImage, 0, 0);
}

// Warm up the flame column so frame 0 is already roaring.
for (let i = 0; i < 110; i++) {
  stepFire(i / STEP_RATE);
}
flushFireTexture();

let ambientGlow = null;
function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  ambientGlow = ctx.createRadialGradient(
    width * 0.52,
    height * 1.05,
    height * 0.05,
    width * 0.52,
    height * 0.92,
    height * 0.85
  );
  ambientGlow.addColorStop(0, 'rgba(255, 115, 24, 0.34)');
  ambientGlow.addColorStop(0.5, 'rgba(160, 26, 10, 0.14)');
  ambientGlow.addColorStop(1, 'rgba(8, 5, 5, 0)');
}

let lastTime = 0;
let accum = 0;

function render(now) {
  const dt = lastTime === 0 ? 0.016 : Math.min(0.25, Math.max(0, now - lastTime));
  lastTime = now;
  accum += dt * STEP_RATE;
  const steps = Math.min(8, Math.floor(accum));
  if (steps > 0) {
    accum -= steps;
    for (let s = 0; s < steps; s++) {
      stepFire(now + s / STEP_RATE);
    }
    flushFireTexture();
  }
  stepEmbers(dt, now);

  ctx.fillStyle = '#080505';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = ambientGlow;
  ctx.fillRect(0, 0, width, height);

  // Upscale fire buffer across the lower 82% of the stage.
  ctx.save();
  ctx.imageSmoothingEnabled = !PIXEL_CRISP;
  ctx.globalCompositeOperation = 'screen';
  const fireTop = height * 0.18;
  ctx.drawImage(fireCanvas, 0, fireTop, width, height - fireTop + 6);
  ctx.restore();

  // Rising spark embers with additive glow.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < embers.length; i++) {
    const e = embers[i];
    const alpha = Math.max(0, Math.min(1, e.life * 1.35)) * (0.65 + 0.35 * Math.sin(now * 9 + e.phase));
    const px = e.x * width;
    const py = e.y * height;
    const sz = e.size * (0.65 + 0.35 * e.life);
    ctx.globalAlpha = alpha;
    ctx.drawImage(sparkSprite, px - sz, py - sz, sz * 2, sz * 2);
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
