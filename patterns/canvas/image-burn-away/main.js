/**
 * Image Burn Away.
 *
 * A 2D pixel-buffer threshold field built from directional distance plus multi-octave noise
 * consumes a top photograph from the bottom-right corner, leaving a charred paper lip, a
 * flickering incandescent ember line and rising glowing sparks as the underlying plate emerges.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BUF_W = 360; // offscreen burn buffer width (scaled up onto the display canvas)
const BUF_H = 225; // offscreen burn buffer height
const BURN_DURATION = 4.2; // seconds for the fire front to cross the whole plate
const HOLD_DURATION = 1.1; // seconds to hold the revealed plate before resetting
const RESET_DURATION = 0.8; // seconds to sweep cleanly back for the next loop
const WARMUP = 0.25; // seconds already burned when the plates finish loading
const NOISE_WEIGHT = 0.42; // irregularity of the burning edge (0 = straight line)
const EMBER_BAND = 0.052; // width of the glowing flame lip in threshold units
const CHAR_BAND = 0.082; // width of the scorched darkened rim ahead of the flame
const SPARK_COUNT = 160; // rising ember particles emitted along the active frontier
const TOP_SRC = '/assets/abstract-05.jpg';
const UNDER_SRC = '/assets/abstract-01.jpg';
const NOISE_SRC = '/assets/noise.png';
// ---------------------------------------------------------------------------------------------

const CYCLE = BURN_DURATION + HOLD_DURATION + RESET_DURATION;
const BINS = 64;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const readout = document.querySelector('[data-readout]');
const igniteBtn = document.querySelector('[data-ignite]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Offscreen work buffer for the pixel-level burn shader (no per-frame allocations).
const workCanvas = document.createElement('canvas');
workCanvas.width = BUF_W;
workCanvas.height = BUF_H;
const workCtx = workCanvas.getContext('2d');
const outImage = workCtx.createImageData(BUF_W, BUF_H);
const outData = outImage.data;

// Pre-rendered radial ember sprite so no gradients are ever created inside the frame loop.
const sparkSprite = document.createElement('canvas');
sparkSprite.width = 32;
sparkSprite.height = 32;
const sctx = sparkSprite.getContext('2d');
const sg = sctx.createRadialGradient(16, 16, 0, 16, 16, 16);
sg.addColorStop(0, 'rgba(255, 250, 220, 1)');
sg.addColorStop(0.28, 'rgba(255, 165, 58, 0.92)');
sg.addColorStop(0.62, 'rgba(235, 68, 18, 0.35)');
sg.addColorStop(1, 'rgba(235, 68, 18, 0)');
sctx.fillStyle = sg;
sctx.fillRect(0, 0, 32, 32);

// Pre-rendered backdrop hearth glow sprite.
const glowSprite = document.createElement('canvas');
glowSprite.width = 256;
glowSprite.height = 256;
const gctx = glowSprite.getContext('2d');
const gg = gctx.createRadialGradient(128, 128, 0, 128, 128, 128);
gg.addColorStop(0, 'rgba(255, 108, 38, 0.24)');
gg.addColorStop(0.5, 'rgba(180, 48, 14, 0.08)');
gg.addColorStop(1, 'rgba(12, 9, 8, 0)');
gctx.fillStyle = gg;
gctx.fillRect(0, 0, 256, 256);

const pixelCount = BUF_W * BUF_H;
const burnMap = new Float32Array(pixelCount);
const flickerSeed = new Float32Array(pixelCount);
let topPixels = null;
let underPixels = null;
let swapped = false;
let ready = false;

// Bucketed frontier coordinates so sparks can sample the active flame curve in O(1).
const binX = Array.from({ length: BINS }, () => []);
const binY = Array.from({ length: BINS }, () => []);

// Deterministic per-spark parameters (zero allocations in render).
const sparkPhase = new Float32Array(SPARK_COUNT);
const sparkLife = new Float32Array(SPARK_COUNT);
const sparkDrift = new Float32Array(SPARK_COUNT);
const sparkRise = new Float32Array(SPARK_COUNT);
const sparkSize = new Float32Array(SPARK_COUNT);
const sparkPick = new Uint32Array(SPARK_COUNT);

let rngState = 41317;
const rand = () => {
  rngState = (rngState * 16807) % 2147483647;
  return (rngState - 1) / 2147483646;
};
for (let i = 0; i < SPARK_COUNT; i++) {
  sparkPhase[i] = rand();
  sparkLife[i] = 0.75 + rand() * 1.1;
  sparkDrift[i] = (rand() - 0.56) * 95;
  sparkRise[i] = 65 + rand() * 145;
  sparkSize[i] = 4 + rand() * 11;
  sparkPick[i] = Math.floor(rand() * 100000);
}

let width = 1;
let height = 1;
const frameRect = { x: 0, y: 0, w: 1, h: 1 };
let epoch = null;

function loadImg(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function sampleCover(img, w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const cx = c.getContext('2d');
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  cx.drawImage(img, (w - dw) * 0.5, (h - dh) * 0.5, dw, dh);
  return cx.getImageData(0, 0, w, h).data;
}

function buildBurnField(noiseData) {
  let minVal = Infinity;
  let maxVal = -Infinity;
  for (let y = 0; y < BUF_H; y++) {
    const ny = y / (BUF_H - 1);
    for (let x = 0; x < BUF_W; x++) {
      const nx = x / (BUF_W - 1);
      const idx = y * BUF_W + x;
      // Primary diagonal progression from bottom-right (0) to top-left (1).
      const grad = (1 - nx) * 0.56 + (1 - ny) * 0.44;
      // Two octaves from noise.png for organic flame tongues.
      const n1 = noiseData[idx * 4] / 255;
      const fx = (x * 2) % BUF_W;
      const fy = (y * 2) % BUF_H;
      const n2 = noiseData[(fy * BUF_W + fx) * 4] / 255;
      const n = n1 * 0.68 + n2 * 0.32;
      const val = grad * (1 - NOISE_WEIGHT) + n * NOISE_WEIGHT;
      burnMap[idx] = val;
      flickerSeed[idx] = n2 * 6.28318 + n1 * 12.5;
      if (val < minVal) minVal = val;
      if (val > maxVal) maxVal = val;
    }
  }
  const span = maxVal - minVal || 1;
  for (let y = 0; y < BUF_H; y++) {
    for (let x = 0; x < BUF_W; x++) {
      const idx = y * BUF_W + x;
      const norm = (burnMap[idx] - minVal) / span;
      burnMap[idx] = norm;
      const b = Math.min(BINS - 1, Math.floor(norm * BINS));
      if ((x + y) % 2 === 0) {
        binX[b].push(x / BUF_W);
        binY[b].push(y / BUF_H);
      }
    }
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const side = width >= 920;
  const aspect = BUF_W / BUF_H;
  if (side) {
    const availW = width * 0.54;
    const availH = height * 0.78;
    let w = availW;
    let h = w / aspect;
    if (h > availH) {
      h = availH;
      w = h * aspect;
    }
    frameRect.w = Math.round(w);
    frameRect.h = Math.round(h);
    frameRect.x = Math.round(width * 0.41 + (availW - w) * 0.5);
    frameRect.y = Math.round((height - h) * 0.5);
  } else {
    const w = width * 0.88;
    const h = Math.min(height * 0.5, w / aspect);
    frameRect.w = Math.round(h * aspect);
    frameRect.h = Math.round(h);
    frameRect.x = Math.round((width - frameRect.w) * 0.5);
    frameRect.y = Math.round(height - frameRect.h - 28);
  }
}

function updateBurnBuffer(threshold, now) {
  const top = swapped ? underPixels : topPixels;
  const under = swapped ? topPixels : underPixels;
  const invEmber = 1 / EMBER_BAND;
  const invChar = 1 / CHAR_BAND;
  const tFlicker = now * 9.5;

  for (let i = 0; i < pixelCount; i++) {
    const p = i * 4;
    const d = burnMap[i] - threshold;

    if (d >= CHAR_BAND) {
      outData[p] = top[p];
      outData[p + 1] = top[p + 1];
      outData[p + 2] = top[p + 2];
      outData[p + 3] = 255;
    } else if (d >= 0) {
      // Singed sepia transitioning to dark charred rim right ahead of the flame.
      const u = d * invChar; // 0 at flame edge -> 1 at intact paper
      const charFactor = u * u * 0.92 + 0.06;
      const warmTint = (1 - u) * 34;
      outData[p] = Math.min(255, top[p] * charFactor + warmTint);
      outData[p + 1] = Math.max(0, top[p + 1] * charFactor * 0.85);
      outData[p + 2] = Math.max(0, top[p + 2] * charFactor * 0.65);
      outData[p + 3] = 255;
    } else if (d > -EMBER_BAND) {
      // Glowing ember & white-hot flame lip.
      const u = (d + EMBER_BAND) * invEmber; // 0 at trailing ash -> 1 at burning front
      const flick = 0.86 + 0.14 * Math.sin(tFlicker + flickerSeed[i]);
      let r;
      let g;
      let b;
      if (u > 0.62) {
        const k = (u - 0.62) / 0.38;
        r = 255;
        g = Math.min(255, (150 + k * 100) * flick);
        b = Math.min(255, (32 + k * 155) * flick);
      } else if (u > 0.25) {
        const k = (u - 0.25) / 0.37;
        r = Math.min(255, (185 + k * 70) * flick);
        g = Math.min(255, (36 + k * 114) * flick);
        b = Math.min(255, (8 + k * 24) * flick);
      } else {
        const k = u / 0.25;
        r = under[p] * (1 - k) + 170 * k;
        g = under[p + 1] * (1 - k) + 28 * k;
        b = under[p + 2] * (1 - k) + 6 * k;
      }
      outData[p] = r;
      outData[p + 1] = g;
      outData[p + 2] = b;
      outData[p + 3] = 255;
    } else {
      // Revealed plate underneath with a subtle warm ash shadow directly behind the ember.
      const tail = -d - EMBER_BAND;
      if (tail < 0.045) {
        const fade = 0.72 + (tail / 0.045) * 0.28;
        outData[p] = under[p] * fade;
        outData[p + 1] = under[p + 1] * fade;
        outData[p + 2] = under[p + 2] * fade;
      } else {
        outData[p] = under[p];
        outData[p + 1] = under[p + 1];
        outData[p + 2] = under[p + 2];
      }
      outData[p + 3] = 255;
    }
  }
  workCtx.putImageData(outImage, 0, 0);
}

function render(now) {
  ctx.clearRect(0, 0, width, height);

  const elapsed = epoch === null ? WARMUP : Math.max(0, now - epoch);
  const local = elapsed % CYCLE;
  let progress;
  let activeFlame = 1;
  if (local < BURN_DURATION) {
    const u = local / BURN_DURATION;
    progress = u * u * (3 - 2 * u) * 0.3 + u * 0.7;
  } else if (local < BURN_DURATION + HOLD_DURATION) {
    progress = 1;
    activeFlame = 0;
  } else {
    const r = (local - BURN_DURATION - HOLD_DURATION) / RESET_DURATION;
    progress = 1 - r * r * (3 - 2 * r);
    activeFlame = 0.35;
  }

  const threshold = -CHAR_BAND + progress * (1 + CHAR_BAND + EMBER_BAND + 0.06);
  const pct = Math.max(0, Math.min(100, Math.round(progress * 100)));
  if (readout) readout.textContent = `${String(pct).padStart(2, '0')}%`;

  const { x, y, w, h } = frameRect;

  // Ambient hearth glow shifting across the dark background following the flame frontier.
  const glowX = x + w * (1 - progress * 0.85);
  const glowY = y + h * (1 - progress * 0.75);
  const glowR = Math.max(w, h) * 0.85;
  ctx.globalAlpha = 0.45 + activeFlame * 0.55;
  ctx.drawImage(glowSprite, glowX - glowR, glowY - glowR, glowR * 2, glowR * 2);
  ctx.globalAlpha = 1;

  // Archival matte frame shadow and hairline mount.
  ctx.fillStyle = '#060404';
  ctx.fillRect(x - 10, y - 10, w + 20, h + 20);
  ctx.strokeStyle = 'rgba(255, 224, 196, 0.14)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 10.5, y - 10.5, w + 21, h + 21);

  if (ready) {
    updateBurnBuffer(threshold, now);
    ctx.drawImage(workCanvas, x, y, w, h);

    // Rising sparks emitted deterministically along the active threshold contour.
    const binIdx = Math.floor(threshold * BINS);
    if (activeFlame > 0.05 && binIdx >= 0 && binIdx < BINS && binX[binIdx].length > 0) {
      const xs = binX[binIdx];
      const ys = binY[binIdx];
      const len = xs.length;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < SPARK_COUNT; i++) {
        const life = sparkLife[i];
        const age = ((now + sparkPhase[i] * life) % life) / life;
        const pick = (sparkPick[i] + Math.floor((now + sparkPhase[i] * life) / life) * 13) % len;
        const ox = x + xs[pick] * w;
        const oy = y + ys[pick] * h;
        const curl = Math.sin(age * 5.2 + i * 1.7) * 18 * age;
        const sx = ox + sparkDrift[i] * age + curl;
        const sy = oy - sparkRise[i] * age * (0.4 + 0.6 * age);
        const size = sparkSize[i] * (1 - age * 0.68);
        const alpha = Math.sin(age * Math.PI) * activeFlame * 0.95;
        ctx.globalAlpha = alpha;
        ctx.drawImage(sparkSprite, sx - size, sy - size, size * 2, size * 2);
      }
      ctx.restore();
    }
  } else {
    ctx.fillStyle = '#1b1411';
    ctx.fillRect(x, y, w, h);
  }
}

function restart(togglePlate) {
  if (togglePlate) swapped = !swapped;
  epoch = performance.now() / 1000 - 0.15;
}

igniteBtn.addEventListener('click', () => restart(true));
canvas.addEventListener('click', () => restart(true));
new ResizeObserver(layout).observe(hero);
layout();

Promise.all([loadImg(TOP_SRC), loadImg(UNDER_SRC), loadImg(NOISE_SRC)]).then(([topImg, underImg, noiseImg]) => {
  topPixels = sampleCover(topImg, BUF_W, BUF_H);
  underPixels = sampleCover(underImg, BUF_W, BUF_H);
  const noisePixels = sampleCover(noiseImg, BUF_W, BUF_H);
  buildBurnField(noisePixels);
  ready = true;
  epoch = performance.now() / 1000 - WARMUP;
  render(performance.now() / 1000);
});

function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
