/**
 * ASCII luminance resolve.
 *
 * Pre-samples the photograph into a fixed monospace luminance grid once on load. As scroll
 * advances, each cell transitions across a staggered diagonal frontier from crisp monochrome
 * ASCII characters through color-tinted glyphs into the full-resolution bitmap.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 88; // horizontal character cells across the plate
const RAMP = ' .:-=+*#%@'; // luminance character ramp from shadow to highlight
const FRONTIER_WIDTH = 0.24; // normalized width of the colored-ASCII blend band
const SCRUB = 0.7; // seconds the resolve lags behind scroll
const IMAGE_SRC = '/assets/abstract-02.jpg';
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-frame]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const fillEl = document.querySelector('[data-fill]');
const pctEl = document.querySelector('[data-pct]');
const modeEl = document.querySelector('[data-mode]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const driver = { progress: 0 };

let width = 1;
let height = 1;
let rows = 48;
let cells = [];
let img = null;
let drawRect = { sx: 0, sy: 0, sw: 1, sh: 1 };

function computeCoverCrop(imgW, imgH, boxW, boxH) {
  const imgRatio = imgW / imgH;
  const boxRatio = boxW / boxH;
  if (imgRatio > boxRatio) {
    const sw = imgH * boxRatio;
    return { sx: (imgW - sw) * 0.5, sy: 0, sw, sh: imgH };
  }
  const sh = imgW / boxRatio;
  return { sx: 0, sy: (imgH - sh) * 0.5, sw: imgW, sh };
}

function sampleImage() {
  if (!img || !img.naturalWidth) return;
  const cellW = width / COLS;
  rows = Math.max(20, Math.round(height / (cellW * 1.38)));
  drawRect = computeCoverCrop(img.naturalWidth, img.naturalHeight, width, height);

  const off = document.createElement('canvas');
  off.width = COLS;
  off.height = rows;
  const octx = off.getContext('2d', { willReadFrequently: true });
  octx.drawImage(img, drawRect.sx, drawRect.sy, drawRect.sw, drawRect.sh, 0, 0, COLS, rows);
  const { data } = octx.getImageData(0, 0, COLS, rows);

  cells = new Array(COLS * rows);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < COLS; c++) {
      const idx = (r * COLS + c) * 4;
      const red = data[idx];
      const green = data[idx + 1];
      const blue = data[idx + 2];
      const lum = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
      const rampIdx = Math.min(RAMP.length - 1, Math.floor(lum * RAMP.length));
      // Deterministic diagonal threshold with subtle hash jitter per cell.
      const diag = (c / COLS) * 0.68 + (r / rows) * 0.32;
      const jitter = (((c * 73 + r * 151) % 29) / 29 - 0.5) * 0.08;
      cells[r * COLS + c] = {
        c,
        r,
        char: RAMP[rampIdx],
        lum,
        red,
        green,
        blue,
        threshold: Math.max(0, Math.min(1, diag + jitter)),
      };
    }
  }
}

function render(progress) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#060709';
  ctx.fillRect(0, 0, width, height);

  const pct = Math.round(progress * 100);
  pctEl.textContent = `${String(pct).padStart(3, '0')}%`;
  gsap.set(fillEl, { scaleX: progress });
  modeEl.textContent =
    pct < 8
      ? 'MODE · ASCII LUMINANCE'
      : pct > 94
        ? 'MODE · FULL-COLOR BITMAP'
        : 'MODE · FRONTIER RESOLVE';

  if (!img || !cells.length) return;

  if (progress >= 0.995) {
    ctx.drawImage(img, drawRect.sx, drawRect.sy, drawRect.sw, drawRect.sh, 0, 0, width, height);
    return;
  }

  const cellW = width / COLS;
  const cellH = height / rows;
  const fontSize = Math.max(8, Math.round(cellH * 0.92));

  // Sweep coordinate extends past [0, 1] so all cells begin pure ASCII and finish pure bitmap.
  const sweep = progress * (1 + FRONTIER_WIDTH * 2) - FRONTIER_WIDTH;

  // 1. Draw the crisp full-color bitmap clipped to cells that have crossed the resolve frontier.
  if (progress > 0.01) {
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i];
      if (sweep - cell.threshold > FRONTIER_WIDTH * 0.55) {
        ctx.rect(cell.c * cellW, cell.r * cellH, cellW + 0.6, cellH + 0.6);
      }
    }
    ctx.clip();
    ctx.drawImage(img, drawRect.sx, drawRect.sy, drawRect.sw, drawRect.sh, 0, 0, width, height);
    ctx.restore();
  }

  // 2. Draw ASCII characters for unresolved cells and color-blooming transition glyphs.
  ctx.font = `600 ${fontSize}px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    const delta = sweep - cell.threshold;
    if (delta > FRONTIER_WIDTH * 0.55) continue;

    const cx = (cell.c + 0.5) * cellW;
    const cy = (cell.r + 0.5) * cellH;

    if (delta > -FRONTIER_WIDTH * 0.65) {
      // Active resolve edge: soft color plate behind vivid color-tinted ASCII glyph.
      const blend = Math.max(0, Math.min(1, (delta + FRONTIER_WIDTH * 0.65) / (FRONTIER_WIDTH * 1.2)));
      ctx.fillStyle = `rgba(${cell.red}, ${cell.green}, ${cell.blue}, ${(blend * 0.55).toFixed(2)})`;
      ctx.fillRect(cell.c * cellW, cell.r * cellH, cellW + 0.4, cellH + 0.4);
      const rCol = Math.round(238 + (cell.red - 238) * blend);
      const gCol = Math.round(226 + (cell.green - 226) * blend);
      const bCol = Math.round(200 + (cell.blue - 200) * blend);
      ctx.fillStyle = `rgb(${rCol}, ${gCol}, ${bCol})`;
      ctx.fillText(cell.char, cx, cy);
    } else {
      // Pure ASCII luminance field tinted in warm ivory/amber by brightness.
      const boost = Math.pow(cell.lum, 0.85);
      const rCol = Math.round(62 + boost * 190);
      const gCol = Math.round(58 + boost * 172);
      const bCol = Math.round(54 + boost * 134);
      ctx.fillStyle = `rgb(${rCol}, ${gCol}, ${bCol})`;
      ctx.fillText(cell.char, cx, cy);
    }
  }
}

function resize() {
  width = Math.max(1, frame.clientWidth);
  height = Math.max(1, frame.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  sampleImage();
  render(driver.progress);
}

const loader = new Image();
loader.onload = () => {
  img = loader;
  resize();
};
loader.src = IMAGE_SRC;

const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

tl.to(driver, {
  progress: 1,
  onUpdate: () => render(driver.progress),
});

new ResizeObserver(resize).observe(frame);
resize();
