/**
 * Elementary 1D Cellular Automaton scrolling as a live space-time timeline.
 *
 * Computes successive 1D generations from an 8-bit neighborhood lookup table and writes them
 * into a scrolling ring-buffered timeline tape on the right two-thirds of the canvas, complete
 * with tick timestamps, active scanline highlight, and an on-canvas 8-triplet truth-table header.
 * Cycles seamlessly across classic Wolfram rules (30, 110, 90, 73).
 */

// --- Tunables ---------------------------------------------------------------------------------
const RULES = [30, 110, 90, 73]; // sequence of elementary rules to weave down the timeline
const ROWS_PER_RULE = 96; // generations emitted per rule before switching
const CELL_SIZE = 5; // pixel size of each bit cell on the timeline tape
const ROWS_PER_SEC = 28; // timeline advance speed in generations per second
const WARMUP_ROWS = 48; // generations pre-populated at load so the timeline opens rich
const PALETTE = {
  paper: '#ece9e1',
  tapeBg: '#f6f4ee',
  border: 'rgba(21, 20, 18, 0.14)',
  ink: '#171717',
  accent: '#1d4ed8',
  scanline: 'rgba(29, 78, 216, 0.14)',
  muted: '#7a756b',
  tickLine: 'rgba(21, 20, 18, 0.08)',
};
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const ruleEl = document.querySelector('[data-rule]');
const bitsEl = document.querySelector('[data-bits]');
const tickEl = document.querySelector('[data-tick]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

let width = 1;
let height = 1;
let tapeX = 0;
let tapeY = 0;
let tapeW = 1;
let tapeH = 1;
let headerH = 58;
let cols = 1;
let visibleRows = 1;

// Ring buffer storing the most recent `visibleRows` generations and which rule produced each row.
let history = new Uint8Array(1);
let rowRules = new Uint16Array(1);
let rowTicks = new Int32Array(1);
let writeRow = 0;
let totalTicks = 0;
let ruleCursor = 0;
let currentRule = RULES[0];
let ruleRowsLeft = ROWS_PER_RULE;

function seedRow(buf, offset, rule) {
  buf.fill(0, offset, offset + cols);
  if (rule === 110) {
    // Rule 110 produces richest gliders from an asymmetric cluster on the right.
    buf[offset + Math.floor(cols * 0.82)] = 1;
    buf[offset + Math.floor(cols * 0.45)] = 1;
    buf[offset + Math.floor(cols * 0.46)] = 1;
  } else if (rule === 90) {
    buf[offset + Math.floor(cols * 0.5)] = 1;
  } else if (rule === 73) {
    buf[offset + Math.floor(cols * 0.5)] = 1;
    buf[offset + Math.floor(cols * 0.5) - 1] = 1;
    buf[offset + Math.floor(cols * 0.5) + 2] = 1;
  } else {
    // Classic single central impulse for Rule 30.
    buf[offset + Math.floor(cols * 0.5)] = 1;
  }
}

function initTape() {
  history = new Uint8Array(visibleRows * cols);
  rowRules = new Uint16Array(visibleRows);
  rowTicks = new Int32Array(visibleRows);
  writeRow = 0;
  totalTicks = 0;
  ruleCursor = 0;
  currentRule = RULES[0];
  ruleRowsLeft = ROWS_PER_RULE;

  seedRow(history, 0, currentRule);
  rowRules[0] = currentRule;
  rowTicks[0] = 0;
  writeRow = 1 % visibleRows;
  totalTicks = 1;

  for (let i = 0; i < WARMUP_ROWS; i++) stepRow();
}

function stepRow() {
  const prevIndex = (writeRow - 1 + visibleRows) % visibleRows;
  const prevOff = prevIndex * cols;
  const nextOff = writeRow * cols;

  ruleRowsLeft--;
  if (ruleRowsLeft <= 0) {
    ruleCursor = (ruleCursor + 1) % RULES.length;
    currentRule = RULES[ruleCursor];
    ruleRowsLeft = ROWS_PER_RULE;
    // Inject a clean impulse seed for the incoming rule so transitions read like chapters.
    seedRow(history, nextOff, currentRule);
  } else {
    const rule = currentRule;
    for (let x = 0; x < cols; x++) {
      const l = history[prevOff + (x === 0 ? cols - 1 : x - 1)];
      const c = history[prevOff + x];
      const r = history[prevOff + (x === cols - 1 ? 0 : x + 1)];
      const pattern = (l << 2) | (c << 1) | r;
      history[nextOff + x] = (rule >> pattern) & 1;
    }
  }

  rowRules[writeRow] = currentRule;
  rowTicks[writeRow] = totalTicks;
  writeRow = (writeRow + 1) % visibleRows;
  totalTicks++;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const wide = width >= 900;
  const padX = Math.round(width * 0.045);
  const padY = Math.round(height * 0.065);
  tapeX = wide ? Math.round(width * 0.39) : padX;
  tapeY = padY;
  tapeW = width - tapeX - padX;
  tapeH = height - padY * 2;
  headerH = 56;

  const gutterW = 54;
  const nextCols = Math.max(48, Math.floor((tapeW - gutterW - 16) / CELL_SIZE));
  const nextRows = Math.max(40, Math.floor((tapeH - headerH - 16) / CELL_SIZE));

  if (nextCols !== cols || nextRows !== visibleRows) {
    cols = nextCols;
    visibleRows = nextRows;
    initTape();
  }
}

function drawRuleDiagram(rule, x, y, w) {
  // Draws the 8 neighborhood triplets (111 .. 000) and their output bit across the tape header.
  const slotW = Math.min(54, (w - 110) / 8);
  const startX = x + w - slotW * 8 - 12;
  const mini = 5;

  ctx.font = `600 10px ${MONO}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText(`RULE ${rule}`, x + 14, y + 20);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `500 10px ${MONO}`;
  ctx.fillText('NEIGHBORHOOD LUT', x + 14, y + 38);

  for (let p = 7; p >= 0; p--) {
    const slot = 7 - p;
    const sx = startX + slot * slotW + (slotW - mini * 3 - 4) * 0.5;
    const sy = y + 14;
    for (let bit = 2; bit >= 0; bit--) {
      const on = (p >> bit) & 1;
      const bx = sx + (2 - bit) * (mini + 1);
      ctx.fillStyle = on ? PALETTE.ink : 'rgba(21, 20, 18, 0.12)';
      ctx.fillRect(bx, sy, mini, mini);
    }
    const out = (rule >> p) & 1;
    ctx.fillStyle = out ? PALETTE.accent : 'rgba(21, 20, 18, 0.15)';
    ctx.fillRect(sx + mini + 1, sy + mini + 5, mini, mini);
  }
}

function draw() {
  ctx.fillStyle = PALETTE.paper;
  ctx.fillRect(0, 0, width, height);

  // Tape card surface.
  ctx.fillStyle = PALETTE.tapeBg;
  ctx.fillRect(tapeX, tapeY, tapeW, tapeH);
  ctx.strokeStyle = PALETTE.border;
  ctx.lineWidth = 1;
  ctx.strokeRect(tapeX + 0.5, tapeY + 0.5, tapeW - 1, tapeH - 1);

  // Header divider and 8-bit neighborhood lookup strip.
  ctx.beginPath();
  ctx.moveTo(tapeX, tapeY + headerH + 0.5);
  ctx.lineTo(tapeX + tapeW, tapeY + headerH + 0.5);
  ctx.stroke();

  drawRuleDiagram(currentRule, tapeX, tapeY, tapeW);

  const gutterW = 54;
  const gridLeft = tapeX + gutterW;
  const gridTop = tapeY + headerH + 8;

  // Vertical timeline gutter separator.
  ctx.beginPath();
  ctx.moveTo(gridLeft - 6.5, tapeY + headerH);
  ctx.lineTo(gridLeft - 6.5, tapeY + tapeH);
  ctx.strokeStyle = PALETTE.border;
  ctx.stroke();

  const filled = Math.min(totalTicks, visibleRows);
  const startRing = totalTicks < visibleRows ? 0 : writeRow;

  ctx.font = `500 9px ${MONO}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';

  for (let r = 0; r < filled; r++) {
    const ringIdx = (startRing + r) % visibleRows;
    const py = gridTop + r * CELL_SIZE;
    const tick = rowTicks[ringIdx];
    const rowRule = rowRules[ringIdx];
    const isNewest = r === filled - 1;

    // Horizontal timestamp rule every 16 generations.
    if (tick % 16 === 0) {
      ctx.fillStyle = PALETTE.tickLine;
      ctx.fillRect(gridLeft, py, cols * CELL_SIZE, 1);
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(`t${String(tick).padStart(3, '0')}`, gridLeft - 12, py + CELL_SIZE * 0.5);
    }

    // Highlight rule-change boundary rows in cobalt.
    if (r > 0) {
      const prevRing = (startRing + r - 1) % visibleRows;
      if (rowRules[prevRing] !== rowRule) {
        ctx.fillStyle = PALETTE.accent;
        ctx.fillRect(gridLeft, py - 1, cols * CELL_SIZE, 1.5);
      }
    }

    // Active writing head band on the newest generation.
    if (isNewest) {
      ctx.fillStyle = PALETTE.scanline;
      ctx.fillRect(gridLeft, py - 1, cols * CELL_SIZE, CELL_SIZE + 2);
    }

    const rowOff = ringIdx * cols;
    const accentRow = isNewest || r >= filled - 3;
    ctx.fillStyle = accentRow ? PALETTE.accent : PALETTE.ink;

    for (let x = 0; x < cols; x++) {
      if (history[rowOff + x]) {
        ctx.fillRect(gridLeft + x * CELL_SIZE, py, CELL_SIZE - 0.6, CELL_SIZE - 0.6);
      }
    }
  }

  ruleEl.textContent = `RULE ${currentRule}`;
  bitsEl.textContent = currentRule.toString(2).padStart(8, '0');
  tickEl.textContent = String(totalTicks).padStart(4, '0');
}

new ResizeObserver(layout).observe(hero);
layout();
draw();

let lastTime = performance.now();
let carry = 0;

function frame(now) {
  const dtSec = Math.min(0.35, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  carry += dtSec * ROWS_PER_SEC;
  const rowsToStep = Math.floor(carry);
  if (rowsToStep > 0) {
    carry -= rowsToStep;
    const clamped = Math.min(rowsToStep, 12);
    for (let i = 0; i < clamped; i++) stepRow();
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
