/**
 * Image contours via marching squares.
 *
 * The source photograph is downsampled into a smoothed scalar luminance grid once on load.
 * Each frame evaluates contour thresholds drifting through that elevation field and traces
 * iso-lines directly onto a 2D canvas, highlighting index contours and an active elevation band.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/depth-color.jpg'; // photograph sampled for luminance topography
const GRID_COLS = 112; // horizontal cells in the scalar field
const GRID_ROWS = 64; // vertical cells in the scalar field
const SMOOTH_PASSES = 3; // box-blur passes applied to the luminance grid for fluid lines
const LEVELS = 14; // number of contour thresholds drawn simultaneously
const INDEX_EVERY = 3; // every Nth contour is emphasized as an index line
const DRIFT_SPEED = 0.55; // contour intervals drifted per second
const IMAGE_WASH = 0.18; // subtle opacity of the underlying source image wash
const STROKE_INK = '#1d1b18'; // hairline contour ink
const STROKE_INDEX = '#c74720'; // emphasized index contour ink
const STROKE_ACTIVE = '#e05a2b'; // sweeping highlight band ink
// ---------------------------------------------------------------------------------------------

// Standard 16-case marching squares edge pairs: 0=top, 1=right, 2=bottom, 3=left.
const MS_EDGES = [
  [],
  [3, 2],
  [2, 1],
  [3, 1],
  [0, 1],
  [0, 3, 2, 1],
  [0, 2],
  [0, 3],
  [0, 3],
  [0, 2],
  [0, 1, 3, 2],
  [0, 1],
  [3, 1],
  [2, 1],
  [3, 2],
  [],
];

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const bandEl = document.querySelector('[data-band]');
const phaseEl = document.querySelector('[data-phase]');
const intervalEl = document.querySelector('[data-interval]');
intervalEl.textContent = `${LEVELS} LEVELS`;

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const field = new Float32Array(GRID_COLS * GRID_ROWS);
const scratch = new Float32Array(GRID_COLS * GRID_ROWS);

// Offscreen canvas for sampling the image and painting its soft archival wash.
const sampleCanvas = document.createElement('canvas');
sampleCanvas.width = GRID_COLS;
sampleCanvas.height = GRID_ROWS;
const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });

let width = 1;
let height = 1;
let sourceImg = null;

function seedFallbackField() {
  for (let y = 0; y < GRID_ROWS; y++) {
    const ny = y / (GRID_ROWS - 1);
    for (let x = 0; x < GRID_COLS; x++) {
      const nx = x / (GRID_COLS - 1);
      const ridge1 = Math.exp(-(((nx - 0.62) ** 2) * 7 + ((ny - 0.44) ** 2) * 10));
      const ridge2 = 0.72 * Math.exp(-(((nx - 0.34) ** 2) * 11 + ((ny - 0.36) ** 2) * 9));
      const ridge3 = 0.6 * Math.exp(-(((nx - 0.78) ** 2) * 14 + ((ny - 0.68) ** 2) * 12));
      const slope = 0.18 * Math.sin(nx * 5.2 + ny * 3.1) + 0.16 * (1 - ny);
      field[y * GRID_COLS + x] = Math.max(0.02, Math.min(0.98, 0.12 + ridge1 * 0.72 + ridge2 * 0.52 + ridge3 * 0.45 + slope));
    }
  }
}

function buildFieldFromImage(img) {
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const gridRatio = GRID_COLS / GRID_ROWS;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (imgRatio > gridRatio) {
    sw = sh * gridRatio;
    sx = (img.naturalWidth - sw) * 0.5;
  } else {
    sh = sw / gridRatio;
    sy = (img.naturalHeight - sh) * 0.5;
  }
  sampleCtx.drawImage(img, sx, sy, sw, sh, 0, 0, GRID_COLS, GRID_ROWS);
  const { data } = sampleCtx.getImageData(0, 0, GRID_COLS, GRID_ROWS);
  let minVal = 1;
  let maxVal = 0;
  for (let i = 0; i < GRID_COLS * GRID_ROWS; i++) {
    const o = i * 4;
    const lum = (0.299 * data[o] + 0.587 * data[o + 1] + 0.114 * data[o + 2]) / 255;
    field[i] = lum;
    if (lum < minVal) minVal = lum;
    if (lum > maxVal) maxVal = lum;
  }
  const span = Math.max(0.001, maxVal - minVal);
  for (let i = 0; i < field.length; i++) {
    field[i] = (field[i] - minVal) / span;
  }

  for (let pass = 0; pass < SMOOTH_PASSES; pass++) {
    for (let y = 0; y < GRID_ROWS; y++) {
      const row = y * GRID_COLS;
      for (let x = 0; x < GRID_COLS; x++) {
        const xm = x > 0 ? x - 1 : 0;
        const xp = x < GRID_COLS - 1 ? x + 1 : GRID_COLS - 1;
        scratch[row + x] = (field[row + xm] + field[row + x] * 2 + field[row + xp]) * 0.25;
      }
    }
    for (let y = 0; y < GRID_ROWS; y++) {
      const ym = y > 0 ? y - 1 : 0;
      const yp = y < GRID_ROWS - 1 ? y + 1 : GRID_ROWS - 1;
      for (let x = 0; x < GRID_COLS; x++) {
        field[y * GRID_COLS + x] = (scratch[ym * GRID_COLS + x] + scratch[y * GRID_COLS + x] * 2 + scratch[yp * GRID_COLS + x]) * 0.25;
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
}

function edgePoint(edge, cx, cy, v0, v1, v2, v3, level, cellW, cellH, out) {
  let t = 0.5;
  if (edge === 0) {
    t = Math.abs(v1 - v0) > 1e-5 ? (level - v0) / (v1 - v0) : 0.5;
    out[0] = (cx + t) * cellW;
    out[1] = cy * cellH;
  } else if (edge === 1) {
    t = Math.abs(v2 - v1) > 1e-5 ? (level - v1) / (v2 - v1) : 0.5;
    out[0] = (cx + 1) * cellW;
    out[1] = (cy + t) * cellH;
  } else if (edge === 2) {
    t = Math.abs(v2 - v3) > 1e-5 ? (level - v3) / (v2 - v3) : 0.5;
    out[0] = (cx + t) * cellW;
    out[1] = (cy + 1) * cellH;
  } else {
    t = Math.abs(v3 - v0) > 1e-5 ? (level - v0) / (v3 - v0) : 0.5;
    out[0] = cx * cellW;
    out[1] = (cy + t) * cellH;
  }
}

const ptA = [0, 0];
const ptB = [0, 0];

function drawWash() {
  if (!sourceImg) return;
  const imgRatio = sourceImg.naturalWidth / sourceImg.naturalHeight;
  const viewRatio = width / height;
  let sx = 0;
  let sy = 0;
  let sw = sourceImg.naturalWidth;
  let sh = sourceImg.naturalHeight;
  if (imgRatio > viewRatio) {
    sw = sh * viewRatio;
    sx = (sourceImg.naturalWidth - sw) * 0.5;
  } else {
    sh = sw / viewRatio;
    sy = (sourceImg.naturalHeight - sh) * 0.5;
  }
  ctx.save();
  ctx.globalAlpha = IMAGE_WASH;
  ctx.drawImage(sourceImg, sx, sy, sw, sh, 0, 0, width, height);
  ctx.restore();
}

function render(now) {
  ctx.fillStyle = '#f3efe6';
  ctx.fillRect(0, 0, width, height);
  drawWash();

  // Subtle cartographic coordinate grid.
  ctx.strokeStyle = 'rgba(25, 23, 20, 0.055)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  const gridStep = Math.max(72, Math.round(width / 12));
  for (let gx = gridStep; gx < width; gx += gridStep) {
    ctx.moveTo(gx + 0.5, 0);
    ctx.lineTo(gx + 0.5, height);
  }
  for (let gy = gridStep; gy < height; gy += gridStep) {
    ctx.moveTo(0, gy + 0.5);
    ctx.lineTo(width, gy + 0.5);
  }
  ctx.stroke();

  const phase = (now * DRIFT_SPEED) % 1;
  const activeLevel = 0.14 + 0.72 * (0.5 + 0.5 * Math.sin(now * 0.95));
  const cellW = width / (GRID_COLS - 1);
  const cellH = height / (GRID_ROWS - 1);

  for (let k = 0; k < LEVELS; k++) {
    const level = (k + phase) / LEVELS;
    if (level <= 0.03 || level >= 0.97) continue;

    const distToBand = Math.abs(level - activeLevel);
    const isBand = distToBand < 0.055;
    const isIndex = k % INDEX_EVERY === 0;

    ctx.beginPath();
    for (let y = 0; y < GRID_ROWS - 1; y++) {
      const row0 = y * GRID_COLS;
      const row1 = row0 + GRID_COLS;
      for (let x = 0; x < GRID_COLS - 1; x++) {
        const v0 = field[row0 + x];
        const v1 = field[row0 + x + 1];
        const v2 = field[row1 + x + 1];
        const v3 = field[row1 + x];
        const code =
          (v0 >= level ? 8 : 0) |
          (v1 >= level ? 4 : 0) |
          (v2 >= level ? 2 : 0) |
          (v3 >= level ? 1 : 0);
        if (code === 0 || code === 15) continue;
        const edges = MS_EDGES[code];
        for (let e = 0; e < edges.length; e += 2) {
          edgePoint(edges[e], x, y, v0, v1, v2, v3, level, cellW, cellH, ptA);
          edgePoint(edges[e + 1], x, y, v0, v1, v2, v3, level, cellW, cellH, ptB);
          ctx.moveTo(ptA[0], ptA[1]);
          ctx.lineTo(ptB[0], ptB[1]);
        }
      }
    }

    if (isBand) {
      ctx.strokeStyle = STROKE_ACTIVE;
      ctx.lineWidth = 2.6;
      ctx.globalAlpha = 0.96;
    } else if (isIndex) {
      ctx.strokeStyle = STROKE_INDEX;
      ctx.lineWidth = 1.65;
      ctx.globalAlpha = 0.85;
    } else {
      ctx.strokeStyle = STROKE_INK;
      ctx.lineWidth = 0.95;
      ctx.globalAlpha = 0.42 + 0.34 * Math.sin(level * Math.PI);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  bandEl.textContent = `ELEV ${activeLevel.toFixed(2)}`;
  phaseEl.textContent = phase.toFixed(2);
}

seedFallbackField();
layout();
new ResizeObserver(layout).observe(hero);

const img = new Image();
img.src = IMAGE_SRC;
img.onload = () => {
  sourceImg = img;
  buildFieldFromImage(img);
};

function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
