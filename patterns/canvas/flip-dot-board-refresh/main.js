/**
 * Flip-dot board. A grid of electromagnetic discs, each showing a black or a yellow face;
 * repainting a message flips only the discs that change, top-to-bottom with a small
 * per-column ripple, and every flip is drawn as a disc squashing edge-on and re-emerging on
 * its other face. Messages are rasterised once per cycle from text on an offscreen canvas;
 * a two-row progress strip sweeps toward the next refresh so the board always twitches.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 84;
const ROWS = 21;
const MSG_ROWS = 18;       // top rows that carry the message (strip lives below)
const CYCLE = 3.1;         // seconds between repaints
const FLIP_S = 0.14;       // seconds one disc flip takes
const ROW_DELAY = 0.016;   // seconds between row ripples in a repaint
const COL_DELAY = 0.0012;  // extra per-column delay in a repaint
const BOOT_AT = 0.9;       // seconds when the first message lands
// -----------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const readout = document.querySelector('[data-readout]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const MESSAGES = [
  ['MIND', 'THE GAP'],
  ['07:42  BERLIN HBF'],
  ['PLATFORM 2'],
  ['SERVICE', 'EVERY 4 MIN'],
  ['PLEASE STAND CLEAR'],
  ['LINE 4 · CIRCLE'],
];

const N = COLS * ROWS;
const cur = new Uint8Array(N);
const want = new Uint8Array(N);
const flipAt = new Float64Array(N);
const flipStart = new Float64Array(N).fill(-1);

let pitch = 10, sprOn = null, sprOff = null, innerW = 100, innerH = 100;

function makeSprite(face) {
  const s = Math.max(4, Math.round(pitch * DPR));
  const cv = document.createElement('canvas');
  cv.width = s;
  cv.height = s;
  const a = cv.getContext('2d');
  a.beginPath();
  const r = s * 0.42;
  a.arc(s / 2, s / 2, r, 0, Math.PI * 2);
  if (face) {
    const g = a.createRadialGradient(s * 0.42, s * 0.36, r * 0.15, s / 2, s / 2, r);
    g.addColorStop(0, '#ffe479');
    g.addColorStop(0.65, '#ffcb2f');
    g.addColorStop(1, '#d99a0c');
    a.fillStyle = g;
    a.fill();
  } else {
    a.fillStyle = '#1a1c20';
    a.fill();
    a.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    a.lineWidth = Math.max(1, s * 0.04);
    a.stroke();
  }
  return cv;
}

function layout() {
  innerW = Math.max(200, canvas.clientWidth || 300);
  pitch = innerW / COLS;
  innerH = pitch * ROWS;
  canvas.width = Math.round(innerW * DPR);
  canvas.height = Math.round(innerH * DPR);
  canvas.style.height = `${innerH}px`;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#08090b';
  ctx.fillRect(0, 0, innerW, innerH);
  sprOn = makeSprite(1);
  sprOff = makeSprite(0);
  for (let i = 0; i < N; i++) {
    drawFace(i, cur[i], 1);
  }
}

function drawFace(i, face, sx) {
  const w = pitch * Math.max(0.06, sx);
  ctx.drawImage(face ? sprOn : sprOff, (i % COLS) * pitch + (pitch - w) / 2, ((i / COLS) | 0) * pitch, w, pitch);
}

// Rasterise a message into the top rows: text drawn once on an offscreen canvas, sampled per dot.
const rasterCanvas = document.createElement('canvas');
rasterCanvas.width = COLS * 6;
rasterCanvas.height = MSG_ROWS * 6;
function raster(lines) {
  const a = rasterCanvas.getContext('2d');
  a.clearRect(0, 0, rasterCanvas.width, rasterCanvas.height);
  a.fillStyle = '#fff';
  a.textAlign = 'center';
  a.textBaseline = 'middle';
  const maxW = COLS * 6 - 10;
  if (lines.length === 1) {
    let size = 56;
    a.font = `800 ${size}px "Inter Var", sans-serif`;
    const w = a.measureText(lines[0]).width;
    if (w > maxW) { size = Math.floor(size * (maxW / w)); a.font = `800 ${size}px "Inter Var", sans-serif`; }
    a.fillText(lines[0], rasterCanvas.width / 2, rasterCanvas.height / 2 + 2);
  } else {
    let size = 44;
    a.font = `800 ${size}px "Inter Var", sans-serif`;
    a.letterSpacing = '3px';
    const w = Math.max(a.measureText(lines[0]).width, a.measureText(lines[1]).width);
    if (w > maxW) { size = Math.floor(size * (maxW / w)); a.font = `800 ${size}px "Inter Var", sans-serif`; }
    a.fillText(lines[0], rasterCanvas.width / 2, rasterCanvas.height * 0.29);
    a.fillText(lines[1], rasterCanvas.width / 2, rasterCanvas.height * 0.75);
    a.letterSpacing = '0px';
  }
  const img = a.getImageData(0, 0, rasterCanvas.width, rasterCanvas.height).data;
  for (let r = 0; r < MSG_ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const on = img[((r * 6 + 3) * rasterCanvas.width + c * 6 + 3) * 4 + 3] > 110 ? 1 : 0;
      want[r * COLS + c] = on;
    }
  }
}

function schedulePaint(now, ripple) {
  for (let i = 0; i < MSG_ROWS * COLS; i++) {
    if (cur[i] !== want[i]) {
      const r = (i / COLS) | 0;
      const c = i % COLS;
      flipAt[i] = now + (ripple ? r * ROW_DELAY + c * COL_DELAY + Math.random() * 0.01 : 0);
    }
  }
}

document.fonts.load('800 56px "Inter Var"');
document.fonts.load('800 44px "Inter Var"');

new ResizeObserver(layout).observe(canvas.parentElement);
layout();

// Boot: diagonal stripes ripple the whole board on.
for (let i = 0; i < N; i++) {
  const r = (i / COLS) | 0;
  const c = i % COLS;
  want[i] = (c + r) % 9 < 4 ? 1 : 0;
  flipAt[i] = 0.06 + (c + r) * 0.005;
}

let lastMsg = -1;
let lastSecond = -1;
let moves = 0;

function frame(nowMs) {
  const now = nowMs / 1000;
  moves = 0;

  if (now >= BOOT_AT) {
    const mi = Math.floor((now - BOOT_AT) / CYCLE) % MESSAGES.length;
    if (mi !== lastMsg) {
      if (lastMsg === -1) {
        // Hand the strip rows over to the progress sweep: clear the boot pattern from them.
        for (let row = MSG_ROWS; row < ROWS; row++) {
          for (let c = 0; c < COLS; c++) want[row * COLS + c] = 0;
        }
      }
      lastMsg = mi;
      raster(MESSAGES[mi]);
      schedulePaint(now, true);
    }
    // Progress strip: two rows sweeping toward the next repaint.
    const progress = (now - BOOT_AT) % CYCLE / CYCLE;
    for (let c = 0; c < COLS; c++) {
      const on = c < progress * COLS ? 1 : 0;
      for (const row of [ROWS - 2, ROWS - 1]) {
        const i = row * COLS + c;
        if (want[i] !== on) {
          want[i] = on;
          if (flipStart[i] === -1 && cur[i] !== want[i]) flipAt[i] = now;
        }
      }
    }
  }

  for (let i = 0; i < N; i++) {
    if (flipStart[i] === -1) {
      if (cur[i] !== want[i] && now >= flipAt[i]) flipStart[i] = now;
    } else {
      const p = (now - flipStart[i]) / FLIP_S;
      if (p >= 1) {
        cur[i] = want[i];
        flipStart[i] = -1;
        drawFace(i, cur[i], 1);
      } else {
        moves++;
        const sx = Math.abs(Math.cos(p * Math.PI));
        drawFace(i, p < 0.5 ? cur[i] : want[i], sx);
      }
    }
  }

  const text = now < BOOT_AT ? 'boot sweep' : `next repaint in ${(CYCLE - ((now - BOOT_AT) % CYCLE)).toFixed(1)} s · ${moves} discs moving`;
  if (text !== readout.textContent) readout.textContent = text;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
