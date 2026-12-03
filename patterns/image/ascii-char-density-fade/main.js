/**
 * High-contrast monospace character-density map dissolves cleanly into
 * the underlying studio photograph as the user scrolls.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 90; // horizontal character columns
const ROWS = 36; // vertical character rows
const RAMP = ' .:-=+*#%@'; // luminance-to-glyph density ramp
const SCRUB = 0.8; // seconds the dissolve lags behind scroll
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-frame]');
const photo = document.querySelector('[data-photo]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const modeEl = document.querySelector('[data-mode]');
const pctEl = document.querySelector('[data-pct]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const sampleCanvas = document.createElement('canvas');
sampleCanvas.width = COLS;
sampleCanvas.height = ROWS;
const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });

let grid = null;

function buildGrid() {
  if (!photo.complete || !photo.naturalWidth) return;
  sampleCtx.drawImage(photo, 0, 0, COLS, ROWS);
  const data = sampleCtx.getImageData(0, 0, COLS, ROWS).data;
  grid = new Array(ROWS);
  for (let row = 0; row < ROWS; row++) {
    let line = '';
    for (let col = 0; col < COLS; col++) {
      const idx = (row * COLS + col) * 4;
      const luma = (0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]) / 255;
      const charIdx = Math.min(RAMP.length - 1, Math.floor(luma * RAMP.length));
      line += RAMP[charIdx];
    }
    grid[row] = line;
  }
}

function drawAscii() {
  const rect = frame.getBoundingClientRect();
  const width = Math.max(1, rect.width);
  const height = Math.max(1, rect.height);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  ctx.fillStyle = '#0c0d11';
  ctx.fillRect(0, 0, width, height);

  if (!grid) return;

  const cellW = width / COLS;
  const cellH = height / ROWS;
  const fontSize = Math.max(8, Math.floor(cellH * 0.92));

  ctx.font = `600 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#e7ebf2';

  for (let row = 0; row < ROWS; row++) {
    const line = grid[row];
    const y = row * cellH + (cellH - fontSize) * 0.2;
    for (let col = 0; col < COLS; col++) {
      const ch = line[col];
      if (ch !== ' ') {
        ctx.fillText(ch, col * cellW, y);
      }
    }
  }
}

gsap.set(photo, { opacity: 0, scale: 1.03 });
gsap.set(canvas, { opacity: 1 });

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const pct = Math.round(self.progress * 100);
      pctEl.textContent = `${String(pct).padStart(2, '0')}%`;
      modeEl.textContent = pct >= 95 ? 'PHOTOGRAPH' : `ASCII ${String(100 - pct).padStart(2, '0')}%`;
    },
  },
});

timeline
  .to(photo, { opacity: 1, scale: 1, duration: 0.85, ease: 'power1.inOut' }, 0.1)
  .to(canvas, { opacity: 0, duration: 0.85, ease: 'power1.inOut' }, 0.15);

function init() {
  buildGrid();
  drawAscii();
}

if (photo.complete && photo.naturalWidth) {
  init();
} else {
  photo.addEventListener('load', init, { once: true });
}
window.addEventListener('resize', drawAscii);
