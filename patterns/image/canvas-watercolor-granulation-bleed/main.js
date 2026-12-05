/**
 * Watercolor granulation bleed. The photograph bleeds in as a wet watercolour wash: a
 * noise-thresholded front advances over the paper, pigment pools dark along its edge,
 * procedural granulation grits the coverage, and once the wash sets, the pigment density
 * breathes over soft patches while the granulation and the paper tooth drift gently, so
 * the sheet never quite dries still.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_URL = '/assets/abstract-05.jpg';
const NOISE_URL = '/assets/noise.png';
const FIELD_W = 216; // wash field resolution across the canvas
const DEVELOP = 5.2; // seconds for the wash to bleed fully in
const POOL_GAIN = 0.5; // strength of the pooled dark edge
const GRAN = 0.42; // granulation depth
const WASH_ALPHA = 0.92; // peak pigment opacity
const SHIMMER = 5; // field cells/s the granulation drifts after the wash sets
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chips = [...document.querySelectorAll('[data-wash]')];
const WASH_THRESHOLDS = [0.22, 0.5, 0.8];
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const PAPER = [246, 241, 231];
let W = 1;
let H = 1;
let LW = 0;
let LH = 0;
let cols = null;
let n1 = null;
let n2 = null;
let washCanvas = null;
let washCtx = null;
let washImg = null;
let grain = null;
let t0 = 0;

const smooth = (t) => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};

function build() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  LW = FIELD_W;
  LH = Math.max(10, Math.round((FIELD_W * H) / W));

  const off = document.createElement('canvas');
  off.width = LW;
  off.height = LH;
  const oc = off.getContext('2d');
  const s = Math.max(LW / imgEl.width, LH / imgEl.height);
  oc.drawImage(imgEl, (LW - imgEl.width * s) / 2, (LH - imgEl.height * s) / 2, imgEl.width * s, imgEl.height * s);
  const data = oc.getImageData(0, 0, LW, LH).data;
  cols = new Float32Array(LW * LH * 3);
  for (let p = 0, i = 0, c = 0; p < data.length; p += 4, i++, c += 3) {
    cols[c] = data[p];
    cols[c + 1] = data[p + 1];
    cols[c + 2] = data[p + 2];
  }

  // bleed field: the smooth noise, cover-fitted
  const n1c = document.createElement('canvas');
  n1c.width = LW;
  n1c.height = LH;
  const n1ctx = n1c.getContext('2d');
  n1ctx.drawImage(noiseEl, 0, 0, noiseEl.width, noiseEl.height, 0, 0, LW, LH);
  const n1d = n1ctx.getImageData(0, 0, LW, LH).data;
  n1 = new Float32Array(LW * LH);
  for (let p = 0, i = 0; p < n1.length; p++, i += 4) n1[p] = n1d[i] / 255;

  // granulation: procedural white noise, softened one pass into clumps
  n2 = new Float32Array(LW * LH);
  for (let y = 0; y < LH; y++) {
    for (let x = 0; x < LW; x++) {
      const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
      n2[y * LW + x] = h - Math.floor(h);
    }
  }
  const soft = new Float32Array(LW * LH);
  for (let y = 0; y < LH; y++) {
    for (let x = 0; x < LW; x++) {
      let sum = 0;
      let n = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const yy = y + dy;
          const xx = x + dx;
          if (yy >= 0 && yy < LH && xx >= 0 && xx < LW) {
            sum += n2[yy * LW + xx];
            n++;
          }
        }
      }
      soft[y * LW + x] = sum / n;
    }
  }
  n2 = soft;

  washCanvas = document.createElement('canvas');
  washCanvas.width = LW;
  washCanvas.height = LH;
  washCtx = washCanvas.getContext('2d');
  washImg = washCtx.createImageData(LW, LH);

  // oversized paper-tooth texture for the drifting overlays
  grain = document.createElement('canvas');
  grain.width = Math.round(W) + 16;
  grain.height = Math.round(H) + 16;
  const g = grain.getContext('2d');
  g.drawImage(noiseEl, 0, 0, noiseEl.width, noiseEl.height, 0, 0, grain.width, grain.height);
}

function paint(t) {
  const dev = Math.min(1, t / DEVELOP);
  const dx = Math.floor(Math.sin(t * 0.5) * SHIMMER * 2);
  const dy = Math.floor(Math.cos(t * 0.4) * SHIMMER * 1.4);
  const poolBreath = 0.85 + 0.15 * Math.sin(t * 0.45);
  const d = washImg.data;
  for (let y = 0, p = 0, i = 0; y < LH; y++) {
    for (let x = 0; x < LW; x++, p++, i += 4) {
      const front = dev * 1.75 - 0.35 - n1[p] * 1.05;
      const appear = smooth(front / 0.26);
      const x2 = (x + dx + LW) % LW;
      const y2 = (y + dy + LH) % LH;
      const gran = (n2[y2 * LW + x2] - 0.5) * GRAN * appear;
      const pool = appear * (1 - appear) * 4 * POOL_GAIN * poolBreath;
      // slow tide: pigment density swells and eases over soft organic patches
      const tide = Math.sin(t * 0.5 + n1[p] * 6.3);
      const cov = Math.max(
        0,
        Math.min(1, appear * (0.62 + pool * 0.45 + gran) * (0.9 + 0.14 * tide))
      );
      const c = p * 3;
      const sink = 1 - Math.min(0.6, pool * 0.5);
      d[i] = Math.round((PAPER[0] * 0.18 + cols[c] * 0.82) * sink);
      d[i + 1] = Math.round((PAPER[1] * 0.18 + cols[c + 1] * 0.82) * sink);
      d[i + 2] = Math.round((PAPER[2] * 0.18 + cols[c + 2] * 0.82) * sink);
      d[i + 3] = Math.round(cov * 255 * WASH_ALPHA);
    }
  }
  washCtx.putImageData(washImg, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = `rgb(${PAPER[0]},${PAPER[1]},${PAPER[2]})`;
  ctx.fillRect(0, 0, W, H);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(washCanvas, 0, 0, W, H);
  const jx = Math.round(Math.sin(t * 0.23) * 4);
  const jy = Math.round(Math.cos(t * 0.31) * 3);
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = 0.06;
  ctx.drawImage(grain, jx - 8, jy - 8);
  ctx.globalCompositeOperation = 'overlay';
  ctx.globalAlpha = 0.08;
  ctx.drawImage(grain, -jx - 8, -jy - 8);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  chips.forEach((chip, i) => {
    const on = dev > WASH_THRESHOLDS[i];
    chip.style.opacity = on ? '1' : '0.3';
    chip.style.transform = on ? 'translateY(0)' : 'translateY(4px)';
  });
}

function frame(now) {
  if (!t0) t0 = now;
  if (washImg) paint((now - t0) / 1000 + 0.9);
  requestAnimationFrame(frame);
}

const imgEl = new Image();
const noiseEl = new Image();
let loaded = 0;
const maybeBuild = () => {
  loaded++;
  if (loaded === 2) build();
};
imgEl.onload = maybeBuild;
noiseEl.onload = maybeBuild;
imgEl.src = IMAGE_URL;
noiseEl.src = NOISE_URL;
requestAnimationFrame(frame);

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (loaded === 2) build();
  }, 180);
});
