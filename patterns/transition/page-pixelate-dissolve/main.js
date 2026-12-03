/**
 * Pixelate dissolve page transition.
 * Offscreen 2D snapshots of both views are quantized into growing mosaic blocks while cells
 * dissolve across a deterministic threshold map from the outgoing view to the incoming view,
 * then refine back down to full sharpness.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.85; // seconds for the full pixelate-and-resolve transition
const MAX_BLOCK = 24; // peak mosaic cell size in 480px-wide buffer pixels
const BUFFER_WIDTH = 480; // low-res offscreen buffer width scaled cleanly to viewport
const DISSOLVE_START = 0.16; // progress where blocks begin flipping to the incoming view
const DISSOLVE_END = 0.78; // progress where all blocks belong to the incoming view
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const imgs = [document.querySelector('[data-art="0"]'), document.querySelector('[data-art="1"]')];
const canvas = document.querySelector('[data-fx]');
const ctx = canvas.getContext('2d', { alpha: false });

const VIEW_SPECS = [
  {
    bg: '#0d1018',
    ink: '#f4f1ea',
    muted: 'rgba(244, 241, 234, 0.72)',
    accent: '#ff5a2f',
    badgeBg: 'rgba(255, 90, 47, 0.22)',
    badgeFg: '#ff7a52',
    ctaFg: '#0d1018',
    tag: 'SIGNAL · 8-BIT FIELD',
    lines: ['Chromatic', 'Mosaic'],
    cta: 'DISSOLVE TO PLATE 02 →',
  },
  {
    bg: '#ecf2f5',
    ink: '#0e1624',
    muted: 'rgba(14, 22, 36, 0.72)',
    accent: '#0e1624',
    badgeBg: 'rgba(67, 56, 202, 0.14)',
    badgeFg: '#4338ca',
    ctaFg: '#ecf2f5',
    tag: 'SIGNAL · RASTER STUDY',
    lines: ['Spectral', 'Lattice'],
    cta: '← RETURN TO PLATE 01',
  },
];

let bufW = BUFFER_WIDTH;
let bufH = 270;
const snaps = [document.createElement('canvas'), document.createElement('canvas')];
const sampleA = document.createElement('canvas');
const sampleB = document.createElement('canvas');
const sampleCtxA = sampleA.getContext('2d', { willReadFrequently: true });
const sampleCtxB = sampleB.getContext('2d', { willReadFrequently: true });

function drawCover(targetCtx, img, x, y, w, h) {
  if (!img || !img.complete || img.naturalWidth === 0) return;
  const ir = img.naturalWidth / img.naturalHeight;
  const tr = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (ir > tr) {
    sw = img.naturalHeight * tr;
    sx = (img.naturalWidth - sw) * 0.5;
  } else {
    sh = img.naturalWidth / tr;
    sy = (img.naturalHeight - sh) * 0.5;
  }
  targetCtx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function paintSnapshot(index) {
  const snap = snaps[index];
  snap.width = bufW;
  snap.height = bufH;
  const sctx = snap.getContext('2d', { alpha: false });
  const spec = VIEW_SPECS[index];
  const scaleX = bufW / window.innerWidth;
  const scaleY = bufH / window.innerHeight;

  sctx.fillStyle = spec.bg;
  sctx.fillRect(0, 0, bufW, bufH);

  // Read live geometry from the matching DOM view (use active view fallback if hidden).
  const view = views[index];
  const artRect = view.querySelector('.art-wrap').getBoundingClientRect();
  const h1Rect = view.querySelector('h1').getBoundingClientRect();
  const ctaRect = view.querySelector('.cta').getBoundingClientRect();

  // Artwork panel
  const ax = artRect.left * scaleX;
  const ay = artRect.top * scaleY;
  const aw = artRect.width * scaleX;
  const ah = artRect.height * scaleY;
  drawCover(sctx, imgs[index], ax, ay, aw, ah);

  // Typography & UI blocks aligned to the DOM view
  const h1El = view.querySelector('h1');
  const lx = h1Rect.left * scaleX;
  const hy = h1Rect.top * scaleY;
  const computedPx = parseFloat(getComputedStyle(h1El).fontSize) || 64;
  const fontSize = Math.max(18, Math.round(computedPx * scaleY));

  sctx.fillStyle = spec.badgeBg;
  sctx.fillRect(lx, hy - fontSize * 0.85, fontSize * 4.4, fontSize * 0.46);
  sctx.fillStyle = spec.badgeFg;
  sctx.font = `600 ${Math.max(6, Math.round(fontSize * 0.2))}px ui-monospace, monospace`;
  sctx.textBaseline = 'top';
  sctx.fillText(spec.tag, lx + 4, hy - fontSize * 0.72);

  sctx.fillStyle = spec.ink;
  sctx.font = `600 ${fontSize}px "Mona Sans Var", sans-serif`;
  spec.lines.forEach((line, li) => {
    sctx.fillText(line, lx, hy + li * fontSize * 0.98);
  });

  // Lede bars
  sctx.fillStyle = spec.muted;
  const ledeY = hy + spec.lines.length * fontSize * 1.06 + 8;
  sctx.fillRect(lx, ledeY, bufW * 0.34, 4);
  sctx.fillRect(lx, ledeY + 8, bufW * 0.31, 4);
  sctx.fillRect(lx, ledeY + 16, bufW * 0.24, 4);

  // CTA button pill
  const cx = ctaRect.left * scaleX;
  const cy = ctaRect.top * scaleY;
  const cw = ctaRect.width * scaleX;
  const ch = ctaRect.height * scaleY;
  sctx.fillStyle = spec.accent;
  sctx.fillRect(cx, cy, cw, ch);
  sctx.fillStyle = spec.ctaFg;
  sctx.font = `600 ${Math.max(6, Math.round(ch * 0.34))}px ui-monospace, monospace`;
  sctx.fillText(spec.cta, cx + 8, cy + ch * 0.33);
}

function resizeBuffers() {
  const aspect = window.innerHeight / Math.max(1, window.innerWidth);
  bufW = BUFFER_WIDTH;
  bufH = Math.max(180, Math.round(BUFFER_WIDTH * aspect));
  canvas.width = bufW;
  canvas.height = bufH;
  paintSnapshot(0);
  paintSnapshot(1);
}

// Deterministic spatial hash in [0, 1) for ordered mosaic cell dissolve.
function cellHash(gx, gy) {
  const n = Math.sin(gx * 127.1 + gy * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function renderPixelDissolve(p, fromIdx, toIdx) {
  // Smooth arch peaking near midpoint and resolving crisply in the final quarter.
  const arch = Math.pow(Math.sin(Math.min(1, Math.max(0, p)) * Math.PI), 0.96);
  const blockSize = Math.max(1, Math.round(1 + arch * (MAX_BLOCK - 1)));

  ctx.imageSmoothingEnabled = false;

  if (blockSize <= 2) {
    const src = p < 0.5 ? snaps[fromIdx] : snaps[toIdx];
    ctx.drawImage(src, 0, 0, bufW, bufH);
    return;
  }

  const cols = Math.max(10, Math.ceil(bufW / blockSize));
  const rows = Math.max(6, Math.ceil(bufH / blockSize));

  sampleA.width = cols;
  sampleA.height = rows;
  sampleB.width = cols;
  sampleB.height = rows;

  sampleCtxA.imageSmoothingEnabled = true;
  sampleCtxB.imageSmoothingEnabled = true;
  sampleCtxA.drawImage(snaps[fromIdx], 0, 0, cols, rows);
  sampleCtxB.drawImage(snaps[toIdx], 0, 0, cols, rows);

  const dataA = sampleCtxA.getImageData(0, 0, cols, rows).data;
  const dataB = sampleCtxB.getImageData(0, 0, cols, rows).data;

  const cellW = bufW / cols;
  const cellH = bufH / rows;
  const mixT = Math.min(1, Math.max(0, (p - DISSOLVE_START) / (DISSOLVE_END - DISSOLVE_START)));

  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      const idx = (gy * cols + gx) * 4;
      // Blend spatial wave from left-to-right with per-cell hash for rich dissolve texture.
      const threshold = cellHash(gx, gy) * 0.72 + (gx / cols) * 0.28;
      const useIncoming = mixT > threshold;
      const d = useIncoming ? dataB : dataA;
      ctx.fillStyle = `rgb(${d[idx]},${d[idx + 1]},${d[idx + 2]})`;
      ctx.fillRect(
        Math.floor(gx * cellW),
        Math.floor(gy * cellH),
        Math.ceil(cellW) + 1,
        Math.ceil(cellH) + 1
      );
    }
  }
}

let activeIndex = 0;
let busy = false;

function runTransition() {
  if (busy) return;
  busy = true;
  paintSnapshot(0);
  paintSnapshot(1);

  const fromIdx = activeIndex;
  const toIdx = (activeIndex + 1) % views.length;
  const state = { p: 0 };
  let swapped = false;

  canvas.style.opacity = '1';
  renderPixelDissolve(0.02, fromIdx, toIdx);

  gsap.to(state, {
    p: 1,
    duration: DURATION,
    ease: 'none',
    onUpdate() {
      renderPixelDissolve(state.p, fromIdx, toIdx);
      if (!swapped && state.p >= 0.52) {
        swapped = true;
        views[fromIdx].classList.remove('is-active');
        views[toIdx].classList.add('is-active');
        const bg = VIEW_SPECS[toIdx].bg;
        document.documentElement.style.background = bg;
        document.body.style.background = bg;
        activeIndex = toIdx;
      }
    },
    onComplete() {
      canvas.style.opacity = '0';
      busy = false;
    },
  });
}

document.fonts.ready.then(resizeBuffers);
imgs.forEach((img) => {
  if (!img.complete) img.addEventListener('load', resizeBuffers);
});
window.addEventListener('resize', resizeBuffers);
resizeBuffers();

document.querySelectorAll('[data-transition]').forEach((btn) => {
  btn.addEventListener('click', runTransition);
});
