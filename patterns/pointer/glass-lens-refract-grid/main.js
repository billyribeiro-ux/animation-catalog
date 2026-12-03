/**
 * Glass lens refract grid: a circular optical cursor glides across an architectural drafting
 * coordinate grid, magnifying and convex-warping every line and datum arc beneath the glass with
 * subtle chromatic rim dispersion and machined specular highlights.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LENS_RADIUS = 124; // circular glass loupe radius in px
const MAGNIFY = 2.15; // radial convex lens refraction index (> 1 magnifies and bows lines outward)
const CHROMA_SHIFT = 2.4; // subtle red/cyan chromatic aberration near the glass rim in px
const MINOR_STEP = 26; // px spacing of the fine geometric grid
const MAJOR_EVERY = 4; // major ruled coordinate axis every N minor lines
const SMOOTHING = 11; // exponential cursor follow speed
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const sectorEl = document.querySelector('[data-sector]');
const xyEl = document.querySelector('[data-xy]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1280;
let height = 720;

const target = { x: 1280 * 0.72, y: 720 * 0.34 };
const lens = { x: 1280 * 0.72, y: 720 * 0.34 };
let initialized = false;

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!initialized) {
    target.x = width * 0.72;
    target.y = height * 0.34;
    lens.x = target.x;
    lens.y = target.y;
    initialized = true;
  }
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  target.x = event.clientX - rect.left;
  target.y = event.clientY - rect.top;
});

stage.addEventListener('pointerleave', () => {
  target.x = width * 0.72;
  target.y = height * 0.34;
});

// Convex radial lens mapping: maps a world-space point into refracted screen coordinates inside
// the glass circle while preserving exact continuity at the lens rim.
const ATAN_MAG = Math.atan(MAGNIFY);
function warpPoint(wx, wy, cx, cy, chromaOffset = 0) {
  const dx = wx - cx;
  const dy = wy - cy;
  const r = Math.hypot(dx, dy);
  if (r < 0.0001) return { x: cx, y: cy };
  const clamped = Math.min(r, LENS_RADIUS * 1.12);
  const mappedR = (LENS_RADIUS * Math.atan((clamped * MAGNIFY) / LENS_RADIUS)) / ATAN_MAG;
  const edgeWeight = Math.min(1, mappedR / LENS_RADIUS);
  const finalR = mappedR + chromaOffset * edgeWeight * edgeWeight;
  return {
    x: cx + (dx / r) * finalR,
    y: cy + (dy / r) * finalR,
  };
}

function drawFlatDraftingSheet() {
  ctx.fillStyle = '#f4f1ea';
  ctx.fillRect(0, 0, width, height);

  const originX = width * 0.5;
  const originY = height * 0.5;
  const cols = Math.ceil(width / MINOR_STEP) + 2;
  const rows = Math.ceil(height / MINOR_STEP) + 2;
  const startCol = -Math.ceil(cols / 2);
  const startRow = -Math.ceil(rows / 2);

  // Fine minor grid lines.
  ctx.strokeStyle = 'rgba(28, 34, 44, 0.1)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let c = startCol; c <= -startCol; c++) {
    if (c % MAJOR_EVERY === 0) continue;
    const x = Math.round(originX + c * MINOR_STEP) + 0.5;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let r = startRow; r <= -startRow; r++) {
    if (r % MAJOR_EVERY === 0) continue;
    const y = Math.round(originY + r * MINOR_STEP) + 0.5;
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  // Major ruled coordinate axes.
  ctx.strokeStyle = 'rgba(24, 34, 52, 0.24)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let c = startCol; c <= -startCol; c++) {
    if (c % MAJOR_EVERY !== 0) continue;
    const x = Math.round(originX + c * MINOR_STEP) + 0.5;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let r = startRow; r <= -startRow; r++) {
    if (r % MAJOR_EVERY !== 0) continue;
    const y = Math.round(originY + r * MINOR_STEP) + 0.5;
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  // Primary architectural datum rings and diagonal sightlines.
  ctx.strokeStyle = 'rgba(28, 88, 166, 0.26)';
  ctx.lineWidth = 1.25;
  [104, 208, 312].forEach((radius) => {
    ctx.beginPath();
    ctx.arc(originX, originY, radius, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Crisp drafting crosshairs at major intersections.
  ctx.strokeStyle = 'rgba(22, 24, 28, 0.45)';
  ctx.lineWidth = 1;
  ctx.font = '500 9px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = 'rgba(55, 58, 66, 0.56)';
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  for (let c = startCol; c <= -startCol; c += MAJOR_EVERY) {
    for (let r = startRow; r <= -startRow; r += MAJOR_EVERY) {
      const x = originX + c * MINOR_STEP;
      const y = originY + r * MINOR_STEP;
      if (x < 24 || x > width - 24 || y < 24 || y > height - 24) continue;
      ctx.beginPath();
      ctx.moveTo(x - 5, y);
      ctx.lineTo(x + 5, y);
      ctx.moveTo(x, y - 5);
      ctx.lineTo(x, y + 5);
      ctx.stroke();
      const colChar = String.fromCharCode(65 + (((c / MAJOR_EVERY) + 8) % 26));
      const rowNum = String(Math.abs(r / MAJOR_EVERY) + 1).padStart(2, '0');
      ctx.fillText(`${colChar}${rowNum}`, x + 5, y + 4);
    }
  }
}

function drawRefractedLine(x0, y0, x1, y1, cx, cy, chromaOffset) {
  const steps = 26;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = warpPoint(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, cx, cy, chromaOffset);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
}

function drawRefractedCircle(ox, oy, radius, cx, cy, chromaOffset) {
  const steps = 64;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const p = warpPoint(ox + Math.cos(a) * radius, oy + Math.sin(a) * radius, cx, cy, chromaOffset);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
}

function drawRefractedGridPass(cx, cy, strokeMinor, strokeMajor, strokeArc, lineScale, chromaOffset) {
  const originX = width * 0.5;
  const originY = height * 0.5;
  const reach = LENS_RADIUS * 1.06;
  const minCol = Math.floor((cx - reach - originX) / MINOR_STEP);
  const maxCol = Math.ceil((cx + reach - originX) / MINOR_STEP);
  const minRow = Math.floor((cy - reach - originY) / MINOR_STEP);
  const maxRow = Math.ceil((cy + reach - originY) / MINOR_STEP);

  ctx.strokeStyle = strokeMinor;
  ctx.lineWidth = 1.15 * lineScale;
  for (let c = minCol; c <= maxCol; c++) {
    if (c % MAJOR_EVERY === 0) continue;
    const x = originX + c * MINOR_STEP;
    drawRefractedLine(x, cy - reach, x, cy + reach, cx, cy, chromaOffset);
  }
  for (let r = minRow; r <= maxRow; r++) {
    if (r % MAJOR_EVERY === 0) continue;
    const y = originY + r * MINOR_STEP;
    drawRefractedLine(cx - reach, y, cx + reach, y, cx, cy, chromaOffset);
  }

  ctx.strokeStyle = strokeMajor;
  ctx.lineWidth = 1.8 * lineScale;
  for (let c = minCol; c <= maxCol; c++) {
    if (c % MAJOR_EVERY !== 0) continue;
    const x = originX + c * MINOR_STEP;
    drawRefractedLine(x, cy - reach, x, cy + reach, cx, cy, chromaOffset);
  }
  for (let r = minRow; r <= maxRow; r++) {
    if (r % MAJOR_EVERY !== 0) continue;
    const y = originY + r * MINOR_STEP;
    drawRefractedLine(cx - reach, y, cx + reach, y, cx, cy, chromaOffset);
  }

  ctx.strokeStyle = strokeArc;
  ctx.lineWidth = 2.0 * lineScale;
  [104, 208, 312].forEach((radius) => {
    const dist = Math.abs(Math.hypot(cx - originX, cy - originY) - radius);
    if (dist < reach + 24) drawRefractedCircle(originX, originY, radius, cx, cy, chromaOffset);
  });
}

function drawGlassLens(cx, cy) {
  // Soft drop shadow cast onto the paper beneath the elevated optical loupe.
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx + 9, cy + 16, LENS_RADIUS * 0.99, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20, 24, 34, 0.12)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx + 4, cy + 8, LENS_RADIUS * 0.995, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20, 24, 34, 0.09)';
  ctx.fill();
  ctx.restore();

  // Clip interior of circular glass lens.
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, LENS_RADIUS, 0, Math.PI * 2);
  ctx.clip();

  // Optical glass crown tint (slightly brighter & cooler than surrounding paper).
  ctx.fillStyle = '#faf9f5';
  ctx.fillRect(cx - LENS_RADIUS, cy - LENS_RADIUS, LENS_RADIUS * 2, LENS_RADIUS * 2);

  // Subtle chromatic dispersion fringe passes (red shifted out, blue shifted in) + sharp ink core.
  drawRefractedGridPass(cx, cy, 'rgba(218, 64, 52, 0.12)', 'rgba(218, 64, 52, 0.24)', 'rgba(218, 64, 52, 0.22)', 1, CHROMA_SHIFT);
  drawRefractedGridPass(cx, cy, 'rgba(28, 126, 214, 0.12)', 'rgba(28, 126, 214, 0.24)', 'rgba(28, 126, 214, 0.22)', 1, -CHROMA_SHIFT);
  drawRefractedGridPass(cx, cy, 'rgba(24, 32, 46, 0.2)', 'rgba(18, 28, 46, 0.56)', 'rgba(24, 86, 170, 0.62)', 1, 0);

  // Magnified intersection dots & labels inside the lens.
  const originX = width * 0.5;
  const originY = height * 0.5;
  const reach = LENS_RADIUS * 0.9;
  const minCol = Math.floor((cx - reach - originX) / (MINOR_STEP * MAJOR_EVERY));
  const maxCol = Math.ceil((cx + reach - originX) / (MINOR_STEP * MAJOR_EVERY));
  const minRow = Math.floor((cy - reach - originY) / (MINOR_STEP * MAJOR_EVERY));
  const maxRow = Math.ceil((cy + reach - originY) / (MINOR_STEP * MAJOR_EVERY));
  ctx.font = '600 13px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = '#182438';
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  for (let mc = minCol; mc <= maxCol; mc++) {
    for (let mr = minRow; mr <= maxRow; mr++) {
      const wx = originX + mc * MINOR_STEP * MAJOR_EVERY;
      const wy = originY + mr * MINOR_STEP * MAJOR_EVERY;
      if (Math.hypot(wx - cx, wy - cy) > LENS_RADIUS * 0.85) continue;
      const p = warpPoint(wx, wy, cx, cy, 0);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = '#1c58a6';
      ctx.fill();
      const colChar = String.fromCharCode(65 + ((mc + 8 + 26) % 26));
      const rowNum = String(Math.abs(mr) + 1).padStart(2, '0');
      ctx.fillStyle = '#182438';
      ctx.fillText(`${colChar}${rowNum}`, p.x + 8, p.y + 6);
    }
  }

  // Curved glass rim shading & overhead specular highlight crescent.
  const rimGrad = ctx.createRadialGradient(
    cx - LENS_RADIUS * 0.28,
    cy - LENS_RADIUS * 0.28,
    LENS_RADIUS * 0.2,
    cx,
    cy,
    LENS_RADIUS,
  );
  rimGrad.addColorStop(0, 'rgba(255, 255, 255, 0.26)');
  rimGrad.addColorStop(0.72, 'rgba(220, 234, 248, 0.04)');
  rimGrad.addColorStop(0.92, 'rgba(28, 56, 98, 0.14)');
  rimGrad.addColorStop(1, 'rgba(18, 28, 48, 0.34)');
  ctx.fillStyle = rimGrad;
  ctx.fillRect(cx - LENS_RADIUS, cy - LENS_RADIUS, LENS_RADIUS * 2, LENS_RADIUS * 2);

  // Glossy specular glass arc along upper-left edge.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, LENS_RADIUS - 11, Math.PI * 1.1, Math.PI * 1.44);
  ctx.stroke();

  // Center fine loupe crosshair.
  ctx.strokeStyle = 'rgba(28, 88, 166, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - 10, cy);
  ctx.lineTo(cx + 10, cy);
  ctx.moveTo(cx, cy - 10);
  ctx.lineTo(cx, cy + 10);
  ctx.stroke();
  ctx.restore();

  // Machined bezel ring and cardinal compass ticks around the glass.
  ctx.strokeStyle = '#1c2432';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(cx, cy, LENS_RADIUS, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, LENS_RADIUS - 2.5, 0, Math.PI * 2);
  ctx.stroke();
}

function render(dt) {
  const factor = 1 - Math.exp(-SMOOTHING * dt);
  lens.x += (target.x - lens.x) * factor;
  lens.y += (target.y - lens.y) * factor;

  drawFlatDraftingSheet();
  drawGlassLens(lens.x, lens.y);

  const majorStep = MINOR_STEP * MAJOR_EVERY;
  const colIdx = Math.round((lens.x - width * 0.5) / majorStep);
  const rowIdx = Math.round((lens.y - height * 0.5) / majorStep);
  const colChar = String.fromCharCode(65 + ((colIdx + 8 + 26) % 26));
  const rowNum = String(Math.abs(rowIdx) + 1).padStart(2, '0');
  sectorEl.textContent = `${colChar}-${rowNum}`;
  xyEl.textContent = `${String(Math.round(lens.x)).padStart(3, '0')}, ${String(Math.round(lens.y)).padStart(3, '0')}`;
}

resize();
render(0.016);
new ResizeObserver(resize).observe(stage);

let lastNow = performance.now();
function frame(now) {
  const dt = Math.min(0.12, Math.max(0.001, (now - lastNow) / 1000));
  lastNow = now;
  render(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
