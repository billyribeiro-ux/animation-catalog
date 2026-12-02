/**
 * Datamosh effect on an image via 2D canvas macroblock P-frame feedback.
 *
 * Maintains a compact 400×250 offscreen framebuffer divided into 16×16 MPEG macroblocks.
 * Each wall-clock P-frame step copies active blocks from slightly shifted source coordinates
 * in the previous framebuffer along a coherent flow field, recursively smearing textures and
 * injecting occasional YUV chroma quantization artifacts until the cycle resets on an I-frame.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BLOCK_SIZE = 16; // px size of each macroblock in the offscreen buffer
const STEP_FPS = 18; // P-frame feedback iterations per second
const CYCLE_SEC = 3.8; // seconds before a fresh I-frame resets the melt
const WARMUP_SEC = 0.42; // initial melt already visible on load
const VECTOR_STRENGTH = 11; // max px displacement per P-frame step
const CHROMA_CHANCE = 0.055; // chance an active block gets a YUV chroma artifact
const IMAGE_SRC = '/assets/abstract-05.jpg';
// ---------------------------------------------------------------------------------------------

const BUF_W = 400;
const BUF_H = 256;
const COLS = Math.floor(BUF_W / BLOCK_SIZE);
const ROWS = Math.floor(BUF_H / BLOCK_SIZE);
const TOTAL_STEPS = Math.max(1, Math.round(CYCLE_SEC * STEP_FPS));

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ftypeEl = document.querySelector('[data-ftype]');
const stepEl = document.querySelector('[data-step]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
const frameBox = { x: 0, y: 0, w: 1, h: 1 };

// Pre-allocated offscreen canvases for I-frame source and P-frame ping-pong feedback.
const srcCanvas = document.createElement('canvas');
srcCanvas.width = BUF_W;
srcCanvas.height = BUF_H;
const srcCtx = srcCanvas.getContext('2d');

const workCanvas = document.createElement('canvas');
workCanvas.width = BUF_W;
workCanvas.height = BUF_H;
const workCtx = workCanvas.getContext('2d');

const prevCanvas = document.createElement('canvas');
prevCanvas.width = BUF_W;
prevCanvas.height = BUF_H;
const prevCtx = prevCanvas.getContext('2d');

const CHROMA_TINTS = [
  'rgba(255, 42, 178, 0.34)',
  'rgba(58, 255, 118, 0.32)',
  'rgba(28, 224, 255, 0.3)',
  'rgba(255, 198, 38, 0.28)',
];

const sourceImg = new Image();
let imageReady = false;
let currentCycle = -1;
let currentStep = 0;

function hash(n) {
  let x = (n | 0) * 1664525 + 1013904223;
  x ^= x >>> 13;
  x = Math.imul(x, 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function bakeSource() {
  srcCtx.fillStyle = '#2a2621';
  srcCtx.fillRect(0, 0, BUF_W, BUF_H);
  if (imageReady) {
    const scale = Math.max(BUF_W / sourceImg.naturalWidth, BUF_H / sourceImg.naturalHeight);
    const dw = sourceImg.naturalWidth * scale;
    const dh = sourceImg.naturalHeight * scale;
    srcCtx.drawImage(sourceImg, (BUF_W - dw) * 0.5, (BUF_H - dh) * 0.5, dw, dh);
  } else {
    const g = srcCtx.createLinearGradient(0, 0, BUF_W, BUF_H);
    g.addColorStop(0, '#c86432');
    g.addColorStop(0.5, '#e2b580');
    g.addColorStop(1, '#1e283a');
    srcCtx.fillStyle = g;
    srcCtx.fillRect(0, 0, BUF_W, BUF_H);
  }
}

function resetKeyframe() {
  workCtx.globalCompositeOperation = 'source-over';
  workCtx.globalAlpha = 1;
  workCtx.drawImage(srcCanvas, 0, 0);
  currentStep = 0;
}

function stepMosh(stepIndex, cycleIndex) {
  prevCtx.drawImage(workCanvas, 0, 0);

  const phase = stepIndex * 0.14 + cycleIndex * 1.9;
  // Two active horizontal/diagonal sweep zones move across the frame each cycle.
  const bandA = ((stepIndex * 0.024 + cycleIndex * 0.37) % 1) * ROWS;
  const bandB = ((0.65 - stepIndex * 0.019 + cycleIndex * 0.53) % 1 + 1) % 1 * ROWS;
  const progress = stepIndex / TOTAL_STEPS;

  for (let row = 0; row < ROWS; row++) {
    const distA = Math.abs(row - bandA);
    const distB = Math.abs(row - bandB);
    const inBand = distA < 3.4 || distB < 2.6;

    for (let col = 0; col < COLS; col++) {
      const k = cycleIndex * 10007 + stepIndex * 389 + row * 31 + col * 17;
      const rnd = hash(k);

      // Select coherent sweeping motion-vector bands plus scattered macroblock drift.
      const waveMask = Math.sin(col * 0.34 - phase) * Math.cos(row * 0.42 + phase * 0.7);
      const active = inBand ? rnd < 0.78 : waveMask > 0.25 && rnd < 0.38 + progress * 0.26;
      if (!active) continue;

      const dx = col * BLOCK_SIZE;
      const dy = row * BLOCK_SIZE;

      // Coherent directional motion vectors (horizontal pan + diagonal curl).
      const angle = Math.sin(row * 0.35 + phase * 0.6) * 0.65 + (inBand ? 0 : 0.9);
      const mag = (0.45 + hash(k + 3) * 0.75) * VECTOR_STRENGTH;
      const vx = Math.round(Math.cos(angle) * mag * (row % 5 === 0 ? -1 : 1));
      const vy = Math.round(Math.sin(angle) * mag * 0.65);

      const sx = Math.max(0, Math.min(BUF_W - BLOCK_SIZE, dx - vx));
      const sy = Math.max(0, Math.min(BUF_H - BLOCK_SIZE, dy - vy));

      workCtx.drawImage(prevCanvas, sx, sy, BLOCK_SIZE, BLOCK_SIZE, dx, dy, BLOCK_SIZE, BLOCK_SIZE);

      // Occasional horizontal macroblock run repeat (classic corrupted P-frame streak).
      if (inBand && hash(k + 5) < 0.14 && col + 2 < COLS) {
        workCtx.drawImage(prevCanvas, sx, sy, BLOCK_SIZE, BLOCK_SIZE, dx + BLOCK_SIZE, dy, BLOCK_SIZE, BLOCK_SIZE);
      }

      // Authentic YUV chroma quantization tint on a small fraction of corrupted blocks.
      if (hash(k + 9) < CHROMA_CHANCE) {
        workCtx.fillStyle = CHROMA_TINTS[Math.floor(hash(k + 11) * CHROMA_TINTS.length)];
        workCtx.fillRect(dx, dy, BLOCK_SIZE, BLOCK_SIZE);
      }
    }
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const side = width >= 900;
  const maxW = side ? width * 0.56 : width * 0.88;
  const maxH = height * 0.74;
  let fw = maxW;
  let fh = fw * (BUF_H / BUF_W);
  if (fh > maxH) {
    fh = maxH;
    fw = fh * (BUF_W / BUF_H);
  }
  frameBox.w = Math.round(fw);
  frameBox.h = Math.round(fh);
  frameBox.x = side ? Math.round(width - frameBox.w - width * 0.05) : Math.round((width - frameBox.w) * 0.5);
  frameBox.y = Math.round((height - frameBox.h) * 0.5);
}

function render(nowSec) {
  const t = nowSec + WARMUP_SEC;
  const cycle = Math.floor(t / CYCLE_SEC);
  const localTime = t - cycle * CYCLE_SEC;
  const targetStep = Math.min(TOTAL_STEPS, Math.floor(localTime * STEP_FPS));

  if (cycle !== currentCycle || targetStep < currentStep) {
    currentCycle = cycle;
    resetKeyframe();
  }

  // Advance simulation cleanly to wall-clock target step (handles low software FPS reliably).
  let guard = 0;
  while (currentStep < targetStep && guard < 32) {
    currentStep++;
    stepMosh(currentStep, currentCycle);
    guard++;
  }

  // 1. Editorial light paper backdrop.
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#efece6';
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural grid hairlines framing the artboard.
  const { x, y, w, h } = frameBox;
  ctx.strokeStyle = 'rgba(19, 19, 17, 0.1)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - 24, y);
  ctx.lineTo(x + w + 24, y);
  ctx.moveTo(x - 24, y + h);
  ctx.lineTo(x + w + 24, y + h);
  ctx.moveTo(x, y - 24);
  ctx.lineTo(x, y + h + 24);
  ctx.moveTo(x + w, y - 24);
  ctx.lineTo(x + w, y + h + 24);
  ctx.stroke();

  // 2. Crisp nearest-neighbor blit of the datamoshed macroblock buffer.
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(workCanvas, x, y, w, h);
  ctx.restore();

  // 3. Thin border & subtle macroblock drift marker ticks along top/bottom rail.
  ctx.strokeStyle = '#131311';
  ctx.lineWidth = 1.25;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

  const progress = currentStep / TOTAL_STEPS;
  const barY = y + h + 14;
  ctx.fillStyle = 'rgba(19, 19, 17, 0.14)';
  ctx.fillRect(x, barY, w, 3);
  ctx.fillStyle = '#d6361b';
  ctx.fillRect(x, barY, Math.round(w * progress), 3);

  // Active macroblock coordinate highlight ticks along the right edge.
  const bandRowA = Math.floor(((currentStep * 0.024 + currentCycle * 0.37) % 1) * ROWS);
  const tickY = y + ((bandRowA + 0.5) / ROWS) * h;
  ctx.fillStyle = '#d6361b';
  ctx.fillRect(x + w + 8, tickY - 8, 4, 16);

  if (ftypeEl) ftypeEl.textContent = currentStep <= 2 ? 'I-FRAME (RESET)' : 'P-FRAME (DROP)';
  if (stepEl) {
    stepEl.textContent = `${String(currentStep).padStart(3, '0')} / ${String(TOTAL_STEPS).padStart(3, '0')}`;
  }
}

bakeSource();
resetKeyframe();
new ResizeObserver(layout).observe(hero);
layout();

sourceImg.onload = () => {
  imageReady = true;
  bakeSource();
  currentCycle = -1;
  render(performance.now() / 1000);
};
sourceImg.src = IMAGE_SRC;

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
render(0);
requestAnimationFrame(frame);
