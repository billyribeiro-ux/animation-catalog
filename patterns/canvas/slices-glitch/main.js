/**
 * Horizontal slices glitching on a 2D canvas.
 *
 * Pre-renders a crisp poster artwork into an offscreen buffer and slices it into variable-height
 * horizontal bands. On a stepped rhythmic glitch clock blended with a travelling fracture wave,
 * strips shear dramatically left and right beyond the architectural poster frame into the light
 * paper margin, occasionally swap vertical rows, reveal cobalt/vermilion register slivers in
 * their exposed gaps and draw displacement ticks in the gutter.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SLICE_COUNT = 28; // variable-height horizontal strips dividing the artwork
const GLITCH_FPS = 5.5; // stepped rearrangements per second
const MAX_SHEAR = 92; // max horizontal displacement in CSS pixels
const SWAP_CHANCE = 0.26; // probability an active slice pulls pixels from a neighbor row
const ECHO_COUNT = 5; // translucent ghost strips projected horizontally
const IMAGE_SRC = '/assets/abstract-08.jpg';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const activeEl = document.querySelector('[data-active]');
const shearEl = document.querySelector('[data-shear]');
const phaseEl = document.querySelector('[data-phase]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
const poster = { x: 0, y: 0, w: 1, h: 1 };

const srcCanvas = document.createElement('canvas');
const srcCtx = srcCanvas.getContext('2d');
let srcW = 420;
let srcH = 300;

const sourceImg = new Image();
let imageReady = false;

const ACCENTS = ['#1e4bff', '#e83820', '#101116'];

function hash(n) {
  let x = (n | 0) * 1664525 + 1013904223;
  x ^= x >>> 13;
  x = Math.imul(x, 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

// Pre-computed normalized slice geometry (mix of bold blocks and razor-thin tear strips).
const slices = [];
{
  const weights = [];
  let sum = 0;
  for (let i = 0; i < SLICE_COUNT; i++) {
    const thin = i % 4 === 1 || i % 7 === 0;
    const w = thin ? 0.32 + hash(i * 13 + 7) * 0.42 : 0.85 + hash(i * 13 + 11) * 1.45;
    weights.push(w);
    sum += w;
  }
  let acc = 0;
  for (let i = 0; i < SLICE_COUNT; i++) {
    const h = weights[i] / sum;
    slices.push({
      y0: acc,
      h,
      mid: acc + h * 0.5,
      bias: hash(i * 23 + 3),
    });
    acc += h;
  }
}

function bakeSource() {
  srcCanvas.width = srcW;
  srcCanvas.height = srcH;
  srcCtx.fillStyle = '#141720';
  srcCtx.fillRect(0, 0, srcW, srcH);

  if (imageReady) {
    const scale = Math.max(srcW / sourceImg.naturalWidth, srcH / sourceImg.naturalHeight);
    const dw = sourceImg.naturalWidth * scale;
    const dh = sourceImg.naturalHeight * scale;
    srcCtx.drawImage(sourceImg, (srcW - dw) * 0.5, (srcH - dh) * 0.5, dw, dh);
  } else {
    const g = srcCtx.createLinearGradient(0, 0, srcW, srcH);
    g.addColorStop(0, '#1e4bff');
    g.addColorStop(0.5, '#101116');
    g.addColorStop(1, '#e83820');
    srcCtx.fillStyle = g;
    srcCtx.fillRect(0, 0, srcW, srcH);
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const side = width >= 900;
  const maxW = side ? width * 0.46 : width * 0.78;
  const maxH = height * 0.74;
  let pw = maxW;
  let ph = pw * 0.86;
  if (ph > maxH) {
    ph = maxH;
    pw = ph / 0.86;
  }
  poster.w = Math.round(pw);
  poster.h = Math.round(ph);
  // Leave generous horizontal breathing room on both sides so sheared slices jut cleanly into the paper.
  poster.x = side ? Math.round(width - poster.w - width * 0.1) : Math.round((width - poster.w) * 0.5);
  poster.y = Math.round((height - poster.h) * 0.5);

  srcW = Math.min(440, Math.max(200, poster.w));
  srcH = Math.max(160, Math.round(srcW * (poster.h / Math.max(1, poster.w))));
  bakeSource();
}

function render(nowSec) {
  const step = Math.floor(nowSec * GLITCH_FPS) + 1;
  const seed = step * 733;

  // Travelling fracture focal wave + energetic burst amplitude (never collapses to 0).
  const waveCenter = ((nowSec * 0.48 + 0.18) % 1.2) - 0.1;
  const burst = 0.62 + 0.38 * Math.abs(Math.sin(nowSec * 2.1 + 0.4));

  const { x, y, w, h } = poster;

  // 1. Light gallery paper backdrop.
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#f2efe8';
  ctx.fillRect(0, 0, width, height);

  // Clean structural registration frame behind the fractured poster.
  ctx.strokeStyle = 'rgba(16, 17, 22, 0.22)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);

  // Subtle corner crop marks.
  const m = 12;
  ctx.strokeStyle = '#101116';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x - m, y);
  ctx.lineTo(x, y);
  ctx.lineTo(x, y - m);
  ctx.moveTo(x + w + m, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y - m);
  ctx.moveTo(x - m, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + h + m);
  ctx.moveTo(x + w + m, y + h);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + w, y + h + m);
  ctx.stroke();

  let activeCount = 0;
  let peakShear = 0;

  // 2. Render each horizontal slice with shear, vertical row swap and exposed register sliver.
  for (let i = 0; i < SLICE_COUNT; i++) {
    const s = slices[i];
    const k = seed + i * 37;
    const dy = Math.round(y + s.y0 * h);
    const dh = Math.max(2, Math.ceil(s.h * h) + 1);

    const dist = Math.abs(s.mid - waveCenter);
    const nearWave = Math.max(0, 1 - dist / 0.34);
    const triggered = nearWave > 0.15 || hash(k) < 0.48;

    let dx = 0;
    let srcYNorm = s.y0;

    if (triggered) {
      activeCount++;
      const dir = hash(k + 1) > 0.5 ? 1 : -1;
      const mag = (0.28 + 0.72 * hash(k + 2)) * (0.45 + nearWave * 0.75) * burst;
      dx = Math.round(dir * mag * MAX_SHEAR);
      peakShear = Math.max(peakShear, Math.abs(dx));

      if (hash(k + 3) < SWAP_CHANCE) {
        const swapOffset = (Math.floor(hash(k + 4) * 5) - 2) * 0.04;
        srcYNorm = Math.max(0, Math.min(1 - s.h, s.y0 + swapOffset));
      }

      // Draw crisp cobalt/vermilion/obsidian register bar in the gap left by the sheared slice.
      const accent = ACCENTS[Math.floor(hash(k + 5) * ACCENTS.length)];
      ctx.fillStyle = accent;
      if (dx > 0) {
        ctx.fillRect(x, dy, Math.min(w, dx), dh);
      } else if (dx < 0) {
        ctx.fillRect(x + w + dx, dy, Math.min(w, -dx), dh);
      }
    }

    const sy = Math.floor(srcYNorm * srcH);
    const sh = Math.max(1, Math.min(srcH - sy, Math.ceil(s.h * srcH)));

    ctx.drawImage(srcCanvas, 0, sy, srcW, sh, x + dx, dy, w, dh);

    // Subtle crisp edge rule on strongly sheared slices + right gutter offset tick.
    if (Math.abs(dx) > 16) {
      ctx.fillStyle = 'rgba(16, 17, 22, 0.75)';
      ctx.fillRect(x + dx, dy, w, 1);

      const tickX = x + w + 18;
      const tickLen = Math.min(46, Math.round(Math.abs(dx) * 0.48));
      ctx.fillStyle = dx > 0 ? '#1e4bff' : '#e83820';
      ctx.fillRect(tickX, dy + Math.floor(dh * 0.5), tickLen, 2);
    }
  }

  // 3. Translucent horizontal echo slivers flashing across the composition.
  for (let i = 0; i < ECHO_COUNT; i++) {
    const k = seed + 900 + i * 19;
    const s = slices[Math.floor(hash(k) * SLICE_COUNT)];
    const dy = Math.round(y + s.y0 * h);
    const dh = Math.max(2, Math.round(s.h * h * 0.55));
    const sy = Math.floor(s.y0 * srcH);
    const sh = Math.max(1, Math.min(srcH - sy, Math.ceil(s.h * srcH * 0.55)));
    const ex = Math.round((hash(k + 1) - 0.5) * 2 * MAX_SHEAR * 1.45);

    ctx.save();
    ctx.globalAlpha = 0.42;
    ctx.drawImage(srcCanvas, 0, sy, srcW, sh, x + ex, dy, w, dh);
    ctx.restore();
  }

  if (activeEl) activeEl.textContent = `${String(activeCount).padStart(2, '0')} / ${SLICE_COUNT}`;
  if (shearEl) shearEl.textContent = `${String(peakShear).padStart(2, '0')} PX`;
  if (phaseEl) phaseEl.textContent = `BURST ${String((step % 99) + 1).padStart(2, '0')}`;
}

new ResizeObserver(layout).observe(hero);
layout();

sourceImg.onload = () => {
  imageReady = true;
  bakeSource();
  render(performance.now() / 1000);
};
sourceImg.src = IMAGE_SRC;

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
render(0);
requestAnimationFrame(frame);
