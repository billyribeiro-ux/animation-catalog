/**
 * Image evaporate: samples an artwork into a grid of colored pigment motes and drives an
 * upward-drifting evaporation wave as a pure function of wall-clock time.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-05.jpg';
const SAMPLE_COLS = 72; // horizontal sample resolution across the artwork
const SAMPLE_ROWS = 48; // vertical sample resolution across the artwork
const CYCLE_DURATION = 4.6; // seconds for a full evaporate-and-condense loop
const RISE_HEIGHT = 240; // maximum vertical lift in px at 720p
const DRIFT_X = 42; // horizontal thermal curl amplitude in px
const EDGE_NOISE = 0.16; // jaggedness of the evaporation front (0..0.3)
const WARMUP = 0.45; // seconds into the cycle at initial paint
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const copy = document.querySelector('.copy');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let unit = 1;
const frame = { x: 0, y: 0, w: 0, h: 0 };

const img = new Image();
img.src = IMAGE_SRC;
let ready = false;

// Flat typed arrays for zero-allocation frame updates.
const count = SAMPLE_COLS * SAMPLE_ROWS;
const cellU = new Float32Array(count);
const cellV = new Float32Array(count);
const cellNoise = new Float32Array(count);
const cellSpeed = new Float32Array(count);
const cellPhase = new Float32Array(count);
const cellSize = new Float32Array(count);
const cellColor = new Array(count);

let seed = 419;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function sampleImage() {
  const off = document.createElement('canvas');
  off.width = SAMPLE_COLS;
  off.height = SAMPLE_ROWS;
  const octx = off.getContext('2d');
  octx.drawImage(img, 0, 0, SAMPLE_COLS, SAMPLE_ROWS);
  const data = octx.getImageData(0, 0, SAMPLE_COLS, SAMPLE_ROWS).data;

  let idx = 0;
  for (let row = 0; row < SAMPLE_ROWS; row++) {
    for (let col = 0; col < SAMPLE_COLS; col++) {
      const p = idx * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      cellU[idx] = (col + 0.5) / SAMPLE_COLS;
      cellV[idx] = (row + 0.5) / SAMPLE_ROWS;
      const wave =
        Math.sin(col * 0.23 + row * 0.11) * 0.45 +
        Math.cos(col * 0.51 - row * 0.17) * 0.35 +
        (rand() - 0.5) * 0.6;
      cellNoise[idx] = wave * EDGE_NOISE;
      cellSpeed[idx] = 0.72 + rand() * 0.68;
      cellPhase[idx] = rand() * Math.PI * 2;
      cellSize[idx] = 0.68 + rand() * 0.65;
      cellColor[idx] = `rgb(${r},${g},${b})`;
      idx++;
    }
  }
  ready = true;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.65, Math.min(1.25, Math.min(width / 1280, height / 720)));

  const box = copy.getBoundingClientRect();
  const margin = Math.round(56 * unit);
  const leftEdge = Math.max(width * 0.44, box.right + margin);
  const availW = Math.max(220, width - leftEdge - margin);
  const targetH = Math.min(height * 0.56, availW * 0.66);
  const targetW = Math.min(availW, targetH * 1.52);

  frame.w = Math.round(targetW);
  frame.h = Math.round(targetW / 1.52);
  frame.x = Math.round(leftEdge + (availW - frame.w) * 0.5);
  frame.y = Math.round(height * 0.61 - frame.h * 0.5);
}

// Smooth evaporation front sweeping downward from top (0.12) to 0.76, then condensing back.
function frontAt(cyclePhase) {
  if (cyclePhase < 0.64) {
    const k = cyclePhase / 0.64;
    const ease = k < 0.5 ? 2 * k * k : 1 - ((-2 * k + 2) ** 2) / 2;
    return 0.14 + ease * 0.64;
  }
  const k = (cyclePhase - 0.64) / 0.36;
  const ease = k * k * (3 - 2 * k);
  return 0.78 - ease * 0.64;
}

function render(nowSec) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#f3efe8';
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural mat frame around where the artwork sits.
  const pad = Math.round(14 * unit);
  ctx.strokeStyle = 'rgba(23, 21, 18, 0.14)';
  ctx.lineWidth = 1;
  ctx.strokeRect(frame.x - pad + 0.5, frame.y - pad + 0.5, frame.w + pad * 2 - 1, frame.h + pad * 2 - 1);

  if (!ready) return;

  const t = nowSec + WARMUP;
  const cyclePhase = (t % CYCLE_DURATION) / CYCLE_DURATION;
  const front = frontAt(cyclePhase);

  // Draw the intact lower portion of the artwork clipped cleanly below the undulating front.
  ctx.save();
  ctx.beginPath();
  const steps = 40;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const col = u * SAMPLE_COLS;
    const ridge = (Math.sin(col * 0.23 + front * 6) * 0.45 + Math.cos(col * 0.51) * 0.25) * EDGE_NOISE;
    const yCut = frame.y + Math.max(0, Math.min(1, front + ridge)) * frame.h;
    const px = frame.x + u * frame.w;
    if (i === 0) ctx.moveTo(px, yCut);
    else ctx.lineTo(px, yCut);
  }
  ctx.lineTo(frame.x + frame.w, frame.y + frame.h);
  ctx.lineTo(frame.x, frame.y + frame.h);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(img, frame.x, frame.y, frame.w, frame.h);
  ctx.restore();

  // Draw evaporating pigment motes lifting upward from the dissolved upper region.
  const cellW = frame.w / SAMPLE_COLS;
  const cellH = frame.h / SAMPLE_ROWS;
  const maxLift = RISE_HEIGHT * unit;
  const driftAmp = DRIFT_X * unit;

  for (let i = 0; i < count; i++) {
    const threshold = cellV[i] + cellNoise[i];
    const depth = front - threshold;
    if (depth <= -0.04) continue;

    // Normalize how far this particle has evaporated (0 at the front, >0 above it).
    const progress = Math.max(0, Math.min(1.15, (depth + 0.04) * 1.45));
    const lift = progress * progress * maxLift * cellSpeed[i];
    const swirl =
      Math.sin(progress * 5.2 + cellPhase[i] + t * 1.4) * driftAmp * progress +
      Math.cos(progress * 2.7 - cellPhase[i]) * driftAmp * 0.45 * progress;

    const px = frame.x + cellU[i] * frame.w + swirl;
    const py = frame.y + cellV[i] * frame.h - lift;

    const alpha = Math.max(0, Math.min(1, 1 - progress * 0.92));
    if (alpha <= 0.02) continue;

    const scale = cellSize[i] * (1 + progress * 0.35) * (1 - progress * 0.38);
    const w = Math.max(1.5, cellW * scale * 1.15);
    const h = Math.max(1.5, cellH * scale * 1.15);

    ctx.globalAlpha = alpha;
    ctx.fillStyle = cellColor[i];
    ctx.fillRect(px - w * 0.5, py - h * 0.5, w, h);
  }

  ctx.globalAlpha = 1;
}

let startTime = performance.now();
function loop(now) {
  render((now - startTime) / 1000);
  requestAnimationFrame(loop);
}

new ResizeObserver(layout).observe(hero);
layout();

img.onload = () => {
  sampleImage();
  startTime = performance.now();
  render(0);
};
if (img.complete && img.naturalWidth > 0) {
  sampleImage();
  render(0);
}
requestAnimationFrame(loop);
