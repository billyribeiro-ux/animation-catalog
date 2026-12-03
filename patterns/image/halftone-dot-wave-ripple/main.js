/**
 * Halftone dot wave ripple on 2D canvas.
 *
 * The photograph is sampled once into a luminance and color grid. Scroll progress sweeps a
 * diagonal Gaussian wave across the plate: inside the wave band, continuous photographic tone
 * breaks into scaled ink halftone dots over warm stock; once the crest passes, the image
 * settles back crisp.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the wave lags behind scroll
const GRID_COLS = 64; // halftone columns across the plate (keeps draw count modest)
const WAVE_WIDTH = 0.24; // normalized diagonal half-width of the halftone ripple band
const MAX_DOT_SCALE = 0.62; // peak halftone dot radius as a fraction of cell size
const PAPER_COLOR = '#f0e8d8'; // stock color exposed behind the halftone dots
const IMAGE_SRC = '/assets/abstract-05.jpg';
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-frame]');
const canvas = document.querySelector('[data-canvas]');
const readout = document.querySelector('[data-readout]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const state = { progress: 0 };
const img = new Image();
img.src = IMAGE_SRC;

let width = 1;
let height = 1;
let cols = GRID_COLS;
let rows = 40;
let cells = null; // Float32Array storing [r, g, b, luma] per grid cell

function sampleImage() {
  if (!img.complete || !img.naturalWidth) return;
  cols = GRID_COLS;
  rows = Math.max(12, Math.round((GRID_COLS * height) / Math.max(1, width)));
  const off = document.createElement('canvas');
  off.width = cols;
  off.height = rows;
  const octx = off.getContext('2d', { willReadFrequently: true });

  // Cover-fit source photo into the sample grid.
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const boxRatio = cols / rows;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (imgRatio > boxRatio) {
    sw = img.naturalHeight * boxRatio;
    sx = (img.naturalWidth - sw) * 0.5;
  } else {
    sh = img.naturalWidth / boxRatio;
    sy = (img.naturalHeight - sh) * 0.5;
  }
  octx.drawImage(img, sx, sy, sw, sh, 0, 0, cols, rows);

  const data = octx.getImageData(0, 0, cols, rows).data;
  cells = new Float32Array(cols * rows * 4);
  for (let i = 0; i < cols * rows; i++) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    cells[i * 4] = r;
    cells[i * 4 + 1] = g;
    cells[i * 4 + 2] = b;
    cells[i * 4 + 3] = luma;
  }
}

function resize() {
  width = Math.max(1, frame.clientWidth);
  height = Math.max(1, frame.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  sampleImage();
  render();
}

function drawCoverImage() {
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const boxRatio = width / height;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (imgRatio > boxRatio) {
    sw = img.naturalHeight * boxRatio;
    sx = (img.naturalWidth - sw) * 0.5;
  } else {
    sh = img.naturalWidth / boxRatio;
    sy = (img.naturalHeight - sh) * 0.5;
  }
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, width, height);
}

function render() {
  ctx.clearRect(0, 0, width, height);
  if (!img.complete || !img.naturalWidth || !cells) return;

  drawCoverImage();

  // Wave center travels from top-left (-0.08) across center (0.52) to clear past bottom-right (1.42).
  const p = state.progress;
  const waveCenter = -0.06 + p * 1.48;
  const cellW = width / cols;
  const cellH = height / rows;
  const maxR = Math.min(cellW, cellH) * MAX_DOT_SCALE;

  for (let row = 0; row < rows; row++) {
    const ny = (row + 0.5) / rows;
    const cy = (row + 0.5) * cellH;
    for (let col = 0; col < cols; col++) {
      const nx = (col + 0.5) / cols;
      const diag = nx * 0.58 + ny * 0.42;
      const dist = diag - waveCenter;
      const env = Math.exp(-(((dist / WAVE_WIDTH) ** 2)));
      if (env < 0.03) continue;

      const idx = (row * cols + col) * 4;
      const r = cells[idx];
      const g = cells[idx + 1];
      const b = cells[idx + 2];
      const luma = cells[idx + 3];

      const cx = (col + 0.5) * cellW;
      const x0 = col * cellW;
      const y0 = row * cellH;

      // Blend warm print paper behind the dot proportional to wave envelope.
      ctx.globalAlpha = Math.min(1, env * 1.15);
      ctx.fillStyle = PAPER_COLOR;
      ctx.fillRect(x0 - 0.5, y0 - 0.5, cellW + 1, cellH + 1);

      // Darker tones produce larger ink dots; ripple crest briefly swells dot radius.
      const inkWeight = 0.24 + (1 - luma) * 0.88;
      const crestBoost = 1 + 0.22 * Math.sin(env * Math.PI);
      const radius = Math.max(0.8, maxR * inkWeight * crestBoost * (0.55 + 0.45 * env));

      // Deepen ink slightly so dots read crisply against the stock.
      const ir = Math.round(r * 0.72);
      const ig = Math.round(g * 0.68);
      const ib = Math.round(b * 0.65);

      ctx.globalAlpha = Math.min(1, 0.35 + env * 0.65);
      ctx.fillStyle = `rgb(${ir},${ig},${ib})`;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  const pct = String(Math.round(p * 100)).padStart(2, '0');
  const phase = p < 0.18 ? 'ENTERING' : p > 0.86 ? 'CRISP PRINT' : 'RIPPLING';
  readout.textContent = `${phase} · ${pct}%`;
}

img.addEventListener('load', () => {
  sampleImage();
  render();
});

new ResizeObserver(resize).observe(frame);
resize();

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(state, { progress: 1, onUpdate: render }, 0);
