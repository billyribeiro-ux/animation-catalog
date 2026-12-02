/**
 * Lissajous Curve Table.
 * A 4x4 harmonic Lissajous figure table driven by phase-locked horizontal and vertical
 * oscillators, with guide circles and projection hairlines.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRID = 4; // 4x4 harmonic table
const BASE_SPEED = 0.85; // radians per second for the 1x oscillator
const CURVE_SAMPLES = 140; // segments per Lissajous figure
const PHASE_OFFSET = 0.75; // initial phase so figures are active on load
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;

function draw(nowSec) {
  ctx.fillStyle = '#f6f3ec';
  ctx.fillRect(0, 0, width, height);

  const cells = GRID + 1;
  const tableSize = Math.min(width * 0.52, height * 0.84);
  const cell = tableSize / cells;
  const radius = cell * 0.36;
  const originX = width * 0.44;
  const originY = (height - tableSize) * 0.5;
  const theta = nowSec * BASE_SPEED + PHASE_OFFSET;

  // Oscillator dot positions along top row and left column
  const topX = new Float32Array(GRID);
  const topY = new Float32Array(GRID);
  const leftX = new Float32Array(GRID);
  const leftY = new Float32Array(GRID);

  // Draw top header oscillators (columns 1..4)
  for (let c = 0; c < GRID; c++) {
    const cx = originX + (c + 1.5) * cell;
    const cy = originY + 0.5 * cell;
    const a = theta * (c + 1) - Math.PI / 2;
    topX[c] = cx + Math.cos(a) * radius;
    topY[c] = cy + Math.sin(a) * radius;

    ctx.strokeStyle = 'rgba(24, 26, 31, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Vertical projection hairline
    ctx.strokeStyle = 'rgba(38, 83, 201, 0.16)';
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(topX[c], topY[c]);
    ctx.lineTo(topX[c], originY + tableSize);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#2653c9';
    ctx.beginPath();
    ctx.arc(topX[c], topY[c], 3.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw left header oscillators (rows 1..4)
  for (let r = 0; r < GRID; r++) {
    const cx = originX + 0.5 * cell;
    const cy = originY + (r + 1.5) * cell;
    const a = theta * (r + 1) - Math.PI / 2;
    leftX[r] = cx + Math.cos(a) * radius;
    leftY[r] = cy + Math.sin(a) * radius;

    ctx.strokeStyle = 'rgba(24, 26, 31, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Horizontal projection hairline
    ctx.strokeStyle = 'rgba(217, 79, 48, 0.16)';
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(leftX[r], leftY[r]);
    ctx.lineTo(originX + tableSize, leftY[r]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#d94f30';
    ctx.beginPath();
    ctx.arc(leftX[r], leftY[r], 3.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw 4x4 Lissajous curves and live intersection markers
  for (let r = 0; r < GRID; r++) {
    for (let c = 0; c < GRID; c++) {
      const cx = originX + (c + 1.5) * cell;
      const cy = originY + (r + 1.5) * cell;
      const fx = c + 1;
      const fy = r + 1;

      ctx.strokeStyle = 'rgba(24, 26, 31, 0.72)';
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      for (let s = 0; s <= CURVE_SAMPLES; s++) {
        const t = (s / CURVE_SAMPLES) * Math.PI * 2;
        const x = cx + Math.cos(t * fx - Math.PI / 2) * radius;
        const y = cy + Math.sin(t * fy - Math.PI / 2) * radius;
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Active traced point
      ctx.fillStyle = r === c ? '#d94f30' : '#2653c9';
      ctx.beginPath();
      ctx.arc(topX[c], leftY[r], 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  draw(0);
}

resize();
new ResizeObserver(resize).observe(hero);

function frame(now) {
  draw(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
