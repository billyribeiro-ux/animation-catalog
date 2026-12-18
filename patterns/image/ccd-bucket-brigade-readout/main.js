/**
 * CCD bucket brigade readout.
 *
 * The sensor empties itself on a clock: every charge packet shifts down one register at a
 * time, the row crossing the bottom edge is clocked out of the serial register into the
 * readout column, and drained rows turn to black silicon behind the march. When the wafer
 * is empty a verify sweep passes over it, then the frame reloads. Every pixel is a pure
 * function of the wall clock, so the loop can be warm-started and captured anywhere.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PHOTO = '/assets/abstract-08.jpg';
const COLS = 64; // serial registers across the array
const ROWS = 30; // vertical registers down the array
const LOOP = 5.6; // seconds for a full cycle: full, drain, verify, reload
const FULL_HOLD = 0.9; // seconds the charged frame holds before draining
const DRAIN_LEN = 2.1; // seconds for the whole frame to march out
const VERIFY_LEN = 1.8; // seconds of verify sweeps over the empty wafer
const REFILL_LEN = 0.8; // seconds the reload fade takes
const CHARGE_PER_CELL = 8500; // electrons in a full packet, for the counter
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const statusEl = document.querySelector('[data-status]');
const pillEl = document.querySelector('[data-pill]');
const rowsEl = document.querySelector('[data-rows]');
const chargeEl = document.querySelector('[data-charge]');

const DRAIN_START = FULL_HOLD;
const DRAIN_END = DRAIN_START + DRAIN_LEN;
const REFILL_START = DRAIN_END + VERIFY_LEN;
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

let W = 1;
let H = 1;
let wafer = { x: 0, y: 0, w: 1, h: 1 };
let grid = { x: 0, y: 0, w: 1, h: 1 };
let regY = 0;
let regH = 44;
let col = { x: 0, y: 0, w: 72, h: 1 };
let cellW = 8;
let cellH = 14;
let cells = null; // per-cell rgb sampled from the photograph
let phase = '';

function layout() {
  W = Math.max(2, hero.clientWidth);
  H = Math.max(2, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  wafer = {
    x: W * 0.435,
    w: W * 0.5,
    h: H * 0.78,
  };
  wafer.y = (H - wafer.h) / 2;
  const pad = 24;
  const labels = 26;
  const gap = 14;
  regH = 44;
  grid = {
    x: wafer.x + pad,
    y: wafer.y + pad + labels,
    w: wafer.w - pad * 2 - col.w - gap,
    h: wafer.h - pad * 2 - labels - regH - 12,
  };
  regY = grid.y + grid.h + 12;
  col = { x: grid.x + grid.w + gap, y: grid.y, w: 72, h: grid.h };
  cellW = grid.w / COLS;
  cellH = grid.h / ROWS;
}

// One rgb sample per cell: the photograph cover-fitted to the array, like a CFA capture.
function sampleCells(img) {
  const off = document.createElement('canvas');
  off.width = COLS;
  off.height = ROWS;
  const o = off.getContext('2d', { willReadFrequently: true });
  const s = Math.max(COLS / img.width, ROWS / img.height);
  o.drawImage(img, (COLS - img.width * s) / 2, (ROWS - img.height * s) / 2, img.width * s, img.height * s);
  cells = o.getImageData(0, 0, COLS, ROWS).data;
}

const lumOf = (i) => (0.299 * cells[i] + 0.587 * cells[i + 1] + 0.114 * cells[i + 2]) / 255;
const rgbAt = (i) => `rgb(${cells[i]}, ${cells[i + 1]}, ${cells[i + 2]})`;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

function panel(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, r);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function label(text, x, y) {
  ctx.fillStyle = 'rgba(139, 149, 163, 0.62)';
  ctx.font = `500 11px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

function render(nowMs) {
  if (!cells) {
    // the photograph has not been sampled yet; leave the stage to the copy
    ctx.clearRect(0, 0, W, H);
    return;
  }
  const t = (nowMs / 1000) % LOOP;
  const front = ROWS * clamp01((t - DRAIN_START) / DRAIN_LEN);
  const frac = front - Math.floor(front);
  const topRow = Math.min(ROWS, Math.floor(front));
  const draining = t >= DRAIN_START && t < DRAIN_END;
  const reloading = t >= REFILL_START;
  const imageFade = reloading ? clamp01((t - REFILL_START) / REFILL_LEN) : 1;

  // status + counters
  const nextPhase = reloading ? 'RELOADING FRAME' : t < DRAIN_START ? 'CHARGE FULL' : t < DRAIN_END ? `SHIFTING · ROW ${String(Math.min(ROWS, topRow + 1)).padStart(2, '0')} / ${ROWS}` : 'READOUT COMPLETE';
  if (nextPhase !== phase) {
    phase = nextPhase;
    statusEl.textContent = phase;
    pillEl.classList.toggle('is-done', t >= DRAIN_END && !reloading);
  }
  const rowsRead = Math.min(ROWS, Math.max(0, front));
  const charge = (rowsRead * COLS * CHARGE_PER_CELL) / 1e6;
  rowsEl.textContent = `${String(Math.round(rowsRead)).padStart(2, '0')} / ${ROWS}`;
  chargeEl.textContent = `${charge.toFixed(2)} Me−`;

  // backdrop
  ctx.clearRect(0, 0, W, H);
  ctx.beginPath();
  ctx.roundRect(wafer.x + 0.5, wafer.y + 0.5, wafer.w - 1, wafer.h - 1, 14);
  const sheen = ctx.createLinearGradient(wafer.x, wafer.y, wafer.x + wafer.w, wafer.y + wafer.h);
  sheen.addColorStop(0, '#171b22');
  sheen.addColorStop(1, '#10131a');
  ctx.fillStyle = sheen;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(wafer.x, wafer.y + wafer.h * 0.5, 9, -Math.PI / 2, Math.PI / 2, true);
  ctx.fillStyle = '#0b0d11';
  ctx.fill();

  label(`PHOTOSHIFT ARRAY — ${COLS} × ${ROWS}`, grid.x, grid.y - 9);
  label('READOUT', col.x, col.y - 9);
  label('SERIAL REGISTER', grid.x + 2, regY + regH - 12);
  label(`${(DRAIN_LEN / ROWS * 1000).toFixed(0)} MS / REGISTER`, grid.x, regY + regH + 16);

  panel(grid.x, grid.y, grid.w, grid.h, 4);
  panel(col.x, col.y, col.w, col.h, 4);
  panel(grid.x, regY, grid.w, regH, 4);

  // faint sockets everywhere, so drained silicon still has structure
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
      ctx.fillRect(grid.x + c * cellW + 1, grid.y + r * cellH + 1, cellW - 2, cellH - 2);
    }
  }

  // charge packets: every remaining row rides frac of a register further down
  const yOff = frac * cellH;
  const from = reloading ? 0 : topRow;
  for (let r = from; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const i = (r * COLS + c) * 4;
      const l = lumOf(i);
      ctx.globalAlpha = (0.22 + 0.78 * l) * imageFade;
      ctx.fillStyle = rgbAt(i);
      ctx.fillRect(grid.x + c * cellW + 1, grid.y + r * cellH + yOff + 1, cellW - 2, cellH - 2);
    }
  }
  ctx.globalAlpha = 1;

  // serial register: the crossing row clocks out left to right into the output node
  const regCellW = grid.w / COLS;
  const crossing = !reloading && front > 0 && topRow < ROWS ? topRow : -1;
  for (let c = 0; c < COLS; c++) {
    const cx = grid.x + c * regCellW + 1;
    const cy = regY + 5;
    const cw = regCellW - 2;
    const ch = regH - 10;
    if (crossing >= 0 && c >= frac * COLS) {
      const i = (crossing * COLS + c) * 4;
      ctx.globalAlpha = 0.25 + 0.75 * lumOf(i);
      ctx.fillStyle = rgbAt(i);
      ctx.fillRect(cx, cy, cw, ch);
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
      ctx.fillRect(cx, cy, cw, ch);
    }
  }
  if (crossing >= 0) {
    const cursorX = grid.x + frac * COLS * regCellW;
    ctx.fillStyle = 'rgba(255, 214, 150, 0.9)';
    ctx.fillRect(cursorX - 1.5, regY + 4, 3, regH - 8);
  }

  // readout column: one bar per clocked-out row, anchored at the output side
  ctx.strokeStyle = 'rgba(255, 179, 92, 0.3)';
  ctx.beginPath();
  ctx.moveTo(col.x + col.w - 4.5, col.y + 4);
  ctx.lineTo(col.x + col.w - 4.5, col.y + col.h - 4);
  ctx.stroke();
  const barAlpha = reloading ? 1 - imageFade : 1;
  const done = reloading ? ROWS : Math.floor(front);
  for (let r = 0; r < done; r++) {
    let sum = 0;
    for (let c = 0; c < COLS; c++) sum += lumOf((r * COLS + c) * 4);
    const avg = sum / COLS;
    const barW = (0.15 + 0.85 * avg) * (col.w - 10);
    ctx.globalAlpha = 0.85 * barAlpha;
    ctx.fillStyle = '#ffb35c';
    ctx.fillRect(col.x + col.w - 4 - barW, col.y + r * cellH + 1.5, barW, Math.max(2, cellH - 3));
  }
  ctx.globalAlpha = 1;

  // output node between the register and the column
  const nodeX = grid.x + grid.w + 7;
  const nodeY = regY + regH / 2;
  ctx.strokeStyle = 'rgba(255, 179, 92, 0.4)';
  ctx.beginPath();
  ctx.moveTo(grid.x + grid.w - 2, nodeY);
  ctx.lineTo(nodeX, nodeY);
  ctx.lineTo(nodeX, col.y + col.h);
  ctx.stroke();
  ctx.globalAlpha = crossing >= 0 ? 0.5 + 0.5 * Math.abs(Math.sin(nowMs / 90)) : 0.35;
  ctx.fillStyle = '#ffd696';
  ctx.beginPath();
  ctx.arc(nodeX, nodeY, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // verify sweep over the empty wafer
  if (t >= DRAIN_END && !reloading) {
    const sweep = ((t - DRAIN_END) % 1.1) / 1.1;
    const lineY = grid.y + sweep * grid.h;
    const trail = ctx.createLinearGradient(0, lineY - 44, 0, lineY);
    trail.addColorStop(0, 'rgba(88, 224, 122, 0)');
    trail.addColorStop(1, 'rgba(88, 224, 122, 0.16)');
    ctx.fillStyle = trail;
    ctx.fillRect(grid.x, lineY - 44, grid.w, 44);
    ctx.fillStyle = 'rgba(120, 235, 150, 0.85)';
    ctx.fillRect(grid.x, lineY, grid.w, 2);
    ctx.fillStyle = 'rgba(120, 235, 150, 0.7)';
    ctx.fillRect(col.x, Math.min(col.y + col.h - 2, lineY), col.w, 2);
  }
}

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}

layout();
requestAnimationFrame(frame);

const img = new Image();
img.onload = () => sampleCells(img);
img.src = PHOTO;

window.addEventListener('resize', layout);
