/**
 * Elementary Cellular Automata — Rule 30 & Rule 110: two side-by-side 1D automata grow
 * downward generation by generation from a single seeded cell, with live 8-case truth tables
 * and a scanning frontier highlight.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LEFT_RULE = 30; // chaotic aperiodic rule (00011110)
const RIGHT_RULE = 110; // Turing-complete glider rule (01101110)
const COLS = 115; // cells across each automaton panel
const MAX_ROWS = 96; // generations grown before holding and cycling
const ROWS_PER_SEC = 24; // downward growth speed in generations per second
const WARMUP_ROWS = 26; // generations already grown at load so structure reads immediately
const HOLD_SECONDS = 1.6; // pause at full height before resetting
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const genEl = document.querySelector('[data-gen]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

function buildHistory(rule, cols, rows, seedCol) {
  const grid = [];
  let row = new Uint8Array(cols);
  row[seedCol] = 1;
  grid.push(row);
  for (let r = 1; r < rows; r++) {
    const prev = grid[r - 1];
    const next = new Uint8Array(cols);
    for (let c = 0; c < cols; c++) {
      const l = prev[(c - 1 + cols) % cols];
      const m = prev[c];
      const ri = prev[(c + 1) % cols];
      const bits = (l << 2) | (m << 1) | ri;
      next[c] = (rule >> bits) & 1;
    }
    grid.push(next);
  }
  return grid;
}

const leftGrid = buildHistory(LEFT_RULE, COLS, MAX_ROWS, Math.floor(COLS * 0.5));
// Rule 110 grows asymmetrically to the left, so seeding near the right edge fills the whole frame.
const rightGrid = buildHistory(RIGHT_RULE, COLS, MAX_ROWS, COLS - 8);

let width = 1280;
let height = 720;
let scale = 1;
let simTime = WARMUP_ROWS / ROWS_PER_SEC;
let lastMs = 0;

function drawTruthStrip(rule, x, y, w, accent, activeRow) {
  const cell = Math.max(5, Math.round(7 * scale));
  const step = w / 8;
  ctx.font = `600 ${Math.round(10 * scale)}px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  for (let i = 0; i < 8; i++) {
    const pattern = 7 - i;
    const out = (rule >> pattern) & 1;
    const cx = x + step * (i + 0.5);
    const topY = y;

    // 3-bit input triad
    for (let b = 0; b < 3; b++) {
      const bit = (pattern >> (2 - b)) & 1;
      const bx = cx + (b - 1.5) * (cell + 1);
      ctx.fillStyle = bit ? '#1b1d22' : 'rgba(22, 24, 29, 0.1)';
      ctx.fillRect(bx, topY, cell, cell);
    }

    // 1-bit output below
    const ox = cx - cell * 0.5;
    const oy = topY + cell + 4 * scale;
    ctx.fillStyle = out ? accent : 'rgba(22, 24, 29, 0.1)';
    ctx.fillRect(ox, oy, cell, cell);
    ctx.strokeStyle = 'rgba(22, 24, 29, 0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(ox + 0.5, oy + 0.5, cell - 1, cell - 1);
  }

  // Binary label on right
  ctx.textAlign = 'left';
  ctx.fillStyle = '#6f6b62';
  const gen = Math.min(MAX_ROWS, activeRow);
  ctx.fillText(`BIN ${rule.toString(2).padStart(8, '0')} · ROW ${String(gen).padStart(2, '0')}`, x, y - 16 * scale);
}

function drawPanel(grid, rule, title, subtitle, x, y, w, h, accent, softAccent, visibleRows, frac) {
  // Architectural paper card frame
  ctx.fillStyle = '#faf7f1';
  ctx.strokeStyle = 'rgba(22, 24, 29, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10 * scale);
  ctx.fill();
  ctx.stroke();

  const pad = Math.round(18 * scale);
  const headH = Math.round(62 * scale);

  // Panel title
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#16181d';
  ctx.font = `600 ${Math.round(14 * scale)}px ${MONO}`;
  ctx.fillText(title, x + pad, y + 25 * scale);
  ctx.fillStyle = accent;
  ctx.font = `500 ${Math.round(11 * scale)}px ${MONO}`;
  ctx.fillText(subtitle, x + pad, y + 42 * scale);

  // 8-bit truth table strip on right side of panel header
  const stripW = Math.min(w * 0.54, 270 * scale);
  drawTruthStrip(rule, x + w - pad - stripW, y + 24 * scale, stripW, accent, visibleRows);

  // Grid area
  const gx = x + pad;
  const gy = y + headH;
  const gw = w - pad * 2;
  const gh = h - headH - pad;
  const cellSize = Math.min(gw / COLS, gh / MAX_ROWS);
  const actualW = cellSize * COLS;
  const actualH = cellSize * MAX_ROWS;
  const ox = gx + (gw - actualW) * 0.5;
  const oy = gy;

  // Faint blueprint backing inside grid box
  ctx.fillStyle = '#f2ede3';
  ctx.fillRect(ox, oy, actualW, actualH);
  ctx.strokeStyle = 'rgba(22, 24, 29, 0.12)';
  ctx.strokeRect(ox + 0.5, oy + 0.5, actualW - 1, actualH - 1);

  const count = Math.min(MAX_ROWS, visibleRows);
  const drawSize = Math.max(1, cellSize - 0.35);

  for (let r = 0; r < count; r++) {
    const row = grid[r];
    const ry = oy + r * cellSize;
    const isFront = r >= count - 2;
    ctx.fillStyle = isFront ? accent : r % 2 === 0 ? '#1b1f27' : softAccent;
    for (let c = 0; c < COLS; c++) {
      if (row[c]) {
        ctx.fillRect(ox + c * cellSize, ry, drawSize, drawSize);
      }
    }
  }

  // Active frontier scanline sweeping downward
  if (count < MAX_ROWS) {
    const fy = oy + (count + frac) * cellSize;
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.2;
    ctx.fillRect(ox, fy - cellSize * 1.4, actualW, cellSize * 2.2);
    ctx.globalAlpha = 1;
    ctx.fillRect(ox, fy, actualW, Math.max(1.5, 2 * scale));
  }
}

function render() {
  ctx.fillStyle = '#f3efe6';
  ctx.fillRect(0, 0, width, height);

  const cycleDur = (MAX_ROWS - 12) / ROWS_PER_SEC + HOLD_SECONDS;
  const localT = simTime % cycleDur;
  const rawRows = 12 + localT * ROWS_PER_SEC;
  const visibleRows = Math.min(MAX_ROWS, Math.floor(rawRows));
  const frac = Math.min(1, rawRows - visibleRows);

  const marginX = Math.round(width * 0.04);
  const topY = Math.round(height * 0.2);
  const gap = Math.round(22 * scale);
  const panelW = (width - marginX * 2 - gap) * 0.5;
  const panelH = height - topY - Math.round(height * 0.05);

  drawPanel(
    leftGrid,
    LEFT_RULE,
    'RULE 30',
    'CLASS III · APERIODIC CHAOS',
    marginX,
    topY,
    panelW,
    panelH,
    '#c63d1e',
    '#2f2420',
    visibleRows,
    frac
  );

  drawPanel(
    rightGrid,
    RIGHT_RULE,
    'RULE 110',
    'CLASS IV · TURING-COMPLETE GLIDERS',
    marginX + panelW + gap,
    topY,
    panelW,
    panelH,
    '#1c5296',
    '#1e2c42',
    visibleRows,
    frac
  );

  genEl.textContent = String(visibleRows).padStart(3, '0');
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.max(0.65, Math.min(1.25, Math.min(width / 1280, height / 720)));
}

new ResizeObserver(layout).observe(hero);
layout();
render();

function frame(now) {
  if (!lastMs) lastMs = now;
  const dt = Math.min(0.25, Math.max(0, (now - lastMs) / 1000));
  lastMs = now;
  simTime += dt;
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
