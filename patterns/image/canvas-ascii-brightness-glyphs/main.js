/**
 * ASCII brightness raster. The photograph is sampled once into a luminance grid; every frame
 * re-sets that grid as glyphs whose weight matches the sampled brightness. Scroll tightens
 * the cell size and fades the photograph in underneath until the image resolves out of type.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const GLYPHS = ' .`:,-~+=*x#%@'; // dark → bright character ramp
const CELL_COARSE = 26; // px cell at scroll 0
const CELL_FINE = 9; // px cell fully scrolled
const RESOLVE_START = 0.68; // progress where the photo starts showing through
const PHOTO_ALPHA = 0.94; // photo opacity once fully resolved
const GLYPH_FADE = 0.38; // how much glyph opacity the resolved photo keeps
const SAMPLE_W = 168; // luminance sample grid
const SAMPLE_H = 105;
const IMAGE_URL = '/assets/abstract-02.jpg';
// ---------------------------------------------------------------------------------------------

const panel = document.querySelector('.panel');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const pctOut = document.querySelector('[data-pct]');
const cellOut = document.querySelector('[data-cell]');
const gridOut = document.querySelector('[data-grid]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const img = new Image();
img.src = IMAGE_URL;

const bright = new Float32Array(SAMPLE_W * SAMPLE_H);
const TILE = 64;
let atlas = null;
let W = 1;
let H = 1;
let lastHud = '';

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function buildAtlas() {
  atlas = document.createElement('canvas');
  atlas.width = TILE * GLYPHS.length;
  atlas.height = TILE;
  const a = atlas.getContext('2d');
  a.font = '500 46px ui-monospace, SFMono-Regular, Menlo, monospace';
  a.textAlign = 'center';
  a.textBaseline = 'middle';
  a.fillStyle = '#ffc46b';
  for (let i = 0; i < GLYPHS.length; i++) a.fillText(GLYPHS[i], i * TILE + TILE / 2, TILE / 2 + 2);
}

function sampleImage() {
  const s = document.createElement('canvas');
  s.width = SAMPLE_W;
  s.height = SAMPLE_H;
  const sc = s.getContext('2d');
  const k = Math.max(SAMPLE_W / img.width, SAMPLE_H / img.height);
  sc.drawImage(img, (SAMPLE_W - img.width * k) / 2, (SAMPLE_H - img.height * k) / 2, img.width * k, img.height * k);
  const d = sc.getImageData(0, 0, SAMPLE_W, SAMPLE_H).data;
  for (let i = 0; i < bright.length; i++) {
    bright[i] = (0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]) / 255;
  }
}

function resize() {
  W = Math.max(2, panel.clientWidth);
  H = Math.max(2, panel.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function render(p) {
  const e = smooth(0, 1, p);
  const cell = CELL_COARSE + (CELL_FINE - CELL_COARSE) * e;
  ctx.fillStyle = '#0d0b07';
  ctx.fillRect(0, 0, W, H);

  const photoAlpha = smooth(RESOLVE_START, 0.99, p) * PHOTO_ALPHA;
  if (photoAlpha > 0.005) {
    const k = Math.max(W / img.width, H / img.height);
    ctx.globalAlpha = photoAlpha;
    ctx.drawImage(img, (W - img.width * k) / 2, (H - img.height * k) / 2, img.width * k, img.height * k);
    ctx.globalAlpha = 1;
  }

  const glyphAlpha = 1 - GLYPH_FADE * smooth(RESOLVE_START, 1, p);
  const cols = Math.ceil(W / cell);
  const rows = Math.ceil(H / cell);
  ctx.globalAlpha = glyphAlpha;
  for (let r = 0; r < rows; r++) {
    const sy = Math.min(SAMPLE_H - 1, Math.floor(((r + 0.5) / rows) * SAMPLE_H));
    for (let c = 0; c < cols; c++) {
      const sx = Math.min(SAMPLE_W - 1, Math.floor(((c + 0.5) / cols) * SAMPLE_W));
      const g = Math.min(GLYPHS.length - 1, Math.round(bright[sy * SAMPLE_W + sx] * (GLYPHS.length - 1)));
      if (g === 0) continue;
      ctx.drawImage(atlas, g * TILE, 0, TILE, TILE, c * cell, r * cell, cell + 0.6, cell + 0.6);
    }
  }
  ctx.globalAlpha = 1;

  const hud = Math.round(p * 100) + '|' + Math.round(cell);
  if (hud !== lastHud) {
    lastHud = hud;
    pctOut.textContent = String(Math.round(p * 100)).padStart(3, '0') + '%';
    cellOut.textContent = Math.round(cell) + 'px';
    gridOut.textContent = cols + '\u00d7' + rows;
  }
}

const drive = { p: 0 };
gsap
  .timeline({
    scrollTrigger: { trigger: '.track', start: 'top top', end: 'bottom bottom', scrub: 0.5 },
  })
  .to(drive, { p: 1, ease: 'none', duration: 1 }, 0);

new ResizeObserver(resize).observe(panel);

function frame() {
  render(drive.p);
  requestAnimationFrame(frame);
}

Promise.all([img.decode(), document.fonts.ready]).then(() => {
  buildAtlas();
  sampleImage();
  resize();
  requestAnimationFrame(frame);
});
