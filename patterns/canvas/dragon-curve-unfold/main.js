/**
 * Heighway dragon fractal unfolding segment by segment with crisp glowing vertices and subtle
 * zoom framing.
 *
 * Precomputes dragon curve vertex arrays for orders 0..MAX_ORDER. Between integer orders, every
 * odd vertex interpolates smoothly from the midpoint of its parent segment out to its folded
 * 90-degree hinge position, creating a continuous origami unfolding while a damped bounding-box
 * camera frames the growing fractal cleanly inside the viewport.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MIN_ORDER = 5; // starting fold generation in the continuous cycle
const MAX_ORDER = 11; // deepest fold generation (2^11 = 2048 segments)
const ORDERS_PER_SEC = 0.85; // unfolding generations per wall-clock second
const WARMUP_ORDER = 5.6; // generation already visible at initial load
const VERTEX_STEP = 1; // draw glowing vertex nodes every Nth active hinge
const STROKE_WIDTH = 2.1; // base width of the dragon curve polyline
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const genEl = document.querySelector('[data-gen]');
const segsEl = document.querySelector('[data-segs]');
const zoomEl = document.querySelector('[data-zoom]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;

// Cached radial glow sprites (ice blue and warm gold vertices).
function makeGlow(core, mid, outer) {
  const c = document.createElement('canvas');
  c.width = 44;
  c.height = 44;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(22, 22, 1, 22, 22, 22);
  grad.addColorStop(0, core);
  grad.addColorStop(0.32, mid);
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  g.fillRect(0, 0, 44, 44);
  return c;
}
const goldGlow = makeGlow('rgba(255,252,235,1)', 'rgba(247,201,107,0.82)', 'rgba(247,201,107,0)');
const iceGlow = makeGlow('rgba(245,252,255,1)', 'rgba(94,204,255,0.75)', 'rgba(94,204,255,0)');

// Precompute Heighway dragon polylines for orders 0..MAX_ORDER.
// Each step replaces segment A -> B with A -> M -> B where M is the right-triangle apex
// alternating left (+1) and right (-1) of segment AB.
const levels = [];
levels.push({
  x: new Float32Array([0, 1]),
  y: new Float32Array([0, 0]),
  bounds: { cx: 0.5, cy: 0, span: 1 },
});

for (let order = 1; order <= MAX_ORDER; order++) {
  const prev = levels[order - 1];
  const prevSegs = prev.x.length - 1;
  const count = prevSegs * 2 + 1;
  const nx = new Float32Array(count);
  const ny = new Float32Array(count);

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < prevSegs; i++) {
    const ax = prev.x[i];
    const ay = prev.y[i];
    const bx = prev.x[i + 1];
    const by = prev.y[i + 1];
    const dx = bx - ax;
    const dy = by - ay;
    const sign = i % 2 === 0 ? 1 : -1;
    // Right-isosceles triangle apex rotated +/- 45 deg at 1/sqrt(2) length = midpoint +/- perp/2.
    const mx = (ax + bx) * 0.5 - sign * dy * 0.5;
    const my = (ay + by) * 0.5 + sign * dx * 0.5;

    nx[i * 2] = ax;
    ny[i * 2] = ay;
    nx[i * 2 + 1] = mx;
    ny[i * 2 + 1] = my;
  }
  nx[count - 1] = prev.x[prevSegs];
  ny[count - 1] = prev.y[prevSegs];

  for (let i = 0; i < count; i++) {
    if (nx[i] < minX) minX = nx[i];
    if (nx[i] > maxX) maxX = nx[i];
    if (ny[i] < minY) minY = ny[i];
    if (ny[i] > maxY) maxY = ny[i];
  }
  levels.push({
    x: nx,
    y: ny,
    bounds: {
      cx: (minX + maxX) * 0.5,
      cy: (minY + maxY) * 0.5,
      span: Math.max(maxX - minX, maxY - minY, 0.5),
    },
  });
}

// Reusable scratch buffers for the interpolated vertices of the active unfolding generation.
const maxVerts = (1 << MAX_ORDER) + 1;
const curX = new Float32Array(maxVerts);
const curY = new Float32Array(maxVerts);

let bgGlow = null;
function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const cx = width * 0.58;
  const cy = height * 0.5;
  bgGlow = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.min(width, height) * 0.6);
  bgGlow.addColorStop(0, 'rgba(38, 86, 148, 0.24)');
  bgGlow.addColorStop(0.55, 'rgba(18, 34, 66, 0.12)');
  bgGlow.addColorStop(1, 'rgba(7, 9, 16, 0)');
}

function render(elapsed) {
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#070910';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = bgGlow;
  ctx.fillRect(0, 0, width, height);

  // Smooth ping-pong unfolding cycle between MIN_ORDER and MAX_ORDER.
  const spanOrders = MAX_ORDER - MIN_ORDER;
  const travel = (WARMUP_ORDER - MIN_ORDER) + elapsed * ORDERS_PER_SEC;
  const cycle = travel % (spanOrders * 2);
  const orderFloat = cycle <= spanOrders ? MIN_ORDER + cycle : MAX_ORDER - (cycle - spanOrders);

  const baseOrder = Math.min(MAX_ORDER - 1, Math.floor(orderFloat));
  const rawFrac = orderFloat - baseOrder;
  // Smooth ease for crisp hinge unfolding.
  const foldT = rawFrac * rawFrac * (3 - 2 * rawFrac);

  const prev = levels[baseOrder];
  const next = levels[baseOrder + 1];
  const vertCount = next.x.length;
  const segCount = vertCount - 1;

  // Interpolate odd vertices smoothly out from their parent segment midpoints.
  for (let i = 0; i < vertCount; i++) {
    if ((i & 1) === 0) {
      curX[i] = next.x[i];
      curY[i] = next.y[i];
    } else {
      const midX = (next.x[i - 1] + next.x[i + 1]) * 0.5;
      const midY = (next.y[i - 1] + next.y[i + 1]) * 0.5;
      curX[i] = midX + (next.x[i] - midX) * foldT;
      curY[i] = midY + (next.y[i] - midY) * foldT;
    }
  }

  // Smooth zoom framing blending parent and child bounding boxes plus subtle breathing zoom.
  const bCx = prev.bounds.cx + (next.bounds.cx - prev.bounds.cx) * foldT;
  const bCy = prev.bounds.cy + (next.bounds.cy - prev.bounds.cy) * foldT;
  const bSpan = prev.bounds.span + (next.bounds.span - prev.bounds.span) * foldT;
  const zoomPulse = 1 + Math.sin(elapsed * 0.55) * 0.055;

  const stageCx = width >= 920 ? width * 0.58 : width * 0.5;
  const stageCy = height * 0.51;
  const basePx = Math.min(width * 0.62, height * 0.66);
  const scale = (basePx / bSpan) * zoomPulse;
  const rot = -0.35 + (orderFloat - MIN_ORDER) * 0.14;
  const cosR = Math.cos(rot);
  const sinR = Math.sin(rot);

  // Subtle architectural framing reticle around the zoom window.
  const frameR = basePx * 0.54;
  ctx.strokeStyle = 'rgba(107, 199, 255, 0.10)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(stageCx, stageCy, frameR, 0, Math.PI * 2);
  ctx.moveTo(stageCx - frameR * 1.12, stageCy);
  ctx.lineTo(stageCx + frameR * 1.12, stageCy);
  ctx.moveTo(stageCx, stageCy - frameR * 1.12);
  ctx.lineTo(stageCx, stageCy + frameR * 1.12);
  ctx.stroke();

  // Helper mapping fractal world space into framed viewport pixels.
  const toScreenX = (wx, wy) => stageCx + ((wx - bCx) * cosR - (wy - bCy) * sinR) * scale;
  const toScreenY = (wx, wy) => stageCy + ((wx - bCx) * sinR + (wy - bCy) * cosR) * scale;

  // Draw the unfolding Heighway dragon curve in luminous gradient chunks along its arc length.
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const CHUNK = Math.max(2, Math.floor(segCount / 42));
  const leadWave = (elapsed * 0.38) % 1;

  for (let s = 0; s < segCount; s += CHUNK) {
    const end = Math.min(segCount, s + CHUNK);
    const u = (s + end) * 0.5 / segCount;
    // Traveling gold pulse along the ice-blue fractal ribbon.
    let distWave = Math.abs(u - leadWave);
    if (distWave > 0.5) distWave = 1 - distWave;
    const pulse = Math.exp(-((distWave / 0.11) ** 2));

    const hue = 198 + u * 26 - pulse * 160;
    const light = 58 + pulse * 26;
    ctx.strokeStyle = `hsla(${hue.toFixed(0)}, 92%, ${light.toFixed(0)}%, ${(0.72 + pulse * 0.28).toFixed(3)})`;
    ctx.lineWidth = STROKE_WIDTH * (0.85 + pulse * 0.85);
    ctx.beginPath();
    for (let i = s; i <= end; i++) {
      const sx = toScreenX(curX[i], curY[i]);
      const sy = toScreenY(curX[i], curY[i]);
      if (i === s) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
  }

  // Crisp glowing vertices at active unfolding hinges (capped for software-rendering speed).
  ctx.globalCompositeOperation = 'lighter';
  const maxGlowVerts = 72;
  const stride = Math.max(VERTEX_STEP * 2, Math.ceil(vertCount / maxGlowVerts));
  for (let i = 1; i < vertCount; i += stride) {
    const sx = toScreenX(curX[i], curY[i]);
    const sy = toScreenY(curX[i], curY[i]);
    const isHinge = (i & 1) === 1;
    const sprite = isHinge ? goldGlow : iceGlow;
    const sz = isHinge ? 18 + foldT * 10 : 14;
    ctx.drawImage(sprite, sx - sz * 0.5, sy - sz * 0.5, sz, sz);
  }

  // Highlight the traveling wave vertex with an extra bright beacon.
  const leadIdx = Math.min(vertCount - 1, Math.floor(leadWave * segCount));
  const lx = toScreenX(curX[leadIdx], curY[leadIdx]);
  const ly = toScreenY(curX[leadIdx], curY[leadIdx]);
  ctx.drawImage(goldGlow, lx - 24, ly - 24, 48, 48);

  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(lx, ly, 3.2, 0, Math.PI * 2);
  ctx.fill();

  genEl.textContent = orderFloat.toFixed(1).padStart(4, '0');
  segsEl.textContent = String(segCount).padStart(4, '0');
  zoomEl.textContent = `${(zoomPulse * (1 + (orderFloat - MIN_ORDER) * 0.08)).toFixed(2)}×`;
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
