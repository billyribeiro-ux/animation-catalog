/**
 * Pixel corruption burst: crisp archival typography is cached to an offscreen 2D canvas and
 * briefly torn apart by grid-snapped macroblock shifts, coarse pixel mosaics and color-channel
 * dropouts before error-correction repairs the frame back to sharp lettering.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRID_SIZE = 8; // pixel quantization grid for corrupted blocks
const MAX_BLOCKS = 46; // peak corrupted macroblocks during a burst
const BURST_DURATION = 2.05; // seconds of corruption and progressive repair per cycle
const REST_DURATION = 0.55; // seconds of pristine repaired lettering between bursts
const STEP_INTERVAL = 0.13; // seconds between fresh macroblock corruption patterns
const SHIFT_RANGE = 52; // max horizontal pixel offset for displaced macroblocks
// ---------------------------------------------------------------------------------------------

const CYCLE = BURST_DURATION + REST_DURATION;
const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const modeOut = document.querySelector('[data-mode]');
const blocksOut = document.querySelector('[data-blocks]');
const integrityOut = document.querySelector('[data-integrity]');
const triggerBtn = document.querySelector('[data-trigger]');

const sourceCanvas = document.createElement('canvas');
const sourceCtx = sourceCanvas.getContext('2d');
const patchCanvas = document.createElement('canvas');
const patchCtx = patchCanvas.getContext('2d');
patchCanvas.width = 24;
patchCanvas.height = 16;

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const ARTIFACT_COLORS = ['#e02475', '#0098cc', '#131417', '#f4f3ef', '#68cc14'];

let width = 1;
let height = 1;
let textBounds = { x: 0, y: 0, w: 1, h: 1 };
let timeBias = 0.28;
let lastStep = -1;

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

const snap = (v) => Math.round(v / GRID_SIZE) * GRID_SIZE;

function drawSource() {
  sourceCanvas.width = Math.round(width * DPR);
  sourceCanvas.height = Math.round(height * DPR);
  sourceCtx.setTransform(DPR, 0, 0, DPR, 0, 0);

  sourceCtx.fillStyle = '#f4f3ef';
  sourceCtx.fillRect(0, 0, width, height);

  // Subtle registration grid marks inside the gallery frame.
  sourceCtx.strokeStyle = 'rgba(19, 20, 23, 0.06)';
  sourceCtx.lineWidth = 1;
  for (let x = 48; x < width; x += 64) {
    sourceCtx.beginPath();
    sourceCtx.moveTo(x + 0.5, 0);
    sourceCtx.lineTo(x + 0.5, height);
    sourceCtx.stroke();
  }

  const headlineSize = Math.round(Math.min(width * 0.135, height * 0.34, 152));
  const subSize = Math.round(Math.max(14, Math.min(20, width * 0.018)));
  const cx = width * 0.5;
  const cy = height * 0.44;

  sourceCtx.fillStyle = '#131417';
  sourceCtx.textAlign = 'center';
  sourceCtx.textBaseline = 'middle';
  sourceCtx.font = `800 ${headlineSize}px "Mona Sans Var", sans-serif`;
  sourceCtx.fillText('LOSSY', cx, cy - headlineSize * 0.48);
  sourceCtx.fillText('ARCHIVE', cx, cy + headlineSize * 0.44);
  const measuredW = Math.min(width * 0.84, sourceCtx.measureText('ARCHIVE').width * 1.06);

  sourceCtx.font = `400 ${subSize}px "Lora Var", Georgia, serif`;
  sourceCtx.fillStyle = '#53555e';
  sourceCtx.fillText(
    'Quantized macroblocks corrupt the bitstream briefly before parity repair restores every glyph.',
    cx,
    cy + headlineSize * 1.18,
  );

  const blockH = headlineSize * 1.95;
  textBounds = {
    x: Math.max(16, cx - measuredW / 2),
    y: Math.max(16, cy - headlineSize * 0.98),
    w: Math.min(width - 32, measuredW),
    h: Math.min(height - 32, blockH),
  };
}

function layout() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  drawSource();
  lastStep = -1;
}

function render(seconds) {
  const phase = (seconds + timeBias) % CYCLE;
  const clean = phase >= BURST_DURATION;
  const stepIndex = clean ? -2 : Math.floor((seconds + timeBias) / STEP_INTERVAL);
  if (stepIndex === lastStep) return;
  lastStep = stepIndex;

  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(sourceCanvas, 0, 0, width, height);

  if (clean) {
    modeOut.textContent = 'VERIFIED';
    blocksOut.textContent = '00';
    integrityOut.textContent = '100.0%';
    return;
  }

  // Envelope: quick corruption onset, peak fault plateau, then progressive block repair.
  const u = phase / BURST_DURATION;
  let intensity = 1;
  if (u < 0.14) intensity = u / 0.14;
  else if (u > 0.62) intensity = Math.max(0.15, (1 - u) / 0.38);
  else intensity = 0.78 + 0.22 * Math.sin(u * 26);

  const count = Math.max(4, Math.round(MAX_BLOCKS * intensity));
  ctx.imageSmoothingEnabled = false;

  for (let i = 0; i < count; i++) {
    const s = stepIndex * 97 + i * 19;
    const bw = snap(16 + hash(s + 1) * 76);
    const bh = snap(8 + hash(s + 2) * 28);
    const bx = snap(textBounds.x + hash(s + 3) * Math.max(8, textBounds.w - bw));
    const by = snap(textBounds.y + hash(s + 4) * Math.max(8, textBounds.h - bh));
    const kind = hash(s + 5);

    if (kind < 0.48) {
      // Displaced macroblock copied from a nearby coordinate on the crisp typography.
      const shiftX = snap((hash(s + 6) - 0.5) * 2 * SHIFT_RANGE);
      const shiftY = snap((hash(s + 7) - 0.5) * 16);
      const sx = Math.max(0, Math.min(width - bw, bx + shiftX));
      const sy = Math.max(0, Math.min(height - bh, by + shiftY));
      ctx.drawImage(
        sourceCanvas,
        sx * DPR,
        sy * DPR,
        bw * DPR,
        bh * DPR,
        bx,
        by,
        bw,
        bh,
      );
    } else if (kind < 0.76) {
      // Coarse quantized mosaic block downsampled and scaled back with nearest-neighbor.
      const pw = Math.max(3, Math.round(bw / 10));
      const ph = Math.max(2, Math.round(bh / 8));
      patchCtx.clearRect(0, 0, pw, ph);
      patchCtx.drawImage(
        sourceCanvas,
        bx * DPR,
        by * DPR,
        bw * DPR,
        bh * DPR,
        0,
        0,
        pw,
        ph,
      );
      ctx.drawImage(patchCanvas, 0, 0, pw, ph, bx, by, bw, bh);
    } else {
      // High-contrast codec color artifact or dropout block.
      const color = ARTIFACT_COLORS[Math.floor(hash(s + 8) * ARTIFACT_COLORS.length)];
      ctx.fillStyle = color;
      ctx.fillRect(bx, by, bw, bh);
      if (hash(s + 9) > 0.5) {
        ctx.fillStyle = '#f4f3ef';
        ctx.fillRect(bx + GRID_SIZE, by + Math.floor(bh / 2), Math.max(GRID_SIZE, bw - GRID_SIZE * 2), 2);
      }
    }
  }

  const integrity = Math.max(52, 100 - count * 1.15);
  modeOut.textContent = u > 0.62 ? 'REPAIRING' : 'CORRUPTED';
  blocksOut.textContent = String(count).padStart(2, '0');
  integrityOut.textContent = `${integrity.toFixed(1)}%`;
}

triggerBtn.addEventListener('click', () => {
  timeBias += 0.65;
  lastStep = -1;
});
stage.addEventListener('click', () => {
  timeBias += 0.65;
  lastStep = -1;
});

new ResizeObserver(layout).observe(stage);
layout();
render(0);

Promise.all([
  document.fonts.load('800 120px "Mona Sans Var"'),
  document.fonts.load('400 20px "Lora Var"'),
]).then(() => {
  layout();
  render(0);
});

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
