/**
 * Column-luminance barcode. The photograph is compressed into 68 bars across the frame:
 * each bar is one column of the picture and its width is that column's average luminance,
 * in pure black and white, with an ISBT-style code line printed beneath. Scroll
 * un-compresses the code — the band grows to full height, every bar widens into its
 * full-height column while the column's vertical detail resolves, and the grayscale
 * figure takes its colour back — until the code becomes the photograph again.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PHOTO_URL = '/assets/depth-color.jpg';
const TRACK_VH = 520; // page height in viewport heights
const CELLS = 68; // bars across the frame
const BAND_END = 0.75; // scroll progress when the band reaches full height
const BAR_END = 0.8; // scroll progress when the gaps between bars close
const DETAIL_START = 0.06; // scroll progress when column detail starts to resolve
const DETAIL_END = 0.61; // scroll progress when columns are fully resolved
const GRAY_START = 0.04; // scroll progress when grayscale column detail fades in
const GRAY_END = 0.2;
const COLOR_START = 0.55; // scroll progress when colour returns
const COLOR_END = 0.9;
const BAR_MIN = 0.12; // narrowest bar, as a fraction of its cell
// ---------------------------------------------------------------------------------------------

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const pctEl = document.querySelector('[data-pct]');
const track = document.querySelector('[data-track]');

track.style.height = `${TRACK_VH}vh`;

let W = 320;
let H = 240;

function layout() {
  W = Math.max(320, stage.clientWidth);
  H = Math.max(240, stage.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
layout();
window.addEventListener('resize', layout);

// --- Image preparation ------------------------------------------------------------------------
const img = new Image();
img.src = PHOTO_URL;
let ready = false;
let gray = null;
const fracs = new Float32Array(CELLS).fill(0.5);
const PHOTO_W = 1600;
const PHOTO_H = 1000;

function prepare() {
  // A grayscale plate of the photograph, drawn once.
  gray = document.createElement('canvas');
  gray.width = PHOTO_W;
  gray.height = PHOTO_H;
  const gctx = gray.getContext('2d');
  gctx.filter = 'grayscale(1) contrast(1.12) brightness(1.05)';
  gctx.drawImage(img, 0, 0, PHOTO_W, PHOTO_H);
  gctx.filter = 'none';

  // Column luminance: the average brightness of each bar's slice of columns.
  const octx = gray.getContext('2d', { willReadFrequently: true });
  const data = octx.getImageData(0, 0, PHOTO_W, PHOTO_H).data;
  const cellW = PHOTO_W / CELLS;
  const sums = new Float64Array(CELLS);
  const counts = new Float64Array(CELLS);
  for (let y = 0; y < PHOTO_H; y += 5) {
    for (let x = 0; x < PHOTO_W; x += 3) {
      const i = (y * PHOTO_W + x) * 4;
      const lum = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      const ci = Math.min(CELLS - 1, (x / cellW) | 0);
      sums[ci] += lum;
      counts[ci]++;
    }
  }
  let min = 255;
  let max = 0;
  for (let i = 0; i < CELLS; i++) {
    const v = sums[i] / Math.max(1, counts[i]);
    sums[i] = v;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const span = Math.max(8, max - min);
  for (let i = 0; i < CELLS; i++) {
    const dn = clamp((sums[i] - min) / span, 0, 1);
    fracs[i] = BAR_MIN + (1 - BAR_MIN) * dn; // darkness -> bar width
  }
  ready = true;
}

// --- Drawing ----------------------------------------------------------------------------------
let lastPct = '';

function draw(p) {
  const bandH = H * lerp(0.44, 1, smooth(p / BAND_END));
  const bandTop = H * 0.5 - bandH / 2;
  const barEase = smooth(p / BAR_END);
  const squeeze = lerp(0.1, 1, smooth((p - DETAIL_START) / (DETAIL_END - DETAIL_START)));
  const gA = smooth((p - GRAY_START) / (GRAY_END - GRAY_START));
  const cA = smooth((p - COLOR_START) / (COLOR_END - COLOR_START));

  ctx.fillStyle = '#f4f1ea';
  ctx.fillRect(0, 0, W, H);

  const cw = W / CELLS;
  const sw = Math.max(1, (PHOTO_W / CELLS) * squeeze);

  for (let i = 0; i < CELLS; i++) {
    const barW = Math.max(1.6, lerp(fracs[i] * cw, cw, barEase));
    const bx = i * cw + (cw - barW) / 2;
    if (gA < 0.999) {
      ctx.globalAlpha = 1 - gA;
      ctx.fillStyle = '#0d0c0a';
      ctx.fillRect(bx, bandTop, barW, bandH);
    }
    const sx = Math.min(PHOTO_W - sw, i * (PHOTO_W / CELLS));
    if (gA > 0.001) {
      ctx.globalAlpha = gA;
      ctx.drawImage(gray, sx, 0, sw, PHOTO_H, bx, bandTop, barW, bandH);
    }
    if (cA > 0.001) {
      ctx.globalAlpha = cA;
      ctx.drawImage(img, sx, 0, sw, PHOTO_H, bx, bandTop, barW, bandH);
    }
  }
  ctx.globalAlpha = 1;

  const pct = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
  if (pct !== lastPct) {
    lastPct = pct;
    pctEl.textContent = pct;
  }
}

// --- Loop -------------------------------------------------------------------------------------
function progress() {
  const max = Math.max(1, track.offsetHeight - window.innerHeight);
  return clamp((window.scrollY || window.pageYOffset || 0) / max, 0, 1);
}

let started = false;
function start() {
  if (started) return;
  started = true;
  prepare();
}
if (img.complete && img.naturalWidth) start();
else {
  img.onload = start;
  img.onerror = start;
}

function frame() {
  draw(progress());
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
