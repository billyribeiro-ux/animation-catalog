/**
 * Woven basket ribbons. Draws an interlocking over-under textile weave where vertical warp
 * and horizontal weft bands glide in rhythmic opposing phase waves, with directional crossing
 * shadows and fine linen thread highlights at every cell.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 13; // vertical warp ribbon columns across the viewport
const ROWS = 8; // horizontal weft ribbon rows across the viewport
const RIBBON_FILL = 0.66; // ribbon thickness as a fraction of cell pitch
const WAVE_SPEED = 1.65; // radians per second of the traveling loom tension wave
const SHIFT_AMPLITUDE = 0.22; // lateral ribbon oscillation as a fraction of cell pitch
const THREAD_SCROLL = 46; // pixels per second of woven grain gliding along each band
const WARP_COLORS = ['#b8472a', '#cf613e', '#9e3820'];
const WEFT_COLORS = ['#223347', '#324861', '#c49343'];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

// Draw a vertical warp ribbon segment across [y0, y1] centered at cx with width rw.
function drawWarpSegment(cx, y0, y1, rw, color, grainOffset, onTop) {
  const x0 = cx - rw * 0.5;
  const h = y1 - y0;
  ctx.fillStyle = color;
  ctx.fillRect(x0, y0, rw, h);

  // Cylindrical loom lighting across ribbon breadth.
  ctx.fillStyle = onTop ? 'rgba(255, 245, 228, 0.14)' : 'rgba(20, 14, 10, 0.16)';
  ctx.fillRect(x0 + rw * 0.18, y0, rw * 0.32, h);
  ctx.fillStyle = 'rgba(20, 14, 10, 0.14)';
  ctx.fillRect(x0, y0, rw * 0.1, h);
  ctx.fillRect(x0 + rw * 0.9, y0, rw * 0.1, h);

  // Gliding woven stitch threads along the band.
  ctx.strokeStyle = 'rgba(255, 244, 226, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  const pitch = 14;
  const startY = y0 - (((y0 - grainOffset) % pitch) + pitch) % pitch;
  for (let y = startY; y <= y1; y += pitch) {
    if (y < y0 || y > y1) continue;
    ctx.moveTo(x0 + 4, y);
    ctx.lineTo(x0 + rw - 4, y);
  }
  ctx.stroke();

  // Crisp selvedge borders.
  ctx.fillStyle = 'rgba(20, 16, 12, 0.28)';
  ctx.fillRect(x0, y0, 1, h);
  ctx.fillRect(x0 + rw - 1, y0, 1, h);
}

// Draw a horizontal weft ribbon segment across [x0, x1] centered at cy with height rh.
function drawWeftSegment(cy, x0, x1, rh, color, grainOffset, onTop) {
  const y0 = cy - rh * 0.5;
  const w = x1 - x0;
  ctx.fillStyle = color;
  ctx.fillRect(x0, y0, w, rh);

  ctx.fillStyle = onTop ? 'rgba(255, 245, 228, 0.14)' : 'rgba(18, 15, 12, 0.18)';
  ctx.fillRect(x0, y0 + rh * 0.18, w, rh * 0.32);
  ctx.fillStyle = 'rgba(18, 15, 12, 0.14)';
  ctx.fillRect(x0, y0, w, rh * 0.1);
  ctx.fillRect(x0, y0 + rh * 0.9, w, rh * 0.1);

  ctx.strokeStyle = 'rgba(255, 244, 226, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  const pitch = 14;
  const startX = x0 - (((x0 - grainOffset) % pitch) + pitch) % pitch;
  for (let x = startX; x <= x1; x += pitch) {
    if (x < x0 || x > x1) continue;
    ctx.moveTo(x, y0 + 4);
    ctx.lineTo(x, y0 + rh - 4);
  }
  ctx.stroke();

  ctx.fillStyle = 'rgba(20, 16, 12, 0.28)';
  ctx.fillRect(x0, y0, w, 1);
  ctx.fillRect(x0, y0 + rh - 1, w, 1);
}

function render(elapsed) {
  const t = elapsed;
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ece5d8';
  ctx.fillRect(0, 0, width, height);

  const cellW = width / (COLS - 1);
  const cellH = height / (ROWS - 1);

  // Compute animated ribbon centerlines and breathing widths for every column and row.
  const colX = new Float32Array(COLS);
  const colW = new Float32Array(COLS);
  for (let c = 0; c < COLS; c++) {
    const wave = Math.sin(t * WAVE_SPEED + c * 0.72);
    colX[c] = c * cellW + wave * cellW * SHIFT_AMPLITUDE;
    colW[c] = cellW * RIBBON_FILL * (0.92 + 0.11 * Math.cos(t * WAVE_SPEED * 1.15 + c * 0.9));
  }

  const rowY = new Float32Array(ROWS);
  const rowH = new Float32Array(ROWS);
  for (let r = 0; r < ROWS; r++) {
    const wave = Math.cos(t * WAVE_SPEED * 0.92 + r * 0.85);
    rowY[r] = r * cellH + wave * cellH * SHIFT_AMPLITUDE;
    rowH[r] = cellH * RIBBON_FILL * (0.92 + 0.11 * Math.sin(t * WAVE_SPEED * 1.1 - r * 0.8));
  }

  // Render the full basket weave cell-by-cell so over-under crossings and cast shadows stay exact.
  for (let r = 0; r < ROWS; r++) {
    const yTop = r === 0 ? -40 : (rowY[r - 1] + rowY[r]) * 0.5;
    const yBot = r === ROWS - 1 ? height + 40 : (rowY[r] + rowY[r + 1]) * 0.5;
    const weftColor = WEFT_COLORS[r % WEFT_COLORS.length];
    const weftGrain = t * THREAD_SCROLL * (r % 2 === 0 ? 1 : -1);

    for (let c = 0; c < COLS; c++) {
      const xLeft = c === 0 ? -40 : (colX[c - 1] + colX[c]) * 0.5;
      const xRight = c === COLS - 1 ? width + 40 : (colX[c] + colX[c + 1]) * 0.5;
      const warpColor = WARP_COLORS[c % WARP_COLORS.length];
      const warpGrain = t * THREAD_SCROLL * (c % 2 === 0 ? 1 : -1);

      const cx = colX[c];
      const cy = rowY[r];
      const rw = colW[c];
      const rh = rowH[r];
      const warpOver = (c + r) % 2 === 0;

      if (warpOver) {
        drawWeftSegment(cy, xLeft, xRight, rh, weftColor, weftGrain, false);
        // Contact shadow cast by the vertical warp ribbon onto the underlying weft band.
        ctx.fillStyle = 'rgba(20, 14, 10, 0.34)';
        ctx.fillRect(cx - rw * 0.5 - 7, cy - rh * 0.5, rw + 14, rh);
        drawWarpSegment(cx, yTop, yBot, rw, warpColor, warpGrain, true);
      } else {
        drawWarpSegment(cx, yTop, yBot, rw, warpColor, warpGrain, false);
        // Contact shadow cast by the horizontal weft ribbon onto the underlying warp band.
        ctx.fillStyle = 'rgba(20, 14, 10, 0.34)';
        ctx.fillRect(cx - rw * 0.5, cy - rh * 0.5 - 7, rw, rh + 14);
        drawWeftSegment(cy, xLeft, xRight, rh, weftColor, weftGrain, true);
      }
    }
  }
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

const start = performance.now();
function frame(now) {
  render((now - start) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
