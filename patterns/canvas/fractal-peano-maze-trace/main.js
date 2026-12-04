/**
 * Peano curve tracing an intricate continuous labyrinth with a glowing head.
 * Recursively generates an exact orthogonal order-3 Peano path (729 vertices, 728 segments)
 * and sweeps a fiery amber-white head with a decaying electric-cyan trail over a blueprint grid.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ORDER = 3; // 3^3 = 27x27 lattice (729 vertices)
const CYCLE = 8.8; // seconds to traverse the full labyrinth and fade-reset
const WARMUP = 2.1; // seconds elapsed on load
const HOT_TAIL = 58; // recent segments illuminated by the thermal glow tail
const HEAD_GLOW = 48; // pixel radius of the pre-baked radial halo sprite
// ---------------------------------------------------------------------------------------------

const SIDE = Math.pow(3, ORDER);
const TOTAL = SIDE * SIDE;
const GRID_X = new Float32Array(TOTAL);
const GRID_Y = new Float32Array(TOTAL);
let cursor = 0;

// Exact continuous orthogonal Peano recursion: every exit corner meets the next entry corner.
function buildPeano(x0, y0, size, dx, dy, depth) {
  if (depth === 0) {
    GRID_X[cursor] = (x0 + size * 0.5) / SIDE;
    GRID_Y[cursor] = 1 - (y0 + size * 0.5) / SIDE; // flip y so entry starts bottom-left
    cursor++;
    return;
  }
  const s = size / 3;
  const cx0 = dx > 0 ? x0 : x0 + 2 * s;
  const cx1 = x0 + s;
  const cx2 = dx > 0 ? x0 + 2 * s : x0;
  const cy0 = dy > 0 ? y0 : y0 + 2 * s;
  const cy1 = y0 + s;
  const cy2 = dy > 0 ? y0 + 2 * s : y0;

  buildPeano(cx0, cy0, s, dx, dy, depth - 1);
  buildPeano(cx0, cy1, s, -dx, dy, depth - 1);
  buildPeano(cx0, cy2, s, dx, dy, depth - 1);
  buildPeano(cx1, cy2, s, dx, -dy, depth - 1);
  buildPeano(cx1, cy1, s, -dx, -dy, depth - 1);
  buildPeano(cx1, cy0, s, dx, -dy, depth - 1);
  buildPeano(cx2, cy0, s, dx, dy, depth - 1);
  buildPeano(cx2, cy1, s, -dx, dy, depth - 1);
  buildPeano(cx2, cy2, s, dx, dy, depth - 1);
}
buildPeano(0, 0, SIDE, 1, 1, ORDER);

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const tracedEl = document.querySelector('[data-traced]');
const coordEl = document.querySelector('[data-coord]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Pre-bake glowing head sprite once to avoid per-frame gradient allocations.
const spriteSize = HEAD_GLOW * 2;
const glowSprite = document.createElement('canvas');
glowSprite.width = spriteSize;
glowSprite.height = spriteSize;
const gctx = glowSprite.getContext('2d');
const grad = gctx.createRadialGradient(HEAD_GLOW, HEAD_GLOW, 0, HEAD_GLOW, HEAD_GLOW, HEAD_GLOW);
grad.addColorStop(0, 'rgba(255, 252, 238, 1)');
grad.addColorStop(0.22, 'rgba(255, 186, 84, 0.82)');
grad.addColorStop(0.52, 'rgba(72, 198, 255, 0.28)');
grad.addColorStop(1, 'rgba(72, 198, 255, 0)');
gctx.fillStyle = grad;
gctx.fillRect(0, 0, spriteSize, spriteSize);

const PX = new Float32Array(TOTAL);
const PY = new Float32Array(TOTAL);
let width = 1;
let height = 1;
let boxX = 0;
let boxY = 0;
let boxSize = 1;
let cellPx = 10;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const side = width >= 900;
  const maxW = side ? width * 0.52 : width * 0.86;
  const maxH = side ? height * 0.84 : height * 0.54;
  boxSize = Math.min(maxW, maxH);
  boxX = side ? width * 0.69 - boxSize * 0.5 : (width - boxSize) * 0.5;
  boxY = side ? (height - boxSize) * 0.5 : height * 0.68 - boxSize * 0.5;
  cellPx = boxSize / SIDE;

  for (let i = 0; i < TOTAL; i++) {
    PX[i] = boxX + GRID_X[i] * boxSize;
    PY[i] = boxY + GRID_Y[i] * boxSize;
  }
}

function render(now) {
  const t = now + WARMUP;
  const cyclePos = (t % CYCLE) / CYCLE;
  const travel = Math.min(1, cyclePos / 0.88);
  const fade = cyclePos > 0.92 ? Math.max(0, (1 - cyclePos) / 0.08) : 1;

  const exactIdx = travel * (TOTAL - 1);
  const segIdx = Math.floor(exactIdx);
  const frac = exactIdx - segIdx;
  const nextIdx = Math.min(TOTAL - 1, segIdx + 1);
  const headX = PX[segIdx] + (PX[nextIdx] - PX[segIdx]) * frac;
  const headY = PY[segIdx] + (PY[nextIdx] - PY[segIdx]) * frac;

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, width, height);

  // Blueprint framing grid (3x3 major ternary blocks).
  ctx.strokeStyle = 'rgba(116, 168, 240, 0.09)';
  ctx.lineWidth = 1;
  ctx.strokeRect(boxX - 10, boxY - 10, boxSize + 20, boxSize + 20);
  ctx.beginPath();
  for (let g = 1; g < 3; g++) {
    const gx = boxX + (boxSize * g) / 3;
    const gy = boxY + (boxSize * g) / 3;
    ctx.moveTo(gx, boxY - 10);
    ctx.lineTo(gx, boxY + boxSize + 10);
    ctx.moveTo(boxX - 10, gy);
    ctx.lineTo(boxX + boxSize + 10, gy);
  }
  ctx.stroke();

  // Full unexplored Peano maze blueprint ghost.
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(PX[0], PY[0]);
  for (let i = 1; i < TOTAL; i++) ctx.lineTo(PX[i], PY[i]);
  ctx.strokeStyle = 'rgba(92, 134, 198, 0.17)';
  ctx.lineWidth = Math.max(1.2, cellPx * 0.16);
  ctx.stroke();

  // Settled traced labyrinth behind the hot tail in luminous cyan.
  const coolEnd = Math.max(0, segIdx - HOT_TAIL);
  if (coolEnd > 0) {
    ctx.beginPath();
    ctx.moveTo(PX[0], PY[0]);
    for (let i = 1; i <= coolEnd; i++) ctx.lineTo(PX[i], PY[i]);
    ctx.strokeStyle = `rgba(68, 194, 242, ${(0.58 * fade).toFixed(3)})`;
    ctx.lineWidth = Math.max(1.8, cellPx * 0.24);
    ctx.stroke();
  }

  // Hot decaying tail directly behind the moving spark head (cyan -> gold -> white).
  const hotStart = Math.max(0, segIdx - HOT_TAIL);
  for (let i = hotStart; i <= segIdx; i++) {
    const x1 = PX[i];
    const y1 = PY[i];
    const x2 = i === segIdx ? headX : PX[i + 1];
    const y2 = i === segIdx ? headY : PY[i + 1];
    const k = (i - hotStart + 1) / (HOT_TAIL + 1);
    const hue = 196 - k * 158; // 196 cyan -> 38 amber
    const light = 54 + k * 36;
    const w = Math.max(1.8, cellPx * (0.24 + k * 0.22));

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = `hsla(${hue.toFixed(1)}, 96%, ${light.toFixed(0)}%, ${((0.55 + k * 0.45) * fade).toFixed(3)})`;
    ctx.lineWidth = w;
    ctx.stroke();
  }

  // Blit pre-baked radial halo and bright spark core at the tracing head.
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = fade;
  const pulseR = HEAD_GLOW * (0.92 + 0.14 * Math.sin(t * 9));
  ctx.drawImage(glowSprite, headX - pulseR, headY - pulseR, pulseR * 2, pulseR * 2);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#fffdf5';
  ctx.beginPath();
  ctx.arc(headX, headY, Math.max(2.6, cellPx * 0.22), 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Start and exit beacons.
  ctx.fillStyle = '#44c2f2';
  ctx.beginPath();
  ctx.arc(PX[0], PY[0], 3.5, 0, Math.PI * 2);
  ctx.fill();

  const gx = Math.min(SIDE - 1, Math.floor(GRID_X[segIdx] * SIDE));
  const gy = Math.min(SIDE - 1, Math.floor((1 - GRID_Y[segIdx]) * SIDE));
  tracedEl.textContent = `${String(segIdx).padStart(3, '0')} / ${TOTAL - 1}`;
  coordEl.textContent = `(${String(gx).padStart(2, '0')}, ${String(gy).padStart(2, '0')})`;
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
