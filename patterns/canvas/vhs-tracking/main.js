/**
 * VHS tracking distortion on a low-resolution 2D canvas scaled up by CSS.
 *
 * Uses a 448×252 analog video buffer to keep software rendering fast while preserving authentic
 * low-res NTSC softness: rolling horizontal tracking distortion bands with ragged scanline
 * shear, bright magnetic dropouts, chroma bleed overlays, top flagging bend, bottom head-switch
 * noise and pre-baked CRT scanlines.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BUFFER_W = 448; // horizontal pixel width of the analog buffer
const TRACK_SPEED = 0.36; // screen heights per second the main tracking band drifts downward
const BAND_HEIGHT = 0.22; // height of the primary tracking band (fraction of frame)
const SHEAR_MAX = 34; // max horizontal strip shear inside the tracking distortion band (px)
const CHROMA_SHIFT = 5; // red/cyan horizontal chroma offset (px)
const DROPOUT_COUNT = 26; // white/static tape dropout streaks per frame
const IMAGE_SRC = '/assets/abstract-01.jpg';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const timecodeEl = document.querySelector('[data-timecode]');
const meterBars = [...document.querySelectorAll('[data-meter] i')];
const ctx = canvas.getContext('2d');

let bw = BUFFER_W;
let bh = 252;

// Pre-allocated offscreen buffers (no allocations inside frame loop).
const srcCanvas = document.createElement('canvas');
const srcCtx = srcCanvas.getContext('2d');
const redCanvas = document.createElement('canvas');
const redCtx = redCanvas.getContext('2d');
const cyanCanvas = document.createElement('canvas');
const cyanCtx = cyanCanvas.getContext('2d');
const scanCanvas = document.createElement('canvas');
const scanCtx = scanCanvas.getContext('2d');

const sourceImg = new Image();
let imageReady = false;

function hash(n) {
  let x = (n | 0) * 1664525 + 1013904223;
  x ^= x >>> 13;
  x = Math.imul(x, 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function bakeBuffers() {
  srcCanvas.width = bw;
  srcCanvas.height = bh;
  redCanvas.width = bw;
  redCanvas.height = bh;
  cyanCanvas.width = bw;
  cyanCanvas.height = bh;
  scanCanvas.width = bw;
  scanCanvas.height = bh;

  srcCtx.fillStyle = '#0c1326';
  srcCtx.fillRect(0, 0, bw, bh);

  if (imageReady) {
    const scale = Math.max(bw / sourceImg.naturalWidth, bh / sourceImg.naturalHeight);
    const dw = sourceImg.naturalWidth * scale;
    const dh = sourceImg.naturalHeight * scale;
    srcCtx.drawImage(sourceImg, (bw - dw) * 0.5, (bh - dh) * 0.5, dw, dh);
  } else {
    const g = srcCtx.createLinearGradient(0, 0, bw, bh);
    g.addColorStop(0, '#1d3b8b');
    g.addColorStop(0.5, '#d14378');
    g.addColorStop(1, '#122246');
    srcCtx.fillStyle = g;
    srcCtx.fillRect(0, 0, bw, bh);
  }

  // Pre-tinted chroma bleed layers (red and cyan) computed once on load/resize.
  redCtx.clearRect(0, 0, bw, bh);
  redCtx.drawImage(srcCanvas, 0, 0);
  redCtx.globalCompositeOperation = 'multiply';
  redCtx.fillStyle = '#ff2a55';
  redCtx.fillRect(0, 0, bw, bh);
  redCtx.globalCompositeOperation = 'source-over';

  cyanCtx.clearRect(0, 0, bw, bh);
  cyanCtx.drawImage(srcCanvas, 0, 0);
  cyanCtx.globalCompositeOperation = 'multiply';
  cyanCtx.fillStyle = '#22e5ff';
  cyanCtx.fillRect(0, 0, bw, bh);
  cyanCtx.globalCompositeOperation = 'source-over';

  // Pre-baked CRT scanlines.
  scanCtx.clearRect(0, 0, bw, bh);
  scanCtx.fillStyle = 'rgba(4, 7, 16, 0.34)';
  for (let y = 0; y < bh; y += 2) {
    scanCtx.fillRect(0, y, bw, 1);
  }
}

function layout() {
  const vw = Math.max(1, hero.clientWidth);
  const vh = Math.max(1, hero.clientHeight);
  bw = BUFFER_W;
  bh = Math.max(120, Math.min(280, Math.round(BUFFER_W * (vh / vw))));
  canvas.width = bw;
  canvas.height = bh;
  bakeBuffers();
}

function drawWrappedStrip(img, sy, sh, dx) {
  // Draw strip with horizontal wrap so sheared edges never leave empty black borders.
  const shift = ((dx % bw) + bw) % bw;
  ctx.drawImage(img, 0, sy, bw, sh, shift, sy, bw, sh);
  if (shift > 0) {
    ctx.drawImage(img, 0, sy, bw, sh, shift - bw, sy, bw, sh);
  }
}

function render(nowSec) {
  const tick = Math.floor(nowSec * 24) + 1;
  const seed = tick * 577;

  // Primary & secondary rolling tracking band centers (0..1).
  const bandCenter = ((nowSec * TRACK_SPEED + 0.28) % 1.24) - 0.12;
  const bandHalf = BAND_HEIGHT * 0.5;
  const subCenter = ((nowSec * (TRACK_SPEED * 0.61) + 0.76) % 1.2) - 0.1;
  const subHalf = BAND_HEIGHT * 0.22;

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#050811';
  ctx.fillRect(0, 0, bw, bh);

  // 1. Base image with subtle vertical sync jitter and chroma horizontal offset.
  const vJitter = (hash(seed + 1) - 0.5) * 2.4;
  ctx.drawImage(srcCanvas, 0, vJitter);

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 0.32;
  ctx.drawImage(redCanvas, -CHROMA_SHIFT, vJitter);
  ctx.drawImage(cyanCanvas, CHROMA_SHIFT, vJitter);
  ctx.restore();

  // 2. Top-of-frame VHS horizontal flagging bend.
  const flagH = Math.round(bh * 0.08);
  const flagWave = Math.sin(nowSec * 5.2) * 8;
  for (let y = 0; y < flagH; y += 2) {
    const k = 1 - y / flagH;
    const dx = k * k * (flagWave + (hash(seed + y * 3) - 0.5) * 6);
    drawWrappedStrip(srcCanvas, y, 2, dx);
  }

  // 3. Primary and secondary rolling VHS tracking distortion bands.
  const drawTrackingBand = (centerNorm, halfNorm, intensity, salt) => {
    const topY = Math.max(0, Math.floor((centerNorm - halfNorm) * bh));
    const botY = Math.min(bh, Math.ceil((centerNorm + halfNorm) * bh));
    if (botY <= topY) return;

    for (let y = topY; y < botY; y += 2) {
      const dist = Math.abs(y / bh - centerNorm) / halfNorm;
      const env = Math.max(0, 1 - dist * dist);
      const jitter = (hash(seed + salt + y * 13) - 0.5) * 2;
      const wave = Math.sin(y * 0.22 + nowSec * 18) * 0.45 + jitter * 0.75;
      const dx = wave * SHEAR_MAX * intensity * env;

      drawWrappedStrip(srcCanvas, y, 2, dx);

      // Strong chroma separation inside the distorted tracking band.
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 0.52 * env;
      drawWrappedStrip(redCanvas, y, 2, dx - CHROMA_SHIFT * 2.6 * env);
      drawWrappedStrip(cyanCanvas, y, 2, dx + CHROMA_SHIFT * 2.6 * env);
      ctx.restore();

      // Static snow streaks scattered inside the tearing core.
      if (env > 0.25 && hash(seed + salt + y * 19 + 5) < 0.78) {
        const sx = hash(seed + salt + y * 19 + 6) * bw;
        const sw = (18 + hash(seed + salt + y * 19 + 7) * 145) * env;
        const bright = hash(seed + salt + y * 19 + 8) > 0.25;
        ctx.fillStyle = bright
          ? `rgba(232, 248, 255, ${0.38 + env * 0.52})`
          : `rgba(12, 16, 28, ${0.55 * env})`;
        ctx.fillRect(sx, y, sw, 2);
      }
    }
  };

  drawTrackingBand(bandCenter, bandHalf, 1.0, 100);
  drawTrackingBand(subCenter, subHalf, 0.58, 500);

  // 4. Bottom head-switching noise zone (classic bottom 6% VHS horizontal tear).
  const headTop = Math.floor(bh * 0.935);
  for (let y = headTop; y < bh; y += 2) {
    const f = (y - headTop) / Math.max(1, bh - headTop);
    const dx = (hash(seed + 900 + y * 7) - 0.35) * 44 * (0.4 + f);
    drawWrappedStrip(srcCanvas, y, 2, dx);
    if (hash(seed + 950 + y) < 0.65) {
      ctx.fillStyle = `rgba(215, 245, 255, ${0.28 + f * 0.4})`;
      ctx.fillRect(hash(seed + 970 + y) * bw, y, 24 + hash(seed + 980 + y) * 90, 2);
    }
  }

  // 5. Stray bright magnetic tape dropout streaks across the full picture.
  for (let i = 0; i < DROPOUT_COUNT; i++) {
    const k = seed + 1200 + i * 9;
    const x = hash(k) * bw;
    const y = Math.floor(hash(k + 1) * bh);
    const len = 8 + hash(k + 2) * 58;
    ctx.fillStyle =
      hash(k + 3) > 0.2
        ? `rgba(244, 252, 255, ${0.35 + hash(k + 4) * 0.55})`
        : `rgba(82, 240, 255, ${0.4 + hash(k + 4) * 0.4})`;
    ctx.fillRect(x, y, len, 1.4);
  }

  // 6. Pre-baked CRT scanlines.
  ctx.globalAlpha = 1;
  ctx.drawImage(scanCanvas, 0, 0);

  // Update VCR OSD timecode & tracking signal meter.
  if (timecodeEl) {
    const totalSec = Math.floor(14 * 60 + nowSec);
    const mins = String(Math.floor(totalSec / 60) % 60).padStart(2, '0');
    const secs = String(totalSec % 60).padStart(2, '0');
    const frms = String(tick % 30).padStart(2, '0');
    timecodeEl.textContent = `SP   00:${mins}:${secs}:${frms}`;
  }
  const activeCount = Math.max(2, Math.min(10, Math.round(5.5 + Math.sin(nowSec * 3.1) * 3.2 + (hash(seed + 4) - 0.5) * 2)));
  for (let i = 0; i < meterBars.length; i++) {
    meterBars[i].classList.toggle('on', i < activeCount);
  }
}

new ResizeObserver(layout).observe(hero);
layout();

sourceImg.onload = () => {
  imageReady = true;
  bakeBuffers();
  render(performance.now() / 1000);
};
sourceImg.src = IMAGE_SRC;

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
render(0);
requestAnimationFrame(frame);
