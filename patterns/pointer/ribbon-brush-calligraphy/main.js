/**
 * Ribbon brush calligraphy.
 *
 * Models a fixed-angle broad-edge calligraphy nib gliding smoothly behind the pointer on a
 * framed washi sheet. Each ribbon quad connects consecutive nib-edge endpoints so thickness
 * naturally narrows along the nib axis and swells across perpendicular sweeps.
 */

// --- Tunables ---------------------------------------------------------------------------------
const NIB_ANGLE_DEG = 66; // fixed broad-edge nib angle in degrees
const NIB_HALF_WIDTH = 24; // half-width of the flat nib in px
const MIN_HALF_THICK = 2.4; // minimum hairline radius along the nib axis
const BRUSH_EASE = 0.22; // smoothing speed of the virtual nib following the pointer
const INK_COLOR = '#191715'; // primary sumi ink pigment
const ACCENT_INK = '#b93a24'; // cinnabar flourish ink for live sweeps
const SUBSTEPS = 6; // interpolated ribbon quads per frame
// ---------------------------------------------------------------------------------------------

const paper = document.querySelector('[data-paper]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const nibRad = (NIB_ANGLE_DEG * Math.PI) / 180;
const nibDx = Math.cos(nibRad);
const nibDy = -Math.sin(nibRad);

let width = 1;
let height = 1;
const strokes = [];
let activeStroke = null;
let strokeIndex = 0;

const brush = {
  x: 0,
  y: 0,
  tx: 0,
  ty: 0,
  vx: 0,
  vy: 0,
  tracking: false,
  phase: 0,
};

function addSample(stroke, x, y, speed) {
  const prev = stroke.pts[stroke.pts.length - 1];
  const dx = prev ? x - prev.x : 1;
  const dy = prev ? y - prev.y : 0;
  const len = Math.hypot(dx, dy) || 1;
  // Projection perpendicular to the flat nib yields natural thick/thin modulation
  const cross = Math.abs((dx / len) * nibDy - (dy / len) * nibDx);
  const pressure = Math.max(0.62, Math.min(1.08, 1.06 - speed * 0.006));
  const halfW = (MIN_HALF_THICK + (NIB_HALF_WIDTH - MIN_HALF_THICK) * (0.18 + 0.82 * cross)) * pressure;
  stroke.pts.push({
    x,
    y,
    lx: x - nibDx * halfW,
    ly: y - nibDy * halfW,
    rx: x + nibDx * halfW,
    ry: y + nibDy * halfW,
    w: halfW * 2,
  });
}

function seedOpeningFlourish() {
  strokes.length = 0;
  const intro = { color: INK_COLOR, pts: [] };
  const steps = 72;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = width * (0.14 + t * 0.72);
    const y = height * (0.54 - Math.sin(t * Math.PI * 1.35) * 0.24 + Math.sin(t * Math.PI * 2.7) * 0.05);
    addSample(intro, x, y, 10);
  }
  strokes.push(intro);
}

function resize() {
  width = Math.max(1, paper.clientWidth);
  height = Math.max(1, paper.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  seedOpeningFlourish();
  if (!brush.tracking) {
    brush.x = width * 0.5;
    brush.y = height * 0.5;
    brush.tx = brush.x;
    brush.ty = brush.y;
  }
  drawAll();
}

paper.addEventListener('pointermove', (event) => {
  const rect = paper.getBoundingClientRect();
  const nx = event.clientX - rect.left;
  const ny = event.clientY - rect.top;

  if (!brush.tracking) {
    brush.tracking = true;
    // Start cleanly inside the sheet so the first live stroke curves gracefully
    brush.x = Math.max(48, nx - 160);
    brush.y = Math.max(48, ny - 54);
    brush.tx = nx;
    brush.ty = ny;
    brush.vx = 0;
    brush.vy = -10;
    strokeIndex = 1;
    activeStroke = { color: ACCENT_INK, pts: [] };
    strokes.push(activeStroke);
    addSample(activeStroke, brush.x, brush.y, 8);
    return;
  }

  const jump = Math.hypot(nx - brush.tx, ny - brush.ty);
  if (jump > 160) {
    // Give large leaps a fresh curved wrist-arc impulse so the ribbon swells and tapers
    strokeIndex++;
    brush.vx = (nx - brush.x) * 0.04;
    brush.vy = -(Math.abs(nx - brush.x) * 0.08 + 14);
    activeStroke = { color: strokeIndex % 2 === 1 ? ACCENT_INK : '#2b4768', pts: [] };
    strokes.push(activeStroke);
    addSample(activeStroke, brush.x, brush.y, 10);
  }
  brush.tx = nx;
  brush.ty = ny;
});

function drawStroke(stroke) {
  const pts = stroke.pts;
  if (pts.length < 2) return;
  ctx.fillStyle = stroke.color;
  ctx.strokeStyle = stroke.color;
  ctx.lineWidth = 0.8;

  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    ctx.beginPath();
    ctx.moveTo(a.lx, a.ly);
    ctx.lineTo(b.lx, b.ly);
    ctx.lineTo(b.rx, b.ry);
    ctx.lineTo(a.rx, a.ry);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

function drawGuides() {
  ctx.strokeStyle = 'rgba(24, 22, 20, 0.07)';
  ctx.lineWidth = 1;
  for (const frac of [0.28, 0.5, 0.72]) {
    ctx.beginPath();
    ctx.moveTo(32, height * frac);
    ctx.lineTo(width - 32, height * frac);
    ctx.stroke();
  }
}

function drawAll() {
  ctx.clearRect(0, 0, width, height);
  drawGuides();
  for (const stroke of strokes) {
    drawStroke(stroke);
  }

  if (brush.tracking) {
    ctx.save();
    ctx.strokeStyle = '#b93a24';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(brush.x - nibDx * NIB_HALF_WIDTH, brush.y - nibDy * NIB_HALF_WIDTH);
    ctx.lineTo(brush.x + nibDx * NIB_HALF_WIDTH, brush.y + nibDy * NIB_HALF_WIDTH);
    ctx.stroke();
    ctx.restore();
  }
}

function tick() {
  if (brush.tracking && activeStroke) {
    const dx = brush.tx - brush.x;
    const dy = brush.ty - brush.y;
    const dist = Math.hypot(dx, dy);

    if (dist > 0.7 || Math.hypot(brush.vx, brush.vy) > 0.5) {
      const prevX = brush.x;
      const prevY = brush.y;
      // Spring-damped nib with subtle wrist inertia produces natural calligraphic curves
      brush.vx = (brush.vx + dx * BRUSH_EASE * 0.55) * 0.62;
      brush.vy = (brush.vy + dy * BRUSH_EASE * 0.55) * 0.62;
      const nextX = brush.x + brush.vx;
      const nextY = brush.y + brush.vy;
      const speed = Math.hypot(nextX - prevX, nextY - prevY);

      for (let s = 1; s <= SUBSTEPS; s++) {
        const f = s / SUBSTEPS;
        addSample(activeStroke, prevX + (nextX - prevX) * f, prevY + (nextY - prevY) * f, speed);
      }

      brush.x = nextX;
      brush.y = nextY;
      const last = activeStroke.pts[activeStroke.pts.length - 1];
      readout.textContent = `NIB ${NIB_ANGLE_DEG}° · STROKE ${last.w.toFixed(1)}PX`;
      if (activeStroke.pts.length > 900) {
        activeStroke.pts.splice(0, activeStroke.pts.length - 900);
      }
    }
  }

  drawAll();
  requestAnimationFrame(tick);
}

new ResizeObserver(resize).observe(paper);
resize();
requestAnimationFrame(tick);
