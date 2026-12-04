/**
 * Pixel melt. The picture sits on a hidden source canvas; bright columns are scheduled in
 * waves (spawn times and rates are driven by wall-clock timestamps, so the melt keeps its
 * choreography even when software rendering runs at a few frames per second). Each drip
 * stretches the pixel colour at its head downward a little further every frame, leaving a
 * permanent smear, with a hot glint at the leading edge. New columns keep striking forever,
 * so the pane slowly dissolves.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE = '/assets/abstract-06.jpg';
const COLUMN = 2; // px width of a melting column
const WAVES = [
  { at: 0.35, count: 46 },
  { at: 1.15, count: 42 },
  { at: 2.2, count: 40 },
];
const AMBIENT_EVERY = 0.85; // seconds between ambient strikes after the waves
const AMBIENT_COUNT = 3; // columns struck per ambient tick
const MAX_ACTIVE = 240; // drips melting at once
const SPEED_BASE = 30; // slowest run speed, px/s
const SPEED_LIGHT = 115; // extra speed granted by a fully bright column
const RUN_MIN = 0.3; // shortest run, as a fraction of the pane height
const RUN_VAR = 0.55; // extra random run length fraction
const DT_CAP = 0.2; // longest step a single frame may integrate
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const countOut = document.querySelector('[data-count]');
const runoffOut = document.querySelector('[data-runoff]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 0;
let height = 0;
let src = null;
let srcCtx = null;
let cols = 0;
let colBright = null;
let drips = [];
let waveIdx = 0;
let lastAmbient = 0;
let startAt = 0;
let runoffMax = 0;

let seed = 90210;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function drawCover(context, img, w, h) {
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  context.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

function pickColumn() {
  // Weighted by brightness so the highlights strike first, with a floor of pure chance.
  for (let tries = 0; tries < 12; tries++) {
    const c = (rand() * cols) | 0;
    if (rand() < colBright[c] * colBright[c] + 0.04) return c;
  }
  return (rand() * cols) | 0;
}

function strike(now) {
  if (drips.length >= MAX_ACTIVE) return;
  const c = pickColumn();
  const b = colBright[c];
  const x = c * COLUMN;
  drips.push({
    x,
    col: c,
    b,
    head: 2 + rand() * height * 0.12,
    speed: (SPEED_BASE + b * SPEED_LIGHT + rand() * 40) * (0.8 + rand() * 0.4),
    maxLen: height * (RUN_MIN + rand() * RUN_VAR),
  });
  const drip = drips[drips.length - 1];
  drip.stop = drip.head + drip.maxLen;
  if (drip.stop > height) drip.stop = height + 4;
  countOut.textContent = String(drips.length);
}

function build() {
  width = Math.max(2, canvas.clientWidth);
  height = Math.max(2, canvas.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cols = Math.ceil(width / COLUMN);

  src = document.createElement('canvas');
  src.width = canvas.width;
  src.height = canvas.height;
  srcCtx = src.getContext('2d');
  drawCover(srcCtx, img, width, height);
  const data = srcCtx.getImageData(0, 0, canvas.width, canvas.height).data;
  colBright = new Float32Array(cols);
  for (let c = 0; c < cols; c++) {
    const x = Math.min(canvas.width - 1, (c * COLUMN + 1) * DPR);
    let sum = 0;
    let n = 0;
    for (let y = 0; y < canvas.height; y += Math.max(4, Math.round(6 * DPR))) {
      const k = ((y | 0) * canvas.width + (x | 0)) * 4;
      sum += (0.299 * data[k] + 0.587 * data[k + 1] + 0.114 * data[k + 2]) / 255;
      n++;
    }
    colBright[c] = n ? sum / n : 0;
  }

  // The pane starts as the untouched photograph; drips smear it in place.
  ctx.drawImage(src, 0, 0, width, height);
  drips = [];
  waveIdx = 0;
  lastAmbient = 0;
  runoffMax = 0;
  startAt = performance.now() / 1000;
  seed = 90210;
}

let lastNow = 0;

function render(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.max(0, Math.min(DT_CAP, now - lastNow));
  lastNow = now;
  const t = now - startAt;

  // Waves and ambient strikes are driven by timestamps, not frame counts.
  while (waveIdx < WAVES.length && t >= WAVES[waveIdx].at) {
    for (let i = 0; i < WAVES[waveIdx].count; i++) strike(now);
    waveIdx++;
  }
  if (t - lastAmbient >= AMBIENT_EVERY) {
    lastAmbient = t;
    for (let i = 0; i < AMBIENT_COUNT; i++) strike(now);
  }

  let melted = 0;
  for (let i = drips.length - 1; i >= 0; i--) {
    const d = drips[i];
    const y0 = d.head;
    d.head = Math.min(d.stop, d.head + d.speed * dt);
    const y1 = Math.max(y0 + 1, d.head);
    const sampleY = Math.min(height - 1, y0 - 1);
    // Stretch the colour currently at the head downward — the smear grows in place.
    ctx.drawImage(
      src,
      d.x * COLUMN * DPR, sampleY * DPR, COLUMN * DPR, 1,
      d.x * COLUMN, y0, COLUMN, y1 - y0 + 1
    );
    // Hot glint at the leading edge.
    ctx.fillStyle = `rgba(255, 214, 170, ${0.14 + 0.3 * d.b})`;
    ctx.fillRect(d.x * COLUMN, y1 - 1, COLUMN, 1);
    melted = Math.max(melted, d.head - 2);
    if (d.head >= d.stop) drips.splice(i, 1);
  }
  runoffMax = Math.max(runoffMax, melted);
  runoffOut.textContent = `${Math.min(100, Math.round((runoffMax / height) * 100))}%`;
}

const img = new Image();
img.onload = () => {
  build();
  render(performance.now());
  const loop = (now) => {
    render(now);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
};
img.src = IMAGE;

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (img.complete && img.naturalWidth) build();
  }, 220);
});
