/**
 * Hover image pixelate: downsamples the artwork onto a tiny offscreen canvas and blits it
 * back with imageSmoothingEnabled = false for razor-sharp pixel blocks. Hovering ramps
 * into quantization while pointer Y modulates block size and highlights the active cell.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MIN_HOVER_BLOCK = 10; // block size in CSS pixels near top of frame while hovered
const MAX_HOVER_BLOCK = 44; // block size in CSS pixels near bottom of frame while hovered
const ENTER_DURATION = 1.25; // seconds to ramp from native resolution into full pixelation
const LEAVE_DURATION = 0.6; // seconds to restore native clarity on leave
const GRID_ALPHA = 0.18; // subtle hairline grid opacity between blocks when coarse
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-pixel-stage]');
const source = stage.querySelector('[data-source]');
const canvas = stage.querySelector('[data-pixel-canvas]');
const ctx = canvas.getContext('2d');
const buffer = document.createElement('canvas');
const bctx = buffer.getContext('2d');

const statusEl = document.querySelector('[data-status]');
const blockEl = document.querySelector('[data-block]');
const gridEl = document.querySelector('[data-grid]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const state = { amount: 0, targetBlock: 24, px: 0.5, py: 0.5 };
let width = 1;
let height = 1;
let cover = { sx: 0, sy: 0, sw: 1, sh: 1 };

function computeCover() {
  if (!source.naturalWidth || !source.naturalHeight) return;
  const imgRatio = source.naturalWidth / source.naturalHeight;
  const boxRatio = width / height;
  if (imgRatio > boxRatio) {
    const sw = source.naturalHeight * boxRatio;
    cover = { sx: (source.naturalWidth - sw) / 2, sy: 0, sw, sh: source.naturalHeight };
  } else {
    const sh = source.naturalWidth / boxRatio;
    cover = { sx: 0, sy: (source.naturalHeight - sh) / 2, sw: source.naturalWidth, sh };
  }
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  computeCover();
  draw();
}

function draw() {
  if (!source.complete || !source.naturalWidth) return;
  const block = 1 + (state.targetBlock - 1) * state.amount;
  ctx.clearRect(0, 0, width, height);

  if (block <= 1.25) {
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(source, cover.sx, cover.sy, cover.sw, cover.sh, 0, 0, width, height);
    statusEl.textContent = 'CELL 01PX · NATIVE';
    blockEl.textContent = '01 px';
    gridEl.textContent = 'NATIVE';
    return;
  }

  const cols = Math.max(4, Math.round(width / block));
  const rows = Math.max(4, Math.round(height / block));
  if (buffer.width !== cols || buffer.height !== rows) {
    buffer.width = cols;
    buffer.height = rows;
  }

  bctx.imageSmoothingEnabled = true;
  bctx.clearRect(0, 0, cols, rows);
  bctx.drawImage(source, cover.sx, cover.sy, cover.sw, cover.sh, 0, 0, cols, rows);

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(buffer, 0, 0, cols, rows, 0, 0, width, height);

  const cellW = width / cols;
  const cellH = height / rows;

  if (block >= 8) {
    ctx.strokeStyle = `rgba(14, 16, 20, ${(GRID_ALPHA * Math.min(1, state.amount)).toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 1; c < cols; c++) {
      const x = Math.round(c * cellW) + 0.5;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let r = 1; r < rows; r++) {
      const y = Math.round(r * cellH) + 0.5;
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();
  }

  const activeCol = Math.min(cols - 1, Math.max(0, Math.floor(state.px * cols)));
  const activeRow = Math.min(rows - 1, Math.max(0, Math.floor(state.py * rows)));
  ctx.strokeStyle = `rgba(78, 242, 194, ${(0.95 * state.amount).toFixed(3)})`;
  ctx.lineWidth = 2;
  ctx.strokeRect(activeCol * cellW + 1, activeRow * cellH + 1, cellW - 2, cellH - 2);

  const pxNum = Math.round(block);
  statusEl.textContent = `CELL ${String(pxNum).padStart(2, '0')}PX · ${cols}×${rows}`;
  blockEl.textContent = `${String(pxNum).padStart(2, '0')} px`;
  gridEl.textContent = `${cols} × ${rows}`;
}

const blockTo = gsap.quickTo(state, 'targetBlock', { duration: 0.4, ease: 'power3.out', onUpdate: draw });
const pxTo = gsap.quickTo(state, 'px', { duration: 0.25, ease: 'power3.out', onUpdate: draw });
const pyTo = gsap.quickTo(state, 'py', { duration: 0.25, ease: 'power3.out', onUpdate: draw });

function updatePointer(event) {
  const rect = stage.getBoundingClientRect();
  const nx = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  const ny = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
  pxTo(nx);
  pyTo(ny);
  blockTo(MIN_HOVER_BLOCK + ny * (MAX_HOVER_BLOCK - MIN_HOVER_BLOCK));
}

stage.addEventListener('pointerenter', (event) => {
  updatePointer(event);
  gsap.to(state, { amount: 1, duration: ENTER_DURATION, ease: 'power2.out', overwrite: 'auto', onUpdate: draw });
});

stage.addEventListener('pointermove', updatePointer);

stage.addEventListener('pointerleave', () => {
  gsap.to(state, { amount: 0, duration: LEAVE_DURATION, ease: 'power3.out', overwrite: 'auto', onUpdate: draw });
});

new ResizeObserver(resize).observe(stage);
if (source.complete && source.naturalWidth) {
  resize();
} else {
  source.addEventListener('load', resize, { once: true });
}
