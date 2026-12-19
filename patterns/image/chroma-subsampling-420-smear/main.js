/**
 * 4:2:0 chroma subsampling, dramatised. The poster is split into planes by pixel maths:
 * the luma Y is taken from a full-resolution read and kept untouched, pixel for pixel,
 * while the chroma Cb/Cr is averaged per v×v block (the poster is drawn into a
 * ceil(W/v) × ceil(H/v) canvas and read back) and stamped onto every pixel of its block
 * as hard squares that lag the luma edges. The planes are recombined into RGB with the
 * YCbCr matrix and putImageData onto the view, so hue smears into plainly visible squares
 * that slide off the edges while every luma outline keeps a crisp one-pixel step.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_SUB = 24; // heaviest chroma block size, in CSS pixels
const DRIVE = 320;  // pointer travel in px that carries the ratio from 1/1 to the maximum
const LAG = 1.15;   // px the chroma plane lags the luma, per block of subsampling
const MAX_LAG = 32; // ceiling on the chroma offset, in CSS pixels
// ---------------------------------------------------------------------------------------------

const art = document.querySelector('[data-art]');
const view = document.querySelector('[data-view]');
const vctx = view.getContext('2d');
const full = document.createElement('canvas'); // poster at view resolution, read once per size
const fctx = full.getContext('2d', { willReadFrequently: true });
const blocks = document.createElement('canvas'); // poster averaged down to one px per block
const bctx = blocks.getContext('2d', { willReadFrequently: true });
const img = new Image();
img.src = '/assets/depth-color.jpg';

const chromaPanel = document.querySelector('[data-chroma]');
const chromaChip = document.querySelector('[data-chroma2]');
const thumb = document.querySelector('[data-thumb]');
const fill = document.querySelector('[data-fill]');
const slider = document.querySelector('[data-slider]');
const rail = document.querySelector('[data-rail]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 8;
let H = 8;
let value = 1;
let raf = 0;
let artDrag = null;
let railDrag = false;
let yPlane = null; // cached full-resolution luma, valid while the view keeps its size

function cover(g, src, x, y, w, h) {
  const sw = src.naturalWidth || src.width;
  const sh = src.naturalHeight || src.height;
  if (!sw || !sh) return;
  const s = Math.max(w / sw, h / sh);
  g.drawImage(src, x + (w - sw * s) / 2, y + (h - sh * s) / 2, sw * s, sh * s);
}

function buildYPlane() {
  const FW = view.width;
  const FH = view.height;
  if (yPlane && full.width === FW && full.height === FH) return yPlane;
  full.width = FW;
  full.height = FH;
  fctx.imageSmoothingEnabled = true;
  fctx.imageSmoothingQuality = 'high';
  fctx.clearRect(0, 0, FW, FH);
  cover(fctx, img, 0, 0, FW, FH);
  const data = fctx.getImageData(0, 0, FW, FH).data;
  const y = new Float32Array(FW * FH);
  for (let i = 0, p = 0; i < y.length; i++, p += 4) {
    y[i] = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
  }
  yPlane = y;
  return y;
}

function buildChroma(bwd, nbx, nby) {
  blocks.width = nbx;
  blocks.height = nby;
  bctx.imageSmoothingEnabled = true;
  bctx.imageSmoothingQuality = 'high';
  bctx.clearRect(0, 0, nbx, nby);
  cover(bctx, img, 0, 0, nbx, nby);
  const data = bctx.getImageData(0, 0, nbx, nby).data;
  const cb = new Float32Array(nbx * nby);
  const cr = new Float32Array(nbx * nby);
  for (let i = 0, p = 0; i < cb.length; i++, p += 4) {
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    cb[i] = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
    cr[i] = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
  }
  return { cb, cr };
}

function render() {
  const v = Math.max(1, Math.round(value));
  if (img.naturalWidth) {
    if (v <= 1) {
      // 4:4:4: chroma registered on the luma, the picture reconstructs exactly.
      vctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      vctx.globalCompositeOperation = 'source-over';
      vctx.clearRect(0, 0, W, H);
      cover(vctx, img, 0, 0, W, H);
    } else {
      const FW = view.width;
      const FH = view.height;
      const y = buildYPlane();
      const bwd = Math.max(2, v * DPR); // block footprint in device px
      const nbx = Math.max(1, Math.ceil(FW / bwd));
      const nby = Math.max(1, Math.ceil(FH / bwd));
      const { cb, cr } = buildChroma(bwd, nbx, nby);
      // Bleed the chroma read by the lag so the colour visibly slides off every edge; the
      // block indices are read nearest, so the squares keep hard edges. Sample positions
      // run past the right/bottom border, clamped there: no bare luma strip shows.
      const lag = Math.min(MAX_LAG, Math.round(v * LAG)) * DPR;
      const out = vctx.createImageData(FW, FH);
      const o = out.data;
      for (let py = 0; py < FH; py++) {
        let by = Math.floor((py + lag) / bwd);
        if (by < 0) by = 0;
        else if (by > nby - 1) by = nby - 1;
        const brow = by * nbx;
        const yrow = py * FW;
        for (let px = 0; px < FW; px++) {
          let bx = Math.floor((px + lag) / bwd);
          if (bx < 0) bx = 0;
          else if (bx > nbx - 1) bx = nbx - 1;
          const bi = brow + bx;
          const cbv = cb[bi] - 128;
          const crv = cr[bi] - 128;
          const Y = y[yrow + px];
          let r = Y + 1.402 * crv;
          let g = Y - 0.344136 * cbv - 0.714136 * crv;
          let b = Y + 1.772 * cbv;
          const p = (yrow + px) * 4;
          o[p] = r < 0 ? 0 : r > 255 ? 255 : r;
          o[p + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
          o[p + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
          o[p + 3] = 255;
        }
      }
      vctx.setTransform(1, 0, 0, 1, 0, 0);
      vctx.putImageData(out, 0, 0);
    }
  }

  const text = `1/${v}`;
  chromaPanel.textContent = text;
  chromaChip.textContent = text;
  const pct = ((value - 1) / (MAX_SUB - 1)) * 100;
  thumb.style.left = pct + '%';
  fill.style.width = pct + '%';
}

function schedule() {
  if (!raf) raf = requestAnimationFrame(() => {
    raf = 0;
    render();
  });
}

function layout() {
  const box = art.getBoundingClientRect();
  W = Math.max(8, Math.round(box.width));
  H = Math.max(8, Math.round(box.height));
  view.width = Math.round(W * DPR);
  view.height = Math.round(H * DPR);
  yPlane = null;
  render();
}

art.addEventListener('pointerdown', (e) => {
  artDrag = { x: e.clientX, value };
  art.setPointerCapture(e.pointerId);
});
art.addEventListener('pointermove', (e) => {
  if (!artDrag) return;
  value = Math.min(MAX_SUB, Math.max(1, artDrag.value + ((artDrag.x - e.clientX) * (MAX_SUB - 1)) / DRIVE));
  schedule();
});
art.addEventListener('pointerup', () => { artDrag = null; });
art.addEventListener('pointercancel', () => { artDrag = null; });

function railFromEvent(e) {
  const box = rail.getBoundingClientRect();
  const u = Math.max(0, Math.min(1, (e.clientX - box.left) / Math.max(1, box.width)));
  value = 1 + u * (MAX_SUB - 1);
  schedule();
}
slider.addEventListener('pointerdown', (e) => {
  railDrag = true;
  slider.setPointerCapture(e.pointerId);
  railFromEvent(e);
});
slider.addEventListener('pointermove', (e) => { if (railDrag) railFromEvent(e); });
slider.addEventListener('pointerup', () => { railDrag = false; });
slider.addEventListener('pointercancel', () => { railDrag = false; });

window.addEventListener('resize', layout);
layout();
img.addEventListener('load', () => render());
