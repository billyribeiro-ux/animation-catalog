/**
 * ASCII image renderer on a 2D canvas.
 *
 * Samples a source image into a compact grid and renders three tonal character layers row by
 * row (one fillText per row per band), keeping draw calls minimal while a travelling exposure
 * and contour wave continuously shifts character density across the picture.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-05.jpg';
const RAMP = ' .,:;-=+*#%@'; // sparse to dense glyph table
const ROWS = 46; // vertical character rows (columns adapt to fill width)
const WAVE_SPEED = 0.72; // cycles per second for the tonal sweep
const CONTRAST = 1.38; // tonal curve contrast boost
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const PALETTE = {
  bg: '#080c0b',
  shadow: '#2b5242',
  mid: '#87c9a6',
  bright: '#e8fff2',
};
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let cols = 120;
let lumaGrid = new Float32Array(cols * ROWS);
let rowShadow = new Array(cols);
let rowMid = new Array(cols);
let rowBright = new Array(cols);

let width = 1;
let height = 1;
let cellH = 14;
let fontSize = 14;
let sourceImg = null;
let ready = false;
let pointerX = 0.68;
let pointerY = 0.48;
const startAt = performance.now();

function sampleGrid() {
  if (!sourceImg) return;
  const off = document.createElement('canvas');
  off.width = cols;
  off.height = ROWS;
  const octx = off.getContext('2d');
  const scale = Math.max(cols / sourceImg.naturalWidth, ROWS / sourceImg.naturalHeight);
  const drawW = sourceImg.naturalWidth * scale;
  const drawH = sourceImg.naturalHeight * scale;
  octx.drawImage(sourceImg, (cols - drawW) * 0.5, (ROWS - drawH) * 0.5, drawW, drawH);

  const data = octx.getImageData(0, 0, cols, ROWS).data;
  lumaGrid = new Float32Array(cols * ROWS);
  rowShadow = new Array(cols);
  rowMid = new Array(cols);
  rowBright = new Array(cols);
  for (let i = 0; i < cols * ROWS; i++) {
    const p = i * 4;
    const raw = (data[p] * 0.299 + data[p + 1] * 0.587 + data[p + 2] * 0.114) / 255;
    lumaGrid[i] = Math.max(0, Math.min(1, (raw - 0.5) * CONTRAST + 0.5));
  }
  ready = true;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cellH = height / ROWS;
  fontSize = Math.max(10, Math.round(cellH * 1.06));
  ctx.font = `500 ${fontSize}px ${MONO}`;
  const charW = Math.max(4, ctx.measureText('0').width);
  const nextCols = Math.max(40, Math.ceil(width / charW) + 1);
  if (nextCols !== cols || !ready) {
    cols = nextCols;
    sampleGrid();
  }
}

function ingestImage(img) {
  sourceImg = img;
  sampleGrid();
  render(0.4);
}

function render(t) {
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, width, height);
  if (!ready) return;

  ctx.font = `500 ${fontSize}px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  const maxIdx = RAMP.length - 1;
  const phase = t * WAVE_SPEED * Math.PI * 2;
  const scanX = ((t * 0.42) % 1.4) - 0.2;

  for (let row = 0; row < ROWS; row++) {
    const ny = row / ROWS;
    const driftCol = Math.round(Math.sin(ny * 7.5 + phase) * 3.5);

    for (let col = 0; col < cols; col++) {
      const nx = col / cols;
      const sx = Math.max(0, Math.min(cols - 1, col + driftCol));
      const base = lumaGrid[row * cols + sx];

      const wave = 0.22 * Math.sin(nx * 9.0 - ny * 4.5 + phase);
      const sweep = Math.exp(-(((nx - scanX) / 0.16) ** 2)) * 0.34;
      const focus = Math.exp(-(((nx - pointerX) ** 2 + (ny - pointerY) ** 2) / 0.04)) * 0.24;
      const val = Math.max(0, Math.min(1, base + wave + sweep + focus));

      const ch = RAMP[Math.round(val * maxIdx)];
      if (val < 0.36) {
        rowShadow[col] = ch;
        rowMid[col] = ' ';
        rowBright[col] = ' ';
      } else if (val < 0.72) {
        rowShadow[col] = ' ';
        rowMid[col] = ch;
        rowBright[col] = ' ';
      } else {
        rowShadow[col] = ' ';
        rowMid[col] = ' ';
        rowBright[col] = ch;
      }
    }

    const y = row * cellH;
    ctx.fillStyle = PALETTE.shadow;
    ctx.fillText(rowShadow.join(''), 0, y);
    ctx.fillStyle = PALETTE.mid;
    ctx.fillText(rowMid.join(''), 0, y);
    ctx.fillStyle = PALETTE.bright;
    ctx.fillText(rowBright.join(''), 0, y);
  }
}

window.addEventListener('pointermove', (event) => {
  pointerX = event.clientX / Math.max(1, window.innerWidth);
  pointerY = event.clientY / Math.max(1, window.innerHeight);
});

new ResizeObserver(layout).observe(hero);
layout();

const img = new Image();
img.onload = () => ingestImage(img);
img.src = IMAGE_SRC;

function frame(now) {
  render((now - startAt) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
