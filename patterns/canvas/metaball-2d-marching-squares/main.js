/**
 * Metaball 2D marching squares: linear-interpolated iso-contour extraction over an
 * orbiting 2D scalar potential field, tracing crisp topographic neon elevation rings.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 92; // scalar field grid columns
const ROWS = 52; // scalar field grid rows
const LEVELS = [
  { iso: 0.55, color: '#146273', width: 1.1 },
  { iso: 0.85, color: '#1fa9be', width: 1.35 },
  { iso: 1.25, color: '#3ef2ff', width: 1.75 },
  { iso: 1.75, color: '#55ffba', width: 1.9 },
  { iso: 2.35, color: '#ffd166', width: 1.75 },
  { iso: 3.10, color: '#ff7b54', width: 1.55 },
];
const ORBIT_SPEED = 0.85; // angular velocity multiplier for orbiting metaballs
const BG_COLOR = '#080b10';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const gridEl = document.querySelector('[data-grid]');
const segsEl = document.querySelector('[data-segs]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;

const field = new Float32Array((COLS + 1) * (ROWS + 1));

// Seven metaballs orbiting with harmonic Lissajous frequencies around the right-center stage.
const BALLS = [
  { rx: 0.16, ry: 0.24, fx: 0.9, fy: 1.3, px: 0.2, py: 0.8, r: 0.088 },
  { rx: 0.21, ry: 0.19, fx: -1.1, fy: 0.8, px: 1.6, py: 2.1, r: 0.095 },
  { rx: 0.14, ry: 0.28, fx: 1.4, fy: -1.0, px: 3.1, py: 0.4, r: 0.078 },
  { rx: 0.24, ry: 0.22, fx: -0.7, fy: -1.2, px: 4.5, py: 3.0, r: 0.090 },
  { rx: 0.11, ry: 0.15, fx: 1.7, fy: 1.5, px: 2.4, py: 5.2, r: 0.072 },
  { rx: 0.19, ry: 0.25, fx: 0.6, fy: -1.4, px: 5.4, py: 1.9, r: 0.084 },
  { rx: 0.08, ry: 0.10, fx: -1.5, fy: 1.1, px: 0.9, py: 4.0, r: 0.068 },
];
const bx = new Float32Array(BALLS.length);
const by = new Float32Array(BALLS.length);
const br2 = new Float32Array(BALLS.length);

// Marching-squares edge pair lookup table (edges: 0=top, 1=right, 2=bottom, 3=left).
const CASES = [
  [],
  [3, 2],
  [2, 1],
  [3, 1],
  [0, 1],
  [3, 0, 2, 1],
  [0, 2],
  [3, 0],
  [3, 0],
  [0, 2],
  [3, 2, 0, 1],
  [0, 1],
  [3, 1],
  [2, 1],
  [3, 2],
  [],
];

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  gridEl.textContent = `${COLS} × ${ROWS}`;
}

function edgePoint(edge, x, y, cellW, cellH, tl, tr, br, bl, iso) {
  const lerp = (a, b) => {
    const denom = b - a;
    if (Math.abs(denom) < 1e-6) return 0.5;
    return Math.max(0, Math.min(1, (iso - a) / denom));
  };
  if (edge === 0) return [x + lerp(tl, tr) * cellW, y];
  if (edge === 1) return [x + cellW, y + lerp(tr, br) * cellH];
  if (edge === 2) return [x + lerp(bl, br) * cellW, y + cellH];
  return [x, y + lerp(tl, bl) * cellH];
}

function render(now) {
  const t = now * ORBIT_SPEED;
  const centerX = width >= 900 ? width * 0.65 : width * 0.5;
  const centerY = height * 0.5;
  const span = Math.min(width, height);

  for (let i = 0; i < BALLS.length; i++) {
    const b = BALLS[i];
    bx[i] = centerX + Math.cos(t * b.fx + b.px) * width * b.rx;
    by[i] = centerY + Math.sin(t * b.fy + b.py) * height * b.ry;
    const rPx = b.r * span;
    br2[i] = rPx * rPx;
  }

  const cellW = width / COLS;
  const cellH = height / ROWS;
  const stride = COLS + 1;

  // Evaluate scalar field on grid vertices.
  for (let row = 0; row <= ROWS; row++) {
    const py = row * cellH;
    const rowOff = row * stride;
    for (let col = 0; col <= COLS; col++) {
      const px = col * cellW;
      let sum = 0;
      for (let i = 0; i < BALLS.length; i++) {
        const dx = px - bx[i];
        const dy = py - by[i];
        sum += br2[i] / (dx * dx + dy * dy + 18);
      }
      field[rowOff + col] = sum;
    }
  }

  ctx.fillStyle = BG_COLOR;
  ctx.fillRect(0, 0, width, height);

  // Subtle topographic survey grid ticks.
  ctx.fillStyle = 'rgba(130, 175, 195, 0.14)';
  const tickStep = 64;
  for (let y = tickStep; y < height; y += tickStep) {
    for (let x = tickStep; x < width; x += tickStep) {
      ctx.fillRect(x - 1, y - 1, 2, 2);
    }
  }

  // Extract and batch-stroke each iso-contour elevation level.
  let totalSegments = 0;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let l = 0; l < LEVELS.length; l++) {
    const { iso, color, width: lw } = LEVELS[l];
    ctx.beginPath();

    for (let row = 0; row < ROWS; row++) {
      const y = row * cellH;
      const r0 = row * stride;
      const r1 = r0 + stride;
      for (let col = 0; col < COLS; col++) {
        const tl = field[r0 + col];
        const tr = field[r0 + col + 1];
        const br = field[r1 + col + 1];
        const bl = field[r1 + col];

        const idx =
          (tl >= iso ? 8 : 0) |
          (tr >= iso ? 4 : 0) |
          (br >= iso ? 2 : 0) |
          (bl >= iso ? 1 : 0);

        if (idx === 0 || idx === 15) continue;

        const edges = CASES[idx];
        const x = col * cellW;
        for (let e = 0; e < edges.length; e += 2) {
          const p0 = edgePoint(edges[e], x, y, cellW, cellH, tl, tr, br, bl, iso);
          const p1 = edgePoint(edges[e + 1], x, y, cellW, cellH, tl, tr, br, bl, iso);
          ctx.moveTo(p0[0], p0[1]);
          ctx.lineTo(p1[0], p1[1]);
          totalSegments++;
        }
      }
    }

    // Soft outer halo stroke on primary contours, then crisp neon core.
    if (l >= 2) {
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.2;
      ctx.lineWidth = lw * 3.4;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.stroke();
  }

  // Subtle center markers at each emitter core.
  ctx.fillStyle = 'rgba(255, 245, 220, 0.72)';
  for (let i = 0; i < BALLS.length; i++) {
    ctx.beginPath();
    ctx.arc(bx[i], by[i], 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  segsEl.textContent = String(totalSegments).padStart(4, '0');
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
