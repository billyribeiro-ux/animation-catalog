/**
 * Lissajous phase table. Every cell at row r, column c draws x = sin(a*theta + phi),
 * y = sin(b*theta) with a = r+1 and b = c+1, so each row shares its x frequency and each
 * column its y frequency. A single phase wave, phi = (c - r)*WAVE_TILT + t*WAVE_SPEED,
 * sweeps diagonally across the grid, so all figures open and close in step; cells near the
 * wave crest glow brighter. Redrawn every frame from the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ROWS = 5; // rows: x frequency a = r + 1
const COLS = 7; // columns: y frequency b = c + 1
const POINTS = 120; // polyline samples per cell
const WAVE_SPEED = 0.5; // rad/s of the phase wave
const WAVE_TILT = 0.55; // rad of phase per diagonal step (column minus row)
const HEAD_H = 200; // height of the header band above the grid
const MARGIN = 64; // outer margin around the grid
const LABEL_W = 52; // gutter reserved for row labels
const BASE_HUE = 188; // hue of the first row
const HUE_STEP = 26; // hue added per row
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const clockReadout = document.querySelector('[data-clock]');

const TURN = Math.PI * 2;
const DPR = Math.min(window.devicePixelRatio, 1.25) || 1;

if (document.fonts && document.fonts.load) {
  document.fonts.load('500 11px "Inter Var"').catch(() => {});
}

let width = 2;
let height = 2;
let gridX = 0;
let gridY = 0;
let cellW = 10;
let cellH = 10;
let radius = 4;

function layout() {
  const w = Math.max(2, stage.clientWidth);
  const h = Math.max(2, stage.clientHeight);
  if (w === width && h === height) return;
  width = w;
  height = h;
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  gridX = MARGIN + LABEL_W;
  gridY = HEAD_H;
  cellW = (width - gridX - MARGIN) / COLS;
  cellH = (height - gridY - MARGIN * 0.7) / ROWS;
  radius = Math.min(cellW, cellH) * 0.37;
}

function render(now) {
  layout();
  ctx.fillStyle = '#0b0e13';
  ctx.fillRect(0, 0, width, height);

  // Row and column labels.
  ctx.font = '500 11px "Inter Var", ui-monospace, monospace';
  ctx.fillStyle = 'rgba(150, 168, 188, 0.62)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  for (let c = 0; c < COLS; c++) {
    ctx.fillText('b = ' + (c + 1), gridX + (c + 0.5) * cellW, gridY - 16);
  }
  ctx.textAlign = 'right';
  for (let r = 0; r < ROWS; r++) {
    ctx.fillText('a = ' + (r + 1), gridX - 16, gridY + (r + 0.5) * cellH + 4);
  }
  ctx.textAlign = 'left';

  // Cells: one closed polyline each, stroked per cell.
  for (let r = 0; r < ROWS; r++) {
    const a = r + 1;
    const ccx = gridX + 0.5 * cellW;
    const ccy = gridY + (r + 0.5) * cellH;
    for (let c = 0; c < COLS; c++) {
      const b = c + 1;
      const phi = (c - r) * WAVE_TILT + now * WAVE_SPEED;
      const crest = Math.max(0, Math.cos(phi));
      ctx.strokeStyle =
        'hsla(' + (BASE_HUE + r * HUE_STEP) + ', 76%, ' + (58 + 14 * crest).toFixed(1) + '%, ' + (0.42 + 0.58 * crest).toFixed(3) + ')';
      ctx.lineWidth = 1 + crest;
      ctx.beginPath();
      const cx = gridX + (c + 0.5) * cellW;
      for (let i = 0; i <= POINTS; i++) {
        const th = (i / POINTS) * TURN;
        const x = cx + radius * Math.sin(a * th + phi);
        const y = ccy + radius * Math.sin(b * th);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  clockReadout.textContent = (now % TURN).toFixed(1);
}

layout();

function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', layout);
