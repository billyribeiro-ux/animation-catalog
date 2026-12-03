/**
 * Soft translucent procedural smoke wisps rise and curl organically from a central emitter
 * in a dark studio frame. Pre-rendered soft puff sprite keeps rendering fast on software canvas.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PUFF_COUNT = 120; // active smoke wisps in the plume
const RISE_SPEED = 115; // upward buoyancy speed in px/s
const CURL_STRENGTH = 72; // lateral curl amplitude
const LIFE_SEC = 5.4; // seconds each puff lives before recycling
const EMITTER_Y = 0.88; // vertical emitter position as fraction of height
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;

// Pre-render a soft layered smoke puff sprite once.
const puffSprite = document.createElement('canvas');
puffSprite.width = 128;
puffSprite.height = 128;
const pCtx = puffSprite.getContext('2d');
const g = pCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
g.addColorStop(0, 'rgba(228, 224, 218, 0.28)');
g.addColorStop(0.42, 'rgba(186, 182, 178, 0.14)');
g.addColorStop(0.75, 'rgba(130, 128, 128, 0.04)');
g.addColorStop(1, 'rgba(130, 128, 128, 0)');
pCtx.fillStyle = g;
pCtx.fillRect(0, 0, 128, 128);

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

const puffs = [];
for (let i = 0; i < PUFF_COUNT; i++) {
  puffs.push({
    offset: (i / PUFF_COUNT) * LIFE_SEC,
    seed: i * 19.3,
    freq1: 0.7 + hash(i * 3.1) * 0.7,
    freq2: 1.4 + hash(i * 5.7) * 1.1,
    phase: hash(i * 9.3) * Math.PI * 2,
    drift: (hash(i * 11.1) - 0.5) * 90,
    sizeBase: 36 + hash(i * 13.7) * 34,
  });
}

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function render(now) {
  ctx.fillStyle = '#0a0a0c';
  ctx.fillRect(0, 0, width, height);

  const emitX = width * 0.56;
  const emitY = height * EMITTER_Y;

  // Subtle warm ember at the emitter base.
  ctx.fillStyle = 'rgba(235, 165, 110, 0.75)';
  ctx.beginPath();
  ctx.ellipse(emitX, emitY + 6, 10, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < puffs.length; i++) {
    const p = puffs[i];
    const age = (now + p.offset) % LIFE_SEC;
    const t = age / LIFE_SEC; // 0..1

    const rise = age * RISE_SPEED * (0.85 + 0.3 * t);
    const curl =
      Math.sin(t * 4.5 * p.freq1 + p.phase + now * 0.6) * CURL_STRENGTH * Math.pow(t, 0.85) +
      Math.cos(t * 7.2 * p.freq2 - now * 0.9) * (CURL_STRENGTH * 0.38) * t;

    const x = emitX + curl + p.drift * t * t;
    const y = emitY - rise;
    const radius = p.sizeBase * (0.45 + t * 2.55);

    const fadeIn = Math.min(1, t / 0.14);
    const fadeOut = Math.pow(1 - t, 1.35);
    const alpha = fadeIn * fadeOut * 0.92;

    if (alpha <= 0.01) continue;
    ctx.globalAlpha = alpha;
    ctx.drawImage(puffSprite, x - radius, y - radius, radius * 2, radius * 2);
  }
  ctx.globalAlpha = 1;
}

new ResizeObserver(resize).observe(hero);
resize();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
