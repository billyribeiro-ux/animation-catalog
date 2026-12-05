/**
 * Glitch RGB split page transition.
 * Pre-rendered 2D snapshots of both views are separated into pure additive R, G, and B channel
 * layers once on init/resize, then composited with 'lighter' blending as horizontal dispersion
 * tears the channels apart before snapping hard to the next view and converging back to zero.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.1; // seconds for split buildup, snap cut, and RGB convergence
const MAX_SPLIT = 64; // peak horizontal R/B separation in 640px buffer pixels
const SNAP_POINT = 0.56; // normalized progress where the view hard-snaps to the incoming page
const BAND_TEARS = 4; // number of subtle horizontal glitch bands with extra RGB offset
const BUFFER_WIDTH = 640; // offscreen buffer width
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const imgs = [document.querySelector('[data-art="0"]'), document.querySelector('[data-art="1"]')];
const canvas = document.querySelector('[data-fx]');
const ctx = canvas.getContext('2d', { alpha: false });

const VIEW_SPECS = [
  {
    bg: '#06070a',
    ink: '#f6f7fb',
    lines: ['Chromatic', 'Convergence'],
    cta: 'SNAP TO REEL 02 →',
    tc: 'REEL 01 · 00:04:18:09',
  },
  {
    bg: '#0b0712',
    ink: '#f9f5ff',
    lines: ['Spectral', 'Lock'],
    cta: '← SNAP TO REEL 01',
    tc: 'REEL 02 · 00:11:42:16',
  },
];

let bufW = BUFFER_WIDTH;
let bufH = 360;

// Each view holds { r, g, b } additive channel canvases.
const channelSets = [
  { r: document.createElement('canvas'), g: document.createElement('canvas'), b: document.createElement('canvas') },
  { r: document.createElement('canvas'), g: document.createElement('canvas'), b: document.createElement('canvas') },
];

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

function buildChannels(index) {
  const source = document.createElement('canvas');
  source.width = bufW;
  source.height = bufH;
  const sctx = source.getContext('2d', { alpha: false, willReadFrequently: true });
  const spec = VIEW_SPECS[index];
  const sx = bufW / window.innerWidth;
  const sy = bufH / window.innerHeight;

  sctx.fillStyle = spec.bg;
  sctx.fillRect(0, 0, bufW, bufH);

  const view = views[index];
  const artRect = view.querySelector('.visual').getBoundingClientRect();
  const h1Rect = view.querySelector('h1').getBoundingClientRect();
  const ctaRect = view.querySelector('.cta').getBoundingClientRect();

  // Artwork
  drawCover(sctx, imgs[index], artRect.left * sx, artRect.top * sy, artRect.width * sx, artRect.height * sy);

  // Typography
  const h1El = view.querySelector('h1');
  const lx = h1Rect.left * sx;
  const hy = h1Rect.top * sy;
  const computedPx = parseFloat(getComputedStyle(h1El).fontSize) || 72;
  const fontSize = Math.max(24, Math.round(computedPx * sy));

  sctx.fillStyle = spec.ink;
  sctx.font = `600 ${fontSize}px "Mona Sans Var", sans-serif`;
  sctx.textBaseline = 'top';
  spec.lines.forEach((line, li) => {
    sctx.fillText(line, lx, hy + li * fontSize * 0.96);
  });

  // Lede bars
  sctx.fillStyle = 'rgba(246, 247, 251, 0.52)';
  const ledeY = hy + spec.lines.length * fontSize * 1.05 + 10;
  sctx.fillRect(lx, ledeY, bufW * 0.34, 4);
  sctx.fillRect(lx, ledeY + 10, bufW * 0.3, 4);
  sctx.fillRect(lx, ledeY + 20, bufW * 0.24, 4);

  // High-contrast CTA
  const cx = ctaRect.left * sx;
  const cy = ctaRect.top * sy;
  const cw = ctaRect.width * sx;
  const ch = ctaRect.height * sy;
  sctx.fillStyle = '#ffffff';
  sctx.fillRect(cx, cy, cw, ch);
  sctx.fillStyle = '#06070a';
  sctx.font = `700 ${Math.max(8, Math.round(ch * 0.32))}px ui-monospace, monospace`;
  sctx.fillText(spec.cta, cx + 10, cy + ch * 0.34);

  // Border frame around visual
  sctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  sctx.lineWidth = 1;
  sctx.strokeRect(artRect.left * sx, artRect.top * sy, artRect.width * sx, artRect.height * sy);

  // Extract pure additive R, G, B channel images once.
  const srcData = sctx.getImageData(0, 0, bufW, bufH).data;
  const set = channelSets[index];
  const keys = ['r', 'g', 'b'];
  keys.forEach((key, chIdx) => {
    const c = set[key];
    c.width = bufW;
    c.height = bufH;
    const cctx = c.getContext('2d', { alpha: false });
    const out = cctx.createImageData(bufW, bufH);
    const dst = out.data;
    for (let i = 0; i < srcData.length; i += 4) {
      dst[i] = chIdx === 0 ? srcData[i] : 0;
      dst[i + 1] = chIdx === 1 ? srcData[i + 1] : 0;
      dst[i + 2] = chIdx === 2 ? srcData[i + 2] : 0;
      dst[i + 3] = 255;
    }
    cctx.putImageData(out, 0, 0);
  });
}

function resizeBuffers() {
  const aspect = window.innerHeight / Math.max(1, window.innerWidth);
  bufW = BUFFER_WIDTH;
  bufH = Math.max(240, Math.round(BUFFER_WIDTH * aspect));
  canvas.width = bufW;
  canvas.height = bufH;
  buildChannels(0);
  buildChannels(1);
}

function renderRgbSplit(p, fromIdx, toIdx) {
  const isIncoming = p >= SNAP_POINT;
  const set = channelSets[isIncoming ? toIdx : fromIdx];

  // Calculate crisp horizontal dispersion curve: builds aggressively to SNAP_POINT,
  // then snaps down in damped steps on the incoming view.
  let split = 0;
  let greenJitter = 0;
  const step = Math.floor(p * 26);

  if (!isIncoming) {
    const t = p / SNAP_POINT;
    const pulse = 0.78 + 0.22 * Math.sin(step * 3.1);
    split = Math.round(Math.pow(t, 0.78) * MAX_SPLIT * pulse);
    greenJitter = Math.round(Math.sin(step * 5.3) * 4 * t);
  } else {
    const t = (p - SNAP_POINT) / (1 - SNAP_POINT);
    // Damped stepped snap convergence to 0.
    const decay = Math.pow(1 - t, 1.35);
    split = Math.round(decay * MAX_SPLIT * 0.85 * (0.75 + 0.25 * Math.cos(step * 4.2)));
    greenJitter = Math.round(Math.cos(step * 6.1) * 3 * decay);
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#030306';
  ctx.fillRect(0, 0, bufW, bufH);

  // Additive RGB channel compositing: R shifted left, G centered, B shifted right.
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(set.r, -split, 0);
  ctx.drawImage(set.g, greenJitter, 0);
  ctx.drawImage(set.b, split, 0);

  // Extra horizontal chromatic tear bands at peak dispersion.
  if (split > 10) {
    for (let b = 0; b < BAND_TEARS; b++) {
      const bandY = Math.floor(((step * 37 + b * 89) % 100) * 0.01 * bufH);
      const bandH = Math.max(6, Math.floor(bufH * (0.03 + (b % 3) * 0.015)));
      const extra = (b % 2 === 0 ? 1 : -1) * Math.round(split * 0.45);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#030306';
      ctx.fillRect(0, bandY, bufW, bandH);
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(set.r, 0, bandY, bufW, bandH, -split + extra, bandY, bufW, bandH);
      ctx.drawImage(set.g, 0, bandY, bufW, bandH, extra * 0.3, bandY, bufW, bandH);
      ctx.drawImage(set.b, 0, bandY, bufW, bandH, split + extra, bandY, bufW, bandH);
    }
  }

  // Subtle scanline snap pulse right at the cut boundary.
  const nearSnap = Math.abs(p - SNAP_POINT);
  if (nearSnap < 0.035) {
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = `rgba(255, 255, 255, ${(1 - nearSnap / 0.035) * 0.22})`;
    ctx.fillRect(0, 0, bufW, bufH);
  }
  ctx.globalCompositeOperation = 'source-over';
}

let activeIndex = 0;
let busy = false;

function runTransition() {
  if (busy) return;
  busy = true;
  buildChannels(0);
  buildChannels(1);

  const fromIdx = activeIndex;
  const toIdx = (activeIndex + 1) % views.length;
  const state = { p: 0 };
  let swapped = false;

  canvas.style.opacity = '1';
  renderRgbSplit(0.05, fromIdx, toIdx);

  gsap.to(state, {
    p: 1,
    duration: DURATION,
    ease: 'none',
    onUpdate() {
      renderRgbSplit(state.p, fromIdx, toIdx);
      if (!swapped && state.p >= SNAP_POINT) {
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
