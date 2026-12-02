/**
 * Cross-stitch embroidery renderer on 2D canvas.
 *
 * Pre-renders a woven Aida linen fabric grid and pre-bakes realistic two-strand cotton floss
 * sprites (both half-stitch `/` and completed cross-stitch `X`) for a curated embroidery
 * palette. Newly stitched cells stamp incrementally onto an offscreen tapestry canvas so
 * software rendering stays fast while a moving tapestry needle and thread mark the frontier.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-07.jpg'; // source artwork sampled onto the Aida grid
const STITCH_SIZE = 16; // px per square Aida cell at 1280x720
const STITCH_DURATION = 4.2; // seconds to embroider the full canvas
const HOLD_DURATION = 2.4; // seconds to hold the completed sampler
const WARMUP = 0.5; // seconds already stitched when the page opens
const HALF_BAND = 0.13; // width of the half-stitch `/` frontier ahead of completed `X` stitches
const FLOSS_PALETTE = [
  [184, 52, 42],   // madder red
  [217, 102, 54],  // burnt terracotta
  [226, 166, 56],  // marigold ochre
  [239, 206, 104], // pale butter
  [92, 134, 88],   // sage moss
  [44, 88, 66],    // deep pine
  [54, 128, 132],  // antique teal
  [46, 86, 146],   // indigo blue
  [88, 138, 186],  // cornflower
  [124, 72, 118],  // mulberry plum
  [196, 122, 138], // dusty rose
  [146, 94, 62],   // chestnut
  [66, 54, 48],    // espresso charcoal
  [28, 28, 34],    // ink black
  [236, 228, 210], // unbleached ecru
  [208, 196, 174], // warm taupe
];
// ---------------------------------------------------------------------------------------------

const LOOP = STITCH_DURATION + HOLD_DURATION;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d', { alpha: false });
const stitchesOut = document.querySelector('[data-stitches]');

const sampleCanvas = document.createElement('canvas');
const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });
const fabricCanvas = document.createElement('canvas');
const fabricCtx = fabricCanvas.getContext('2d');
const stitchCanvas = document.createElement('canvas');
const stitchCtx = stitchCanvas.getContext('2d');

const img = new Image();
img.decoding = 'async';
img.src = IMAGE_SRC;

let width = 1;
let height = 1;
let cell = STITCH_SIZE;
let cols = 1;
let rows = 1;
let offsetX = 0;
let offsetY = 0;
let cellColors = new Uint8Array(0);
let cellOrder = new Float32Array(0);
let cellState = new Uint8Array(0); // 0 = guide, 1 = half `/`, 2 = full `X`
let halfSprites = [];
let fullSprites = [];
let guideSprites = [];
let completedCount = 0;
let lastProgress = -1;
let ready = false;
let startMs = performance.now();

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const rgb = (r, g, b) => `rgb(${clamp(Math.round(r), 0, 255)},${clamp(Math.round(g), 0, 255)},${clamp(Math.round(b), 0, 255)})`;

function nearestFloss(r, g, b) {
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < FLOSS_PALETTE.length; i++) {
    const p = FLOSS_PALETTE[i];
    const dr = r - p[0];
    const dg = g - p[1];
    const db = b - p[2];
    const d = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  return best;
}

function drawThreadStroke(g2, x1, y1, x2, y2, r, g, b, thickness) {
  g2.lineCap = 'round';
  g2.strokeStyle = 'rgba(32, 22, 14, 0.28)';
  g2.lineWidth = thickness + 0.9;
  g2.beginPath();
  g2.moveTo(x1 + 0.8, y1 + 1.1);
  g2.lineTo(x2 + 0.8, y2 + 1.1);
  g2.stroke();

  g2.strokeStyle = rgb(r * 0.72, g * 0.72, b * 0.72);
  g2.lineWidth = thickness + 0.35;
  g2.beginPath();
  g2.moveTo(x1, y1);
  g2.lineTo(x2, y2);
  g2.stroke();

  g2.strokeStyle = rgb(r, g, b);
  g2.lineWidth = thickness * 0.78;
  g2.beginPath();
  g2.moveTo(x1, y1);
  g2.lineTo(x2, y2);
  g2.stroke();

  g2.strokeStyle = rgb(r + 44, g + 44, b + 44);
  g2.lineWidth = Math.max(0.85, thickness * 0.28);
  g2.beginPath();
  g2.moveTo(x1 + (x2 - x1) * 0.14, y1 + (y2 - y1) * 0.14);
  g2.lineTo(x1 + (x2 - x1) * 0.86, y1 + (y2 - y1) * 0.86);
  g2.stroke();
}

function bakeFlossSprites() {
  const pad = Math.max(2, cell * 0.14);
  const thickness = Math.max(2.6, cell * 0.24);

  halfSprites = [];
  fullSprites = [];
  guideSprites = [];

  for (let i = 0; i < FLOSS_PALETTE.length; i++) {
    const [r, g, b] = FLOSS_PALETTE[i];

    const gc = document.createElement('canvas');
    gc.width = cell;
    gc.height = cell;
    const gg = gc.getContext('2d');
    gg.fillStyle = `rgba(${r},${g},${b},0.22)`;
    gg.fillRect(cell * 0.36, cell * 0.36, cell * 0.28, cell * 0.28);
    guideSprites.push(gc);

    const hc = document.createElement('canvas');
    hc.width = cell;
    hc.height = cell;
    const hg = hc.getContext('2d');
    drawThreadStroke(hg, pad, cell - pad, cell - pad, pad, r * 0.92, g * 0.92, b * 0.92, thickness);
    halfSprites.push(hc);

    const fc = document.createElement('canvas');
    fc.width = cell;
    fc.height = cell;
    const fg = fc.getContext('2d');
    drawThreadStroke(fg, pad, cell - pad, cell - pad, pad, r * 0.88, g * 0.88, b * 0.88, thickness);
    drawThreadStroke(fg, pad, pad, cell - pad, cell - pad, r * 1.04, g * 1.04, b * 1.04, thickness);
    fullSprites.push(fc);
  }
}

function bakeFabric() {
  fabricCanvas.width = width;
  fabricCanvas.height = height;
  const g = fabricCtx;
  g.fillStyle = '#ece4d4';
  g.fillRect(0, 0, width, height);

  for (let y = 0; y <= rows; y++) {
    const py = offsetY + y * cell;
    g.fillStyle = 'rgba(130, 114, 92, 0.13)';
    g.fillRect(0, py - 1, width, 2);
    g.fillStyle = 'rgba(255, 252, 245, 0.45)';
    g.fillRect(0, py + 1, width, 1);
  }
  for (let x = 0; x <= cols; x++) {
    const px = offsetX + x * cell;
    g.fillStyle = 'rgba(130, 114, 92, 0.13)';
    g.fillRect(px - 1, 0, 2, height);
    g.fillStyle = 'rgba(255, 252, 245, 0.42)';
    g.fillRect(px + 1, 0, 1, height);
  }

  g.fillStyle = 'rgba(72, 58, 42, 0.36)';
  for (let y = 0; y <= rows; y++) {
    const py = offsetY + y * cell;
    for (let x = 0; x <= cols; x++) {
      const px = offsetX + x * cell;
      g.fillRect(px - 1, py - 1, 2, 2);
    }
  }
}

function resetStitchLayer() {
  stitchCanvas.width = width;
  stitchCanvas.height = height;
  stitchCtx.drawImage(fabricCanvas, 0, 0);
  for (let y = 0; y < rows; y++) {
    const py = offsetY + y * cell;
    const rowOff = y * cols;
    for (let x = 0; x < cols; x++) {
      const i = rowOff + x;
      stitchCtx.drawImage(guideSprites[cellColors[i]], offsetX + x * cell, py);
    }
  }
  cellState.fill(0);
  completedCount = 0;
  lastProgress = -1;
}

function sampleSampler() {
  if (!img.naturalWidth || !img.naturalHeight) return;
  sampleCanvas.width = cols;
  sampleCanvas.height = rows;

  const imgRatio = img.naturalWidth / img.naturalHeight;
  const gridRatio = cols / rows;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (imgRatio > gridRatio) {
    sw = img.naturalHeight * gridRatio;
    sx = (img.naturalWidth - sw) * 0.5;
  } else {
    sh = img.naturalWidth / gridRatio;
    sy = (img.naturalHeight - sh) * 0.5;
  }
  sampleCtx.drawImage(img, sx, sy, sw, sh, 0, 0, cols, rows);
  const data = sampleCtx.getImageData(0, 0, cols, rows).data;

  const total = cols * rows;
  cellColors = new Uint8Array(total);
  cellOrder = new Float32Array(total);
  cellState = new Uint8Array(total);

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const i = y * cols + x;
      const off = i << 2;
      cellColors[i] = nearestFloss(data[off], data[off + 1], data[off + 2]);
      const nx = x / Math.max(1, cols - 1);
      const ny = y / Math.max(1, rows - 1);
      const wave = Math.sin(ny * Math.PI * 3) * 0.04;
      cellOrder[i] = clamp(nx * 0.74 + ny * 0.26 + wave, 0, 1);
    }
  }
  resetStitchLayer();
  ready = true;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  cell = Math.max(12, Math.round(STITCH_SIZE * Math.min(width / 1280, height / 720)));
  cols = Math.ceil(width / cell);
  rows = Math.ceil(height / cell);
  offsetX = Math.floor((width - cols * cell) * 0.5);
  offsetY = Math.floor((height - rows * cell) * 0.5);

  bakeFlossSprites();
  bakeFabric();
  if (img.naturalWidth) {
    sampleSampler();
    render((performance.now() - startMs) / 1000);
  }
}

function render(now) {
  if (!ready) {
    ctx.drawImage(fabricCanvas, 0, 0);
    return;
  }

  const t = (now + WARMUP) % LOOP;
  const progress = Math.min(1 + HALF_BAND, (t / STITCH_DURATION) * (1 + HALF_BAND));
  const total = cols * rows;

  if (progress < lastProgress) {
    resetStitchLayer();
  }
  lastProgress = progress;

  let needleX = -1;
  let needleY = -1;
  let needleColor = FLOSS_PALETTE[0];
  const focusRow = Math.floor(rows * 0.44);

  for (let y = 0; y < rows; y++) {
    const py = offsetY + y * cell;
    const rowOff = y * cols;
    for (let x = 0; x < cols; x++) {
      const i = rowOff + x;
      const ord = cellOrder[i];
      const desired = progress >= ord + HALF_BAND ? 2 : progress >= ord ? 1 : 0;
      const cur = cellState[i];

      if (desired > cur) {
        const px = offsetX + x * cell;
        const colorIdx = cellColors[i];
        stitchCtx.drawImage(fabricCanvas, px, py, cell, cell, px, py, cell, cell);
        stitchCtx.drawImage(desired === 2 ? fullSprites[colorIdx] : halfSprites[colorIdx], px, py);
        if (desired === 2) completedCount++;
        cellState[i] = desired;
      }

      if (desired === 1 && Math.abs(y - focusRow) <= 1) {
        needleX = offsetX + x * cell + cell * 0.5;
        needleY = py + cell * 0.5;
        needleColor = FLOSS_PALETTE[cellColors[i]];
      }
    }
  }

  ctx.drawImage(stitchCanvas, 0, 0);

  if (needleX > 0 && progress < 1 + HALF_BAND * 0.85) {
    const bob = Math.sin(now * 8) * 4;
    const tipX = needleX;
    const tipY = needleY;
    const eyeX = tipX + 58;
    const eyeY = tipY - 46 + bob;

    ctx.strokeStyle = rgb(needleColor[0], needleColor[1], needleColor[2]);
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(eyeX, eyeY);
    ctx.bezierCurveTo(eyeX + 52, eyeY - 14, eyeX + 30, eyeY + 64, eyeX + 94, eyeY + 46);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(28, 20, 12, 0.28)';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(tipX + 5, tipY + 8);
    ctx.lineTo(eyeX + 7, eyeY + 10);
    ctx.stroke();

    ctx.strokeStyle = '#adb7c2';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(eyeX, eyeY);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(tipX + 8, tipY - 6);
    ctx.lineTo(eyeX - 5, eyeY + 4);
    ctx.stroke();
  }

  stitchesOut.textContent = `${String(completedCount).padStart(4, '0')} / ${String(total).padStart(4, '0')}`;
}

img.addEventListener('load', () => {
  startMs = performance.now();
  sampleSampler();
  render(0);
});
if (img.complete && img.naturalWidth) {
  sampleSampler();
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  render((now - startMs) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
