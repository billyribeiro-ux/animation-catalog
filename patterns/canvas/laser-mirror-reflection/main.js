/**
 * Laser mirror reflection. Computes exact 2D ray-segment intersections and specular
 * reflections inside a rotating regular polygonal mirror cavity, rendering layered ruby laser
 * glow, attenuated deeper bounces, and pre-baked impact flare sprites at every mirror hit.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CHAMBER_SIDES = 7; // mirror facets around the rotating cavity (7 = rich star caustics)
const MAX_BOUNCES = 18; // specular reflections traced per frame
const ROTATION_SPEED = 0.24; // radians per second of chamber rotation
const BEAM_SWEEP_SPEED = 0.38; // subtle emitter angle oscillation speed
const CHAMBER_RADIUS_RATIO = 0.41; // cavity radius relative to min(width, height)
const CENTER_X = 0.61; // cavity center x (fraction of viewport width)
const CENTER_Y = 0.5; // cavity center y (fraction of viewport height)
const WARMUP = 0.8; // initial clock offset in seconds
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const angleEl = document.querySelector('[data-angle]');
const bouncesEl = document.querySelector('[data-bounces]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Pre-render a ruby-white reflection spark sprite once.
const sparkSprite = (() => {
  const s = 56;
  const off = document.createElement('canvas');
  off.width = s;
  off.height = s;
  const octx = off.getContext('2d');
  const h = s / 2;
  const g = octx.createRadialGradient(h, h, 0, h, h, h);
  g.addColorStop(0, 'rgba(255, 245, 248, 1)');
  g.addColorStop(0.2, 'rgba(255, 78, 122, 0.88)');
  g.addColorStop(0.55, 'rgba(255, 30, 82, 0.22)');
  g.addColorStop(1, 'rgba(255, 20, 70, 0)');
  octx.fillStyle = g;
  octx.fillRect(0, 0, s, s);
  return off;
})();

let width = 1;
let height = 1;
let radius = 260;
let bgGrad = null;

// Reusable vertex and bounce point buffers.
const vx = new Float32Array(CHAMBER_SIDES);
const vy = new Float32Array(CHAMBER_SIDES);
const bx = new Float32Array(MAX_BOUNCES + 2);
const by = new Float32Array(MAX_BOUNCES + 2);

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  radius = Math.min(width, height) * CHAMBER_RADIUS_RATIO;
  const cx = width * CENTER_X;
  const cy = height * CENTER_Y;
  bgGrad = ctx.createRadialGradient(cx, cy, 12, cx, cy, Math.max(width, height) * 0.65);
  bgGrad.addColorStop(0, '#16111c');
  bgGrad.addColorStop(0.45, '#0c0b12');
  bgGrad.addColorStop(1, '#08090d');
}

// Trace laser beam inside polygon vertices (vx, vy) from origin (ox, oy) along unit dir (dx, dy).
function traceBeam(ox, oy, dx, dy) {
  let count = 0;
  bx[count] = ox;
  by[count] = oy;
  count++;

  let curX = ox;
  let curY = oy;
  let dirX = dx;
  let dirY = dy;

  for (let b = 0; b < MAX_BOUNCES; b++) {
    let bestT = Infinity;
    let hitNx = 0;
    let hitNy = 0;

    for (let i = 0; i < CHAMBER_SIDES; i++) {
      const j = (i + 1) % CHAMBER_SIDES;
      const ax = vx[i];
      const ay = vy[i];
      const sx = vx[j] - ax;
      const sy = vy[j] - ay;

      const denom = dirX * sy - dirY * sx;
      if (Math.abs(denom) < 1e-7) continue;

      const qx = ax - curX;
      const qy = ay - curY;
      const t = (qx * sy - qy * sx) / denom;
      const u = (qx * dirY - qy * dirX) / denom;

      if (t > 1e-3 && u >= -1e-4 && u <= 1 + 1e-4 && t < bestT) {
        bestT = t;
        const len = Math.hypot(sx, sy);
        // Inward-facing normal for CCW polygon.
        hitNx = -sy / len;
        hitNy = sx / len;
      }
    }

    if (!Number.isFinite(bestT)) break;
    curX += dirX * bestT;
    curY += dirY * bestT;
    bx[count] = curX;
    by[count] = curY;
    count++;

    // Reflect direction across facet normal.
    const dot = dirX * hitNx + dirY * hitNy;
    dirX -= 2 * dot * hitNx;
    dirY -= 2 * dot * hitNy;
    const dLen = Math.hypot(dirX, dirY);
    dirX /= dLen;
    dirY /= dLen;
  }

  return count;
}

function render(elapsed) {
  const t = elapsed + WARMUP;
  const cx = width * CENTER_X;
  const cy = height * CENTER_Y;
  const rot = t * ROTATION_SPEED;

  for (let i = 0; i < CHAMBER_SIDES; i++) {
    const a = rot + (i / CHAMBER_SIDES) * Math.PI * 2;
    vx[i] = cx + Math.cos(a) * radius;
    vy[i] = cy + Math.sin(a) * radius;
  }

  // Emitter anchored inside the chamber near the left quadrant, sweeping gently.
  const emitX = cx - radius * 0.56;
  const emitY = cy + radius * 0.14;
  const aimAngle = -0.34 + Math.sin(t * BEAM_SWEEP_SPEED) * 0.42;
  const points = traceBeam(emitX, emitY, Math.cos(aimAngle), Math.sin(aimAngle));

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle calibration reticle behind mirror chamber.
  ctx.strokeStyle = 'rgba(170, 190, 218, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 1.12, 0, Math.PI * 2);
  ctx.stroke();

  // Mirror chamber outer structural bezel & reflective interior fill.
  ctx.beginPath();
  ctx.moveTo(vx[0], vy[0]);
  for (let i = 1; i < CHAMBER_SIDES; i++) ctx.lineTo(vx[i], vy[i]);
  ctx.closePath();
  ctx.fillStyle = 'rgba(18, 22, 32, 0.65)';
  ctx.fill();
  ctx.strokeStyle = '#536278';
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Inner mirrored chrome coating.
  ctx.strokeStyle = '#c8d8ee';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Corner optical mount rivets.
  ctx.fillStyle = '#d9e5f5';
  for (let i = 0; i < CHAMBER_SIDES; i++) {
    ctx.beginPath();
    ctx.arc(vx[i], vy[i], 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw laser beam segments in additive passes (outer ruby bloom -> core incandescent line).
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (let i = 0; i < points - 1; i++) {
    const decay = Math.pow(0.92, i);
    const x0 = bx[i];
    const y0 = by[i];
    const x1 = bx[i + 1];
    const y1 = by[i + 1];

    ctx.strokeStyle = `rgba(255, 32, 86, ${(0.18 * decay).toFixed(3)})`;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    ctx.strokeStyle = `rgba(255, 72, 118, ${(0.52 * decay).toFixed(3)})`;
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    ctx.strokeStyle = `rgba(255, 232, 238, ${(0.95 * decay).toFixed(3)})`;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }

  // Impact reflection flares at every mirror contact point and emitter aperture.
  for (let i = 0; i < points; i++) {
    const decay = Math.pow(0.93, i);
    const sz = (i === 0 ? 36 : 26) * (0.55 + 0.45 * decay);
    ctx.globalAlpha = 0.85 * decay;
    ctx.drawImage(sparkSprite, bx[i] - sz * 0.5, by[i] - sz * 0.5, sz, sz);
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  // Emitter housing ring.
  ctx.fillStyle = '#1d2433';
  ctx.strokeStyle = '#ff6b8d';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(emitX, emitY, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const deg = ((rot * 180) / Math.PI) % 360;
  angleEl.textContent = `${deg.toFixed(1).padStart(5, '0')}°`;
  bouncesEl.textContent = String(Math.max(0, points - 1)).padStart(2, '0');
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
