/**
 * Mosaic tiles. A print is cut into a grid of tiles that start in each other's places and fly
 * home in a wave with a small overshoot. The loop then holds, scatters the tiles outward and
 * fades the next print in as a shuffled mosaic before the wave runs again. Every tile is one
 * drawImage from the source print, so nothing is cut up in advance.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 16; // tiles across
const ROWS = 10; // tiles down
const ASSEMBLE = 2; // seconds from the first tile moving to the last tile landing
const FLIGHT = 0.9; // seconds a single tile spends in the air
const HOLD = 1.8; // seconds the finished picture rests
const SCATTER = 0.8; // seconds the tiles take to fly apart
const REVEAL = 0.8; // seconds the next shuffled mosaic takes to fade in
const THROW = [0.5, 1.1]; // how far a tile flies apart, as a share of the frame's diagonal
const DPR_CAP = 1.5;
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('.frame');
const canvas = document.querySelector('[data-canvas]');
const prints = [...document.querySelectorAll('[data-art]')];
const title = document.querySelector('[data-title]');
const counter = document.querySelector('[data-count]');
const ctx = canvas.getContext('2d');
await Promise.all(prints.map((print) => print.decode()));

const TITLES = ['Arcs', 'Overlaps', 'Dunes'];
const COUNT = COLS * ROWS;
const CYCLE = ASSEMBLE + HOLD + SCATTER + REVEAL;
const SCATTER_AT = ASSEMBLE + HOLD;
const REVEAL_AT = SCATTER_AT + SCATTER;

let seed = 41;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const clamp = (value) => (value < 0 ? 0 : value > 1 ? 1 : value);
const mix = (from, to, t) => from + (to - from) * t;
const overshoot = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
const easeOut = (t) => 1 - (1 - t) ** 3;
const easeIn = (t) => t ** 3;

// Per-tile data: which slot it starts in, when it joins the wave, where it flies apart to.
const slot = new Uint16Array(COUNT);
const delay = new Float32Array(COUNT);
const tilt = new Float32Array(COUNT);
const delayOut = new Float32Array(COUNT);
const angle = new Float32Array(COUNT);
const reach = new Float32Array(COUNT);
let reachBase = 1;

let current = -1;
let prepared = -2;
function prepare(episode) {
  current = (current + 1) % prints.length;
  prepared = episode;
  title.textContent = `No. 0${current + 1} — ${TITLES[current]}`;
  counter.textContent = `0${current + 1} / 0${prints.length}`;
  reachBase = Math.hypot(W, H);
  const waveX = random();
  const waveY = random();
  for (let i = 0; i < COUNT; i++) slot[i] = i;
  for (let i = COUNT - 1; i > 0; i--) {
    const j = (random() * (i + 1)) | 0;
    [slot[i], slot[j]] = [slot[j], slot[i]];
  }
  for (let i = 0; i < COUNT; i++) {
    const x = i % COLS;
    const y = (i / COLS) | 0;
    delay[i] = Math.hypot(x / COLS - waveX, y / ROWS - waveY) * ((ASSEMBLE - FLIGHT) / 0.95);
    tilt[i] = (random() - 0.5) * 0.5;
    delayOut[i] = random() * (SCATTER - 0.55);
    angle[i] = Math.atan2(y / ROWS - 0.5, x / COLS - 0.5) + (random() - 0.5) * 0.9;
    reach[i] = (THROW[0] + random() * (THROW[1] - THROW[0])) * reachBase;
  }
}

let W = 0;
let H = 0;
let dpr = 1;
let tileW = 0;
let tileH = 0;
const slotX = new Float32Array(COUNT);
const slotY = new Float32Array(COUNT);
function layout() {
  W = frame.clientWidth;
  H = frame.clientHeight;
  dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  tileW = W / COLS;
  tileH = H / ROWS;
  prepared = -2;
}

function tile(print, index, x, y, rotation, alpha, scale) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalAlpha = alpha;
  ctx.translate(x + tileW / 2, y + tileH / 2);
  if (rotation) ctx.rotate(rotation);
  if (scale !== 1) ctx.scale(scale, scale);
  const sourceW = print.naturalWidth / COLS;
  const sourceH = print.naturalHeight / ROWS;
  ctx.drawImage(print, (index % COLS) * sourceW, ((index / COLS) | 0) * sourceH, sourceW, sourceH, -tileW / 2, -tileH / 2, tileW + 0.6, tileH + 0.6);
}

function frameTick(now) {
  const time = (now - started) / 1000;
  const episode = Math.floor(time / CYCLE);
  const local = time - episode * CYCLE;
  // The next print's order is drawn up as it fades in, then reused by the following wave.
  if (local >= REVEAL_AT && prepared !== episode) {
    prepare(episode);
    for (let i = 0; i < COUNT; i++) {
      slotX[i] = (slot[i] % COLS) * tileW;
      slotY[i] = ((slot[i] / COLS) | 0) * tileH;
    }
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, W, H);
  const print = prints[current];
  if (local < ASSEMBLE) {
    for (let i = 0; i < COUNT; i++) {
      const p = clamp((local - delay[i]) / FLIGHT);
      if (p <= 0) {
        tile(print, i, slotX[i], slotY[i], tilt[i], 1, 1);
        continue;
      }
      const e = overshoot(p);
      tile(print, i, mix(slotX[i], (i % COLS) * tileW, e), mix(slotY[i], ((i / COLS) | 0) * tileH, e), tilt[i] * (1 - e), 1, 1);
    }
  } else if (local < SCATTER_AT) {
    for (let i = 0; i < COUNT; i++) tile(print, i, (i % COLS) * tileW, ((i / COLS) | 0) * tileH, 0, 1, 1);
  } else if (local < REVEAL_AT) {
    for (let i = 0; i < COUNT; i++) {
      const q = easeIn(clamp((local - SCATTER_AT - delayOut[i]) / 0.55));
      tile(print, i, (i % COLS) * tileW + Math.cos(angle[i]) * reach[i] * q, ((i / COLS) | 0) * tileH + Math.sin(angle[i]) * reach[i] * q, q * tilt[i] * 4, 1 - q, 1 - 0.35 * q);
    }
  } else {
    const r = easeOut(clamp((local - REVEAL_AT) / (REVEAL * 0.8)));
    for (let i = 0; i < COUNT; i++) tile(print, i, slotX[i], slotY[i], tilt[i], r, 1.05 - 0.05 * r);
  }
  requestAnimationFrame(frameTick);
}

layout();
prepare(-1);
for (let i = 0; i < COUNT; i++) {
  slotX[i] = (slot[i] % COLS) * tileW;
  slotY[i] = ((slot[i] / COLS) | 0) * tileH;
}
new ResizeObserver(layout).observe(frame);
const started = performance.now();
requestAnimationFrame(frameTick);
