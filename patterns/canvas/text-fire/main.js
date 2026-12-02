/**
 * Burning text: samples glyph mask points for display lettering and drives additive flame
 * puffs and rising glowing embers deterministically from wall-clock time.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LABEL = 'IGNITE'; // hero word engulfed in flames
const FLAME_COUNT = 2200; // number of additive flame tongues
const SPARK_COUNT = 260; // crisp drifting embers
const FLAME_HEIGHT = 205; // maximum flame climb in px at 720p
const WIND_SWAY = 32; // horizontal convection curl amplitude in px
const LIFE_MIN = 0.65; // shortest flame particle cycle in seconds
const LIFE_MAX = 1.35; // longest flame particle cycle in seconds
const DISPLAY_FONT = "'Mona Sans Var', 'Inter Var', system-ui, sans-serif";
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const tempReadout = document.querySelector('[data-temp]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let unit = 1;
let fontSize = 160;
let textY = 0;

// Pre-bake 4 fire-temperature glow sprites so zero gradients are created in the render loop.
function makeFlameSprite(inner, mid, outer, size = 64) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const gctx = c.getContext('2d');
  const h = size * 0.5;
  const g = gctx.createRadialGradient(h, h, 0, h, h, h);
  g.addColorStop(0, inner);
  g.addColorStop(0.42, mid);
  g.addColorStop(1, outer);
  gctx.fillStyle = g;
  gctx.fillRect(0, 0, size, size);
  return c;
}

const sprites = [
  makeFlameSprite('rgba(255,252,215,0.85)', 'rgba(255,195,65,0.42)', 'rgba(255,120,20,0)'),
  makeFlameSprite('rgba(255,190,62,0.72)', 'rgba(255,92,16,0.34)', 'rgba(200,30,5,0)'),
  makeFlameSprite('rgba(245,76,12,0.62)', 'rgba(165,24,6,0.26)', 'rgba(90,8,4,0)'),
  makeFlameSprite('rgba(110,18,12,0.34)', 'rgba(55,10,8,0.14)', 'rgba(20,5,5,0)'),
];
const floorGlow = makeFlameSprite('rgba(255,95,22,0.38)', 'rgba(180,32,6,0.14)', 'rgba(10,6,5,0)', 256);

// Pre-allocated typed arrays for emitters.
const fX = new Float32Array(FLAME_COUNT);
const fY = new Float32Array(FLAME_COUNT);
const fLife = new Float32Array(FLAME_COUNT);
const fPhase = new Float32Array(FLAME_COUNT);
const fScale = new Float32Array(FLAME_COUNT);
const fRise = new Float32Array(FLAME_COUNT);
const fDrift = new Float32Array(FLAME_COUNT);

const sX = new Float32Array(SPARK_COUNT);
const sY = new Float32Array(SPARK_COUNT);
const sLife = new Float32Array(SPARK_COUNT);
const sPhase = new Float32Array(SPARK_COUNT);
const sSpeed = new Float32Array(SPARK_COUNT);
const sDrift = new Float32Array(SPARK_COUNT);

let emittersReady = false;
let seed = 1337;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function buildEmitters() {
  const offW = 680;
  const offH = 190;
  const off = document.createElement('canvas');
  off.width = offW;
  off.height = offH;
  const octx = off.getContext('2d');
  octx.clearRect(0, 0, offW, offH);
  octx.fillStyle = '#ffffff';
  octx.textAlign = 'center';
  octx.textBaseline = 'middle';
  octx.font = `900 118px ${DISPLAY_FONT}`;
  octx.fillText(LABEL, offW * 0.5, offH * 0.56);

  const img = octx.getImageData(0, 0, offW, offH).data;
  const pts = [];
  for (let y = 0; y < offH; y += 2) {
    for (let x = 0; x < offW; x += 2) {
      if (img[(y * offW + x) * 4 + 3] > 120) {
        // Weight upper edges slightly higher so dense flames crown the letterforms.
        const above = y > 2 ? img[((y - 2) * offW + x) * 4 + 3] : 0;
        const isEdge = above < 120;
        pts.push((x - offW * 0.5) / 118, (y - offH * 0.56) / 118);
        if (isEdge) {
          pts.push((x - offW * 0.5) / 118, (y - offH * 0.56) / 118);
        }
      }
    }
  }
  const nPts = pts.length / 2;
  if (nPts === 0) return;

  for (let i = 0; i < FLAME_COUNT; i++) {
    const pick = Math.floor(rand() * nPts) * 2;
    fX[i] = pts[pick];
    fY[i] = pts[pick + 1];
    fLife[i] = LIFE_MIN + rand() * (LIFE_MAX - LIFE_MIN);
    fPhase[i] = rand() * fLife[i];
    fScale[i] = 0.65 + rand() * 0.95;
    fRise[i] = 0.6 + rand() * 0.78;
    fDrift[i] = (rand() - 0.5) * 2;
  }
  for (let i = 0; i < SPARK_COUNT; i++) {
    const pick = Math.floor(rand() * nPts) * 2;
    sX[i] = pts[pick];
    sY[i] = pts[pick + 1];
    sLife[i] = 0.9 + rand() * 1.4;
    sPhase[i] = rand() * sLife[i];
    sSpeed[i] = 1.15 + rand() * 1.15;
    sDrift[i] = (rand() - 0.5) * 2.4;
  }
  emittersReady = true;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.65, Math.min(1.25, Math.min(width / 1280, height / 720)));
  fontSize = Math.round(Math.min(width * 0.165, 205 * unit));
  textY = height * 0.58;
}

function render(t) {
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#0a0605';
  ctx.fillRect(0, 0, width, height);

  const cx = width * 0.5;
  const gust = Math.sin(t * 2.3) * 0.65 + Math.cos(t * 4.1) * 0.35;
  const heatPulse = 0.88 + 0.12 * Math.sin(t * 7.5);

  // Warm hearth glow cast behind and beneath the burning word.
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.72 * heatPulse;
  ctx.drawImage(floorGlow, cx - fontSize * 3.2, textY - fontSize * 1.5, fontSize * 6.4, fontSize * 2.9);

  // Base glowing molten letterform underneath the flames.
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.font = `900 ${fontSize}px ${DISPLAY_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const textGrad = ctx.createLinearGradient(0, textY - fontSize * 0.55, 0, textY + fontSize * 0.45);
  textGrad.addColorStop(0, '#5a1006');
  textGrad.addColorStop(0.55, '#c9380b');
  textGrad.addColorStop(0.88, '#ff9824');
  textGrad.addColorStop(1, '#fff3b8');
  ctx.fillStyle = textGrad;
  ctx.fillText(LABEL, cx, textY);

  if (!emittersReady) return;

  // Additive flame tongues rising from the glyph contours.
  ctx.globalCompositeOperation = 'lighter';
  const maxClimb = FLAME_HEIGHT * unit;
  const swayPx = WIND_SWAY * unit;

  for (let i = 0; i < FLAME_COUNT; i++) {
    const age = ((t + fPhase[i]) % fLife[i]) / fLife[i];
    const climb = Math.pow(age, 1.15) * maxClimb * fRise[i];
    const curl =
      Math.sin(age * 6.5 + t * 5.2 + fX[i] * 4.0) * swayPx * age +
      gust * swayPx * 0.75 * age +
      fDrift[i] * 14 * unit * age;

    const px = cx + fX[i] * fontSize + curl;
    const py = textY + fY[i] * fontSize - climb;

    // Choose temperature sprite by normalized particle age.
    const tier = age < 0.22 ? 0 : age < 0.52 ? 1 : age < 0.8 ? 2 : 3;
    const radius = (11 + (1 - age) * 18) * unit * fScale[i];
    const alpha = age < 0.12 ? age / 0.12 : Math.pow(1 - age, 1.15);

    ctx.globalAlpha = alpha * 0.42;
    ctx.drawImage(sprites[tier], px - radius, py - radius * 1.18, radius * 2, radius * 2.36);
  }

  // Crisp glowing incandescent rim over the letters for sharp legibility.
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 0.45 + 0.15 * Math.sin(t * 9);
  ctx.lineWidth = Math.max(1.5, 2.2 * unit);
  ctx.strokeStyle = '#ffcf6b';
  ctx.strokeText(LABEL, cx, textY);

  // Buoyant bright embers drifting high above the blaze.
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < SPARK_COUNT; i++) {
    const age = ((t + sPhase[i]) % sLife[i]) / sLife[i];
    const climb = age * maxClimb * 1.65 * sSpeed[i];
    const wiggle =
      Math.sin(age * 9.0 + i) * 18 * unit +
      gust * swayPx * 1.4 * age +
      sDrift[i] * 32 * unit * age;
    const px = cx + sX[i] * fontSize + wiggle;
    const py = textY + sY[i] * fontSize - climb;
    const alpha = Math.sin(age * Math.PI);
    const sz = (1.6 + (1 - age) * 2.2) * unit;

    ctx.globalAlpha = alpha * 0.95;
    ctx.fillStyle = age < 0.45 ? '#fff3b8' : '#ff7b1c';
    ctx.fillRect(px - sz * 0.5, py - sz * 0.5, sz, sz * 1.6);
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  tempReadout.textContent = `${Math.round(1140 + 75 * heatPulse + gust * 25).toLocaleString()} °C`;
}

const t0 = performance.now();
function loop(now) {
  render((now - t0) / 1000);
  requestAnimationFrame(loop);
}

new ResizeObserver(layout).observe(hero);
layout();
document.fonts.ready.then(() => {
  buildEmitters();
  render((performance.now() - t0) / 1000);
});
buildEmitters();
render(0);
requestAnimationFrame(loop);
