/**
 * Classic fire on a low-resolution heat buffer. Each cell takes the average of the cells below
 * it and loses a little to random cooling, so heat rises, narrows and breaks into tongues; a
 * palette turns what is left into colour. Sparks are a separate pool that catches the updraft,
 * wanders in the turbulence and falls as it cools.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BUFFER = 320; // heat buffer width in pixels; the height follows the frame
const FUEL = { x: 0.64, width: 0.085 }; // centre of the fire and its half-width, as shares of the buffer
const COOLING = 5; // heat each cell loses per step at the top of the buffer
const FLICKER = 2.4; // speed of the low-frequency wave that makes the fire breathe
const SPARKS = 240; // size of the spark pool
const EMISSION = 96; // sparks released per second
const DPR_CAP = 1.5;
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const heatReadout = document.querySelector('[data-heat]');
const sparksReadout = document.querySelector('[data-sparks]');
const ctx = canvas.getContext('2d');

let seed = 7;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
let rs = 0x9e3779b9;
const fast = () => ((rs ^= rs << 13), (rs ^= rs >>> 17), (rs ^= rs << 5), (rs >>> 0) / 4294967296);

const hash = (x, y) => {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const noise = (x, y) => {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy);
  const b = hash(ix + 1, iy);
  const c = hash(ix, iy + 1);
  const d = hash(ix + 1, iy + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
const clamp = (value, low, high) => (value < low ? low : value > high ? high : value);
const smooth = (from, to, value) => {
  const t = clamp((value - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
};

// Palette: black, deep red, orange, yellow, white.
const palette = new Uint32Array(256);
const stops = [[0, 0, 0], [150, 20, 0], [240, 84, 10], [255, 184, 42], [255, 245, 212]];
for (let i = 0; i < 256; i++) {
  const at = (i / 255) * (stops.length - 1);
  const k = Math.min(stops.length - 2, Math.floor(at));
  const t = at - k;
  const mix = (c) => clamp(stops[k][c] + (stops[k + 1][c] - stops[k][c]) * t, 0, 255) | 0;
  palette[i] = (0xff000000 | (mix(2) << 16) | (mix(1) << 8) | mix(0)) >>> 0;
}

const fire = document.createElement('canvas');
const fireCtx = fire.getContext('2d');
let FW = 0;
let FH = 0;
let STRIDE = 0;
let heat;
let fireImage;
let frame32;
let centre = 0;
let spread = 1;

let W = 0;
let H = 0;
let unit = 1;
let dpr = 1;
const bed = document.createElement('canvas');
bed.width = 256;
bed.height = 128;
{
  const paint = bed.getContext('2d');
  const glow = paint.createRadialGradient(128, 64, 0, 128, 64, 124);
  glow.addColorStop(0, 'rgba(255, 170, 70, 0.95)');
  glow.addColorStop(0.45, 'rgba(255, 90, 14, 0.4)');
  glow.addColorStop(1, 'rgba(255, 60, 0, 0)');
  paint.fillStyle = glow;
  paint.fillRect(0, 0, 256, 128);
}

function layout() {
  W = hero.clientWidth;
  H = hero.clientHeight;
  unit = H / 720;
  dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  FW = BUFFER;
  FH = Math.round(clamp((BUFFER * H) / W, 90, 300));
  STRIDE = FW + 2; // a one-cell border absorbs the neighbours of the edge columns
  fire.width = FW;
  fire.height = FH;
  heat = new Uint8Array(FH * STRIDE + FW + 2);
  fireImage = fireCtx.createImageData(FW, FH);
  frame32 = new Uint32Array(fireImage.data.buffer);
  centre = FW * FUEL.x;
  spread = FW * FUEL.width;
  // Warm the hearth so the first frame already holds a developed fire.
  for (let i = 0; i < 160; i++) stoke(i / 60);
}

function stoke(time) {
  // Seed the bottom row where there is fuel; a slow wave makes the fire breathe.
  const bottom = (FH - 1) * STRIDE + 1;
  for (let x = 0; x < FW; x++) {
    const d = (x - centre) / spread;
    const fuel = Math.exp(-d * d) * (0.68 + 0.32 * noise(x * 0.05, time * FLICKER));
    heat[bottom + x] = fuel < 0.05 ? 0 : clamp(fuel * (205 + fast() * 50), 0, 255);
  }
  // Top-down, so every row is still read from the previous step: heat rises one row per step.
  for (let y = 1; y < FH; y++) {
    const row = y * STRIDE + 1;
    const below = row + STRIDE;
    const chill = COOLING * (1.5 - y / FH);
    for (let x = 0; x < FW; x++) {
      // Heat from three cells and the row directly beneath, less a random loss.
      const value = ((heat[below + x - 1] + heat[below + x] + heat[below + x + 1] + heat[below + x + (y < FH - 1 ? STRIDE : 0)]) * 0.2496 - fast() * chill) | 0;
      heat[row + x] = value < 0 ? 0 : value;
    }
  }
}

// Sparks: a fixed pool, dead sparks are reused.
const px = new Float32Array(SPARKS);
const py = new Float32Array(SPARKS);
const vx = new Float32Array(SPARKS);
const vy = new Float32Array(SPARKS);
const life = new Float32Array(SPARKS);
const span = new Float32Array(SPARKS);
const phase = new Float32Array(SPARKS);
let cursor = 0;
function release(count) {
  for (let i = 0; i < count; i++) {
    const at = cursor;
    cursor = (cursor + 1) % SPARKS;
    px[at] = FUEL.x * W + (random() + random() - 1) * spread * 1.6 * (W / FW);
    py[at] = H - random() * 14 * unit;
    vx[at] = (random() - 0.5) * 70 * unit;
    vy[at] = -(90 + random() * 230) * unit;
    span[at] = 1.1 + random() * 1.7;
    life[at] = span[at];
    phase[at] = random() * Math.PI * 2;
  }
}

const TINTS = [[255, 238, 186], [255, 166, 54], [226, 74, 18]];
const inks = TINTS.map((tint) => Array.from({ length: 4 }, (_, step) => `rgba(${tint[0]}, ${tint[1]}, ${tint[2]}, ${((step + 1) / 4) * 0.95})`));

function drawSparks(dt, time) {
  // Twelve buckets (three tints by four alphas) keep the whole pool to a dozen strokes.
  for (let bucket = 0; bucket < 12; bucket++) {
    const tint = (bucket / 4) | 0;
    const alphaStep = bucket % 4;
    ctx.beginPath();
    let drawn = false;
    for (let i = 0; i < SPARKS; i++) {
      if (life[i] <= 0) continue;
      const age = 1 - life[i] / span[i];
      const alpha = smooth(0, 0.08, age) * (1 - smooth(0.78, 1, age));
      if (((alpha * 3.999) | 0) !== alphaStep || (age < 0.3 ? 0 : age < 0.66 ? 1 : 2) !== tint) continue;
      ctx.moveTo(px[i] - vx[i] * 0.04, py[i] - vy[i] * 0.04);
      ctx.lineTo(px[i], py[i]);
      drawn = true;
    }
    if (drawn) {
      ctx.strokeStyle = inks[tint][alphaStep];
      ctx.stroke();
    }
  }

  let aloft = 0;
  for (let i = 0; i < SPARKS; i++) {
    if (life[i] <= 0) continue;
    const age = 1 - life[i] / span[i];
    // Sideways turbulence, a push upward, then a fall as the spark cools.
    vx[i] += (Math.sin(py[i] * 0.019 + time * 2.6 + phase[i]) * 170 - vx[i] * 1.2) * dt * unit;
    vy[i] += ((age > 0.72 ? 320 * ((age - 0.72) / 0.28) : -70) - vy[i] * 0.35) * dt * unit;
    px[i] += vx[i] * dt;
    py[i] += vy[i] * dt;
    life[i] -= dt;
    if (px[i] < -10 || px[i] > W + 10 || py[i] < -10) life[i] = 0;
    else aloft++;
  }
  sparksReadout.textContent = String(aloft);
}

let last = performance.now();
let pend = 0;
let clock = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const time = now / 1000;

  stoke(time);
  for (let y = 0; y < FH; y++) {
    const from = (y + 1) * STRIDE + 1;
    let at = y * FW;
    for (let x = 0; x < FW; x++) frame32[at++] = palette[heat[from + x]];
  }
  fireCtx.putImageData(fireImage, 0, 0);
  pend += dt * EMISSION;
  release(pend | 0);
  pend %= 1;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.82 + 0.18 * noise(3, time * 3.1);
  ctx.drawImage(bed, FUEL.x * W - 250 * unit, H - 118 * unit, 500 * unit, 150 * unit);
  ctx.globalAlpha = 1;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(fire, 0, 0, FW, FH, 0, 0, W, H);

  ctx.lineWidth = 1.7 * unit;
  ctx.lineCap = 'round';
  drawSparks(dt, time);

  if ((clock += dt) > 0.35) {
    clock = 0;
    heatReadout.textContent = `${(1240 + Math.round(noise(9, time * 1.7) * 60)).toLocaleString('en-US')} °C`;
  }
  requestAnimationFrame(frame);
}

layout();
new ResizeObserver(layout).observe(hero);
release(150);
requestAnimationFrame(frame);
