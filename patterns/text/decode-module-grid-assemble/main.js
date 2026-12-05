/**
 * Decode: module grid assemble. The word is rasterised once into a 56 × 14 module mask
 * between three QR finder marks. Modules flicker as noise, then lock into the mask in a
 * shuffled order — finders first — until the pixel headline settles. The page holds, fades
 * and decodes again on a loop, driven purely by the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'SIGNAL';
const COLS = 56; // data modules across
const ROWS = 14; // data modules down
const QUIET = 2; // quiet modules around the data area
const SCRAMBLE = 1.25; // seconds of pure noise
const DECODE = 2.3; // seconds to lock every module
const HOLD = 2.1; // seconds the settled headline holds
const FADE = 0.55; // seconds to fade before the next cycle
const FLICKER_HZ = 9; // noise flicker rate of unlocked modules
const ON = '#eaf6ec';
const FLASH = '#ffffff';
const NOISE_DIM = '#1c2921';
const NOISE_LIT = '#405c49';
// ---------------------------------------------------------------------------------------------

const LOOP = SCRAMBLE + DECODE + HOLD + FADE;
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseEl = document.querySelector('[data-phase]');
const countEl = document.querySelector('[data-count]');
const barEl = document.querySelector('[data-bar]');
const TOTAL_C = COLS + QUIET * 2;
const TOTAL_R = ROWS + QUIET * 2;
const FINDER = 8;
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const hash = (n) => {
  const s = Math.sin(n) * 43758.5453;
  return s - Math.floor(s);
};

const cells = [];
const finderOn = (i, j) =>
  i === 0 || i === 7 || j === 0 || j === 7 ||
  (i >= 2 && i <= 5 && j >= 2 && j <= 5 && (i === 2 || i === 5 || j === 2 || j === 5));

function buildMask() {
  const s = 10;
  const oc = document.createElement('canvas');
  oc.width = COLS * s;
  oc.height = ROWS * s;
  const g = oc.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let size = 100;
  g.font = `900 ${size}px "Mona Sans Var", sans-serif`;
  size = Math.min(size * ((COLS * s * 0.94) / g.measureText(WORD).width), ROWS * s * 0.84);
  g.font = `900 ${Math.round(size)}px "Mona Sans Var", sans-serif`;
  g.fillText(WORD, (COLS * s) / 2, (ROWS * s) / 2 + size * 0.05);
  const px = g.getImageData(0, 0, oc.width, oc.height).data;
  const lit = (x, y) =>
    px[(Math.min(oc.height - 1, y | 0) * oc.width + Math.min(oc.width - 1, x | 0)) * 4] > 120;
  for (let r = 0; r < TOTAL_R; r++) {
    for (let c = 0; c < TOTAL_C; c++) {
      const dc = c - QUIET;
      const dr = r - QUIET;
      let kind = 'quiet';
      let target = false;
      const fx = dc < FINDER ? 0 : dc >= COLS - FINDER ? COLS - FINDER : -1;
      const fy = dr < FINDER ? 0 : dr >= ROWS - FINDER ? ROWS - FINDER : -1;
      if (fx >= 0 && fy >= 0) {
        kind = 'finder';
        target = finderOn(dc - fx, dr - fy);
      } else if (dc >= 0 && dc < COLS && dr >= 0 && dr < ROWS) {
        kind = 'data';
        const x0 = dc * s;
        const y0 = dr * s;
        target =
          lit(x0 + s / 2, y0 + s / 2) ||
          lit(x0 + s * 0.22, y0 + s * 0.5) ||
          lit(x0 + s * 0.78, y0 + s * 0.5);
      }
      cells.push({ c, r, kind, target, locked: false, lockedAt: 0 });
    }
  }
}

let order = [];
let TARGETS = 0;
function buildOrder() {
  const finders = [];
  const data = [];
  cells.forEach((cell, i) => {
    if (!cell.target) return;
    (cell.kind === 'finder' ? finders : data).push(i);
  });
  for (let i = data.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [data[i], data[j]] = [data[j], data[i]];
  }
  order = finders.concat(data);
  TARGETS = order.length;
}

let cellPx = 12;
function layout() {
  const w = Math.max(1, canvas.clientWidth);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(((w * TOTAL_R) / TOTAL_C) * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cellPx = w / TOTAL_C;
}

let lockCursor = 0;
let lastT = 0;
function render(nowMs) {
  const t = (nowMs / 1000) % LOOP;
  if (t < lastT) {
    lockCursor = 0;
    for (const cell of cells) cell.locked = false;
  }
  lastT = t;

  let alpha = 1;
  let wanted = 0;
  if (t >= SCRAMBLE + DECODE + HOLD) {
    wanted = TARGETS;
    alpha = Math.max(0, 1 - (t - SCRAMBLE - DECODE - HOLD) / FADE);
  } else if (t >= SCRAMBLE + DECODE) {
    wanted = TARGETS;
  } else if (t >= SCRAMBLE) {
    const p = (t - SCRAMBLE) / DECODE;
    wanted = Math.round((1 - (1 - p) * (1 - p)) * TARGETS);
  }
  while (lockCursor < wanted) {
    const cell = cells[order[lockCursor]];
    cell.locked = true;
    cell.lockedAt = nowMs;
    lockCursor++;
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const step = Math.floor(t * FLICKER_HZ);
  ctx.globalAlpha = alpha;
  const noiseUntil = SCRAMBLE + DECODE + HOLD;
  for (const cell of cells) {
    if (cell.kind === 'quiet') continue;
    let color = null;
    if (cell.locked) {
      color = nowMs - cell.lockedAt < 130 ? FLASH : ON;
    } else if (t < noiseUntil) {
      const threshold = cell.kind === 'finder' ? 0.42 : 0.5;
      const flick = hash(cell.c * 12.9898 + cell.r * 78.233 + step * 37.719) > threshold;
      color = flick ? NOISE_LIT : NOISE_DIM;
    } else {
      continue;
    }
    ctx.fillStyle = color;
    ctx.fillRect(cell.c * cellPx + 1, cell.r * cellPx + 1, cellPx - 2, cellPx - 2);
  }
  ctx.globalAlpha = 1;

  const phase =
    t < SCRAMBLE ? 'SCRAMBLING' : t < SCRAMBLE + DECODE ? 'DECODING' : t < noiseUntil ? 'LOCKED' : 'RESET';
  if (phaseEl.dataset.v !== phase) {
    phaseEl.textContent = phase;
    phaseEl.dataset.v = phase;
  }
  barEl.style.transform = `scaleX(${lockCursor / TARGETS})`;
  countEl.textContent = `${lockCursor}/${TARGETS}`;
}

await document.fonts.load('900 100px "Mona Sans Var"');
await document.fonts.ready;
buildMask();
buildOrder();
new ResizeObserver(layout).observe(canvas);
layout();

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
