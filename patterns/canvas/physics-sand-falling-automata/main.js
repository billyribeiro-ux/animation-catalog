/**
 * Falling-sand cellular automata. The viewport is a grid of cells; every tick each grain
 * tries straight down, then either diagonal, with the diagonal order biased by a slow
 * deterministic wind. Three emitters drop grains whose colour changes on a fixed band
 * schedule, so the settled piles record the pour as strata. The grid lives on a small
 * offscreen canvas (well under 480x300) that is blitted up with smoothing off, so each
 * grain stays a crisp pixel.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL = 4;            // CSS px per grain cell
const TICK_RATE = 90;      // simulation ticks per second
const MAX_TICKS = 14;      // ticks integrated per frame, at most
const BAND_TICKS = 170;    // ticks per colour band
const EMIT_X = [0.5, 0.64, 0.78]; // emitter columns as a share of the width
const EMIT_RATE = 1;       // chance a column drops a grain each tick
const WARMUP_TICKS = 1250; // ticks simulated before the first paint
const WIND_SWAY = 0.5;     // rad/s of the slow wind sway
const WIND_GUST = 0.21;    // rad/s of the gust that rides on the sway
const SHADES = 3;          // brightness variants per colour, for grain texture
const PALETTE = ['#c96f4a', '#d9a441', '#e8d9b8', '#8a8f5c', '#7d5a78', '#5b4636'];
const BAND_NAMES = ['terracotta', 'ochre', 'cream', 'olive', 'plum', 'umber'];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const grainsEl = document.querySelector('[data-grains]');
const windEl = document.querySelector('[data-wind]');
const bandEl = document.querySelector('[data-band]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let seed = 90210;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const t = k > 0 ? 255 : 0;
  const p = Math.abs(k);
  const mix = (c) => Math.round(c + (t - c) * p);
  return [mix(r), mix(g), mix(b)];
}

let w = 1;
let h = 1;
let W = 2;
let H = 2;
let grid = new Uint8Array(4);
let img = null;
let simCanvas = document.createElement('canvas');
let simCtx = simCanvas.getContext('2d');
const RGB = new Uint8Array(PALETTE.length * SHADES * 3);
for (let c = 0; c < PALETTE.length; c++) {
  for (let s = 0; s < SHADES; s++) {
    const [r, g, b] = shade(PALETTE[c], [-0.16, 0, 0.14][s]);
    const o = (c * SHADES + s) * 3;
    RGB[o] = r;
    RGB[o + 1] = g;
    RGB[o + 2] = b;
  }
}

let paperLayer = null;
let tick = 0;
let curWind = 0;
let curBand = 0;
let grainCount = 0;
let builtW = 0;
let builtH = 0;

function buildPaper() {
  paperLayer = document.createElement('canvas');
  paperLayer.width = Math.round(w * DPR);
  paperLayer.height = Math.round(h * DPR);
  const g = paperLayer.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.fillStyle = '#efe8da';
  g.fillRect(0, 0, w, h);
  const wash = g.createRadialGradient(w * 0.24, h * 0.2, 0, w * 0.24, h * 0.2, Math.max(w, h) * 0.85);
  wash.addColorStop(0, 'rgba(255, 252, 244, 0.5)');
  wash.addColorStop(1, 'rgba(255, 252, 244, 0)');
  g.fillStyle = wash;
  g.fillRect(0, 0, w, h);
  const vig = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.78);
  vig.addColorStop(0, 'rgba(72, 60, 44, 0)');
  vig.addColorStop(1, 'rgba(72, 60, 44, 0.13)');
  g.fillStyle = vig;
  g.fillRect(0, 0, w, h);
}

function layout() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildPaper();
  const newW = Math.max(2, Math.min(480, Math.ceil(w / CELL)));
  const newH = Math.max(2, Math.min(300, Math.ceil(h / CELL)));
  if (newW !== builtW || newH !== builtH) {
    builtW = newW;
    builtH = newH;
    W = newW;
    H = newH;
    grid = new Uint8Array(W * H);
    simCanvas.width = W;
    simCanvas.height = H;
    img = simCtx.createImageData(W, H);
    grainCount = 0;
    tick = 0;
    for (let i = 0; i < WARMUP_TICKS; i++) tickSim();
  }
}

function tickSim() {
  tick++;
  const tSec = tick / TICK_RATE;
  curWind = Math.sin(tSec * WIND_SWAY) * 0.3 + Math.sin(tSec * WIND_GUST) ** 3 * 0.45;
  const dir = (tick & 1) === 0 ? 1 : -1;
  for (let y = H - 2; y >= 0; y--) {
    const row = y * W;
    const below = row + W;
    for (let s = 0; s < W; s++) {
      const x = dir === 1 ? s : W - 1 - s;
      const i = row + x;
      const v = grid[i];
      if (v === 0) continue;
      if (grid[below + x] === 0) {
        grid[below + x] = v;
        grid[i] = 0;
        continue;
      }
      const goRightFirst = rand() < 0.5 + curWind * 0.45;
      let nx = goRightFirst ? x + 1 : x - 1;
      for (let k = 0; k < 2; k++) {
        if (nx >= 0 && nx < W && grid[below + nx] === 0) {
          grid[below + nx] = v;
          grid[i] = 0;
          break;
        }
        nx = goRightFirst ? nx - 2 : nx + 2;
      }
    }
  }
  curBand = Math.floor(tick / BAND_TICKS) % PALETTE.length;
  const value = curBand * SHADES + 1;
  for (let e = 0; e < EMIT_X.length; e++) {
    const ex = Math.max(0, Math.min(W - 1, Math.floor(EMIT_X[e] * W)));
    if (grid[ex] === 0 && rand() < EMIT_RATE) {
      grid[ex] = value + Math.floor(rand() * SHADES);
      grainCount++;
    }
  }
}

function render() {
  const data = img.data;
  const total = W * H;
  for (let i = 0, p = 0; i < total; i++, p += 4) {
    const v = grid[i];
    if (v === 0) {
      data[p + 3] = 0;
      continue;
    }
    const c = (v - 1) * 3;
    data[p] = RGB[c];
    data[p + 1] = RGB[c + 1];
    data[p + 2] = RGB[c + 2];
    data[p + 3] = 255;
  }
  simCtx.putImageData(img, 0, 0);
  ctx.drawImage(paperLayer, 0, 0, w, h);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(simCanvas, 0, 0, W, H, 0, 0, W * CELL, H * CELL);
  ctx.imageSmoothingEnabled = true;
  grainsEl.textContent = grainCount.toLocaleString('en-US');
  windEl.textContent = (curWind >= 0 ? '+' : '') + curWind.toFixed(2);
  bandEl.textContent = BAND_NAMES[curBand];
}

layout();
render();

let last = performance.now();
let carry = 0;
function frame(now) {
  const dtWall = Math.min(0.2, Math.max(0, (now - last) / 1000));
  last = now;
  carry += dtWall * TICK_RATE;
  let steps = Math.floor(carry);
  carry -= steps;
  if (steps > MAX_TICKS) steps = MAX_TICKS;
  for (; steps > 0; steps--) tickSim();
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

new ResizeObserver(layout).observe(hero);
