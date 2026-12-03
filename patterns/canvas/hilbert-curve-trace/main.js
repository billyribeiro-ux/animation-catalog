/**
 * Glowing Hilbert space-filling curve trace with a smooth rainbow phase head.
 *
 * Precomputes the Order-5 Hilbert vertex sequence (1024 points) using bit-level quadrant
 * rotations. Every frame renders a ghost blueprint of the full lattice, a persistent illuminated
 * spectrum along the traced prefix, and a high-luminance rainbow comet head with a cached glow
 * sprite.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ORDER = 5; // recursion depth (5 => 32x32 = 1024 vertices)
const CYCLE_SECONDS = 8.5; // seconds for the phase head to sweep the entire curve
const TRAIL_SPAN = 340; // number of recent segments inside the luminous comet tail
const WARMUP = 0.26; // fraction of the path already traced on initial load
const HUE_SPEED = 42; // degrees per second of continuous spectral drift
const LINE_WIDTH = 2.6; // base stroke width of the active Hilbert ribbon
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const indexEl = document.querySelector('[data-index]');
const hueEl = document.querySelector('[data-hue]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const GRID = 1 << ORDER;
const TOTAL = GRID * GRID;

// Convert 1D Hilbert distance d in [0, N*N) to 2D coordinates (x, y).
const normX = new Float32Array(TOTAL);
const normY = new Float32Array(TOTAL);
for (let d = 0; d < TOTAL; d++) {
  let x = 0;
  let y = 0;
  let t = d;
  for (let s = 1; s < GRID; s <<= 1) {
    const rx = 1 & (t >> 1);
    const ry = 1 & (t ^ rx);
    if (ry === 0) {
      if (rx === 1) {
        x = s - 1 - x;
        y = s - 1 - y;
      }
      const tmp = x;
      x = y;
      y = tmp;
    }
    x += s * rx;
    y += s * ry;
    t >>= 2;
  }
  normX[d] = (x + 0.5) / GRID;
  normY[d] = (y + 0.5) / GRID;
}

const px = new Float32Array(TOTAL);
const py = new Float32Array(TOTAL);

// Pre-rendered radial glow sprite to avoid per-frame gradient allocations.
const glowSprite = document.createElement('canvas');
glowSprite.width = 96;
glowSprite.height = 96;
const gCtx = glowSprite.getContext('2d');
const gGrad = gCtx.createRadialGradient(48, 48, 2, 48, 48, 48);
gGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
gGrad.addColorStop(0.22, 'rgba(170, 240, 255, 0.8)');
gGrad.addColorStop(0.55, 'rgba(110, 170, 255, 0.25)');
gGrad.addColorStop(1, 'rgba(110, 170, 255, 0)');
gCtx.fillStyle = gGrad;
gCtx.fillRect(0, 0, 96, 96);

let width = 1;
let height = 1;
let boxX = 0;
let boxY = 0;
let boxSize = 1;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const margin = Math.min(width, height) * 0.085;
  boxSize = Math.min(height - margin * 2, width * 0.54);
  boxX = width >= 920 ? width * 0.94 - boxSize : (width - boxSize) * 0.5;
  boxY = (height - boxSize) * 0.5;

  for (let i = 0; i < TOTAL; i++) {
    px[i] = boxX + normX[i] * boxSize;
    py[i] = boxY + normY[i] * boxSize;
  }
}

function render(elapsed) {
  ctx.clearRect(0, 0, width, height);

  // Subtle architectural square framing the recursive lattice.
  ctx.fillStyle = 'rgba(14, 18, 30, 0.55)';
  ctx.strokeStyle = 'rgba(130, 160, 220, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(boxX - 18, boxY - 18, boxSize + 36, boxSize + 36, 14);
  ctx.fill();
  ctx.stroke();

  // Ghost blueprint of the full Order-5 Hilbert curve.
  ctx.strokeStyle = 'rgba(120, 150, 210, 0.12)';
  ctx.lineWidth = 1.1;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(px[0], py[0]);
  for (let i = 1; i < TOTAL; i++) ctx.lineTo(px[i], py[i]);
  ctx.stroke();

  const progress = (WARMUP + elapsed / CYCLE_SECONDS) % 1;
  const headFloat = progress * (TOTAL - 1);
  const headIdx = Math.floor(headFloat);
  const frac = headFloat - headIdx;
  const baseHue = (elapsed * HUE_SPEED) % 360;

  // Persistent ember trace across all vertices already visited in this pass.
  const BATCH = 16;
  ctx.lineWidth = 1.8;
  for (let start = 0; start < headIdx; start += BATCH) {
    const end = Math.min(headIdx, start + BATCH);
    const hue = (baseHue + (start / TOTAL) * 300) % 360;
    ctx.strokeStyle = `hsla(${hue.toFixed(0)}, 82%, 56%, 0.28)`;
    ctx.beginPath();
    ctx.moveTo(px[start], py[start]);
    for (let i = start + 1; i <= end; i++) ctx.lineTo(px[i], py[i]);
    ctx.stroke();
  }

  // Luminous rainbow comet tail sweeping behind the moving head.
  const tailStart = Math.max(0, headIdx - TRAIL_SPAN);
  const TAIL_STEP = 6;
  for (let s = tailStart; s < headIdx; s += TAIL_STEP) {
    const e = Math.min(headIdx, s + TAIL_STEP);
    const u = (e - tailStart) / Math.max(1, headIdx - tailStart);
    const hue = (baseHue + (e / TOTAL) * 320) % 360;
    const alpha = 0.14 + u * u * 0.86;
    ctx.strokeStyle = `hsla(${hue.toFixed(0)}, 95%, ${Math.round(54 + u * 24)}%, ${alpha.toFixed(3)})`;
    ctx.lineWidth = LINE_WIDTH * (0.65 + u * 0.85);
    ctx.beginPath();
    ctx.moveTo(px[s], py[s]);
    for (let i = s + 1; i <= e; i++) ctx.lineTo(px[i], py[i]);
    ctx.stroke();
  }

  // Interpolated head coordinate between headIdx and headIdx + 1.
  const nextIdx = Math.min(TOTAL - 1, headIdx + 1);
  const hx = px[headIdx] + (px[nextIdx] - px[headIdx]) * frac;
  const hy = py[headIdx] + (py[nextIdx] - py[headIdx]) * frac;
  const headHue = (baseHue + progress * 320) % 360;

  // Final fractional segment up to the exact phase head.
  ctx.strokeStyle = `hsl(${headHue.toFixed(0)}, 100%, 82%)`;
  ctx.lineWidth = LINE_WIDTH * 1.5;
  ctx.beginPath();
  ctx.moveTo(px[headIdx], py[headIdx]);
  ctx.lineTo(hx, hy);
  ctx.stroke();

  // Blit cached glow halo at the active rainbow head and two trailing sparks.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(glowSprite, hx - 46, hy - 46, 92, 92);
  const midBack = Math.max(0, headIdx - 18);
  ctx.globalAlpha = 0.45;
  ctx.drawImage(glowSprite, px[midBack] - 24, py[midBack] - 24, 48, 48);
  ctx.restore();

  // Crisp bright core dot at the head.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(hx, hy, 4.2, 0, Math.PI * 2);
  ctx.fill();

  indexEl.textContent = `${String(headIdx + 1).padStart(4, '0')} / ${TOTAL}`;
  hueEl.textContent = `${String(Math.round(headHue)).padStart(3, '0')}°`;
}

new ResizeObserver(() => {
  layout();
  render(0);
}).observe(hero);
layout();
render(0);

const startNow = performance.now();
function frame(now) {
  render((now - startNow) / 1000);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
