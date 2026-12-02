/**
 * Hex ripple. A hexagonal lattice is drawn once to an offscreen canvas and blitted every
 * frame. The pointer lights the cells around it, and each time it moves it starts a ripple
 * that rolls out through the lattice as a glowing wavefront; cells lift and scale as the
 * light passes over them. A slow shimmer keeps the idle lattice breathing.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SIZE = 24; // px: centre-to-vertex of a cell
const POINTER_RADIUS = 170; // px: how far the pointer lights the cells around it
const RING_SPEED = 470; // px/s a ripple travels
const RING_WIDTH = 44; // px: thickness of the wavefront
const RING_LIFE = 1.5; // seconds before a ripple has faded
const RING_SPACING = 30; // px the pointer must move to start another ripple
const LIFT = 0.1; // how much a fully lit cell scales up
const AMBIENT = 0.06; // brightness of the idle shimmer
const MAX_RINGS = 10;
const LEVELS = 12; // brightness levels
const DPR_CAP = 1.5;
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const EDGE = 1.5; // px gap between cells
const AMBER = [245, 185, 66];
const PALE = [255, 232, 176];
const CELL_WIDTH = Math.sqrt(3) * SIZE;
const ROW_STEP = 1.5 * SIZE;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const lattice = document.createElement('canvas');
const latticeCtx = lattice.getContext('2d');

// The outline of one cell, centred on the origin, reused for the lattice and every fill.
const cell = new Path2D();
for (let corner = 0; corner < 6; corner++) {
  const angle = (60 * corner - 90) * DEG;
  const reach = SIZE - EDGE;
  if (corner) cell.lineTo(Math.cos(angle) * reach, Math.sin(angle) * reach);
  else cell.moveTo(Math.cos(angle) * reach, Math.sin(angle) * reach);
}
cell.closePath();

// One fill per level: amber at the dim end, nearly white at the bright end.
const fills = Array.from({ length: LEVELS + 1 }, (_, level) => {
  const t = level / LEVELS;
  const mix = t * t;
  const channel = (index) => Math.round(AMBER[index] + (PALE[index] - AMBER[index]) * mix);
  return `rgba(${channel(0)}, ${channel(1)}, ${channel(2)}, ${(0.1 + 0.8 * t).toFixed(3)})`;
});

const ringX = new Float32Array(MAX_RINGS);
const ringY = new Float32Array(MAX_RINGS);
const ringRadius = new Float32Array(MAX_RINGS);
const ringAge = new Float32Array(MAX_RINGS);
const ringFade = new Float32Array(MAX_RINGS);
let rings = 0;
let lastRingX = -1e9;
let lastRingY = -1e9;

const pointer = { x: 0, y: 0, active: false, scale: 0 };

let width = 0;
let height = 0;
let dpr = 1;
let cols = 0;
let rows = 0;
let cellX; // cell centre per cell
let cellY;
let level; // brightness level per cell
let lift; // scale per cell

function addRing(x, y) {
  if (rings >= MAX_RINGS) return;
  ringX[rings] = x;
  ringY[rings] = y;
  ringRadius[rings] = 0;
  ringAge[rings] = 0;
  ringFade[rings] = 1;
  rings++;
  lastRingX = x;
  lastRingY = y;
}

function build() {
  dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  width = hero.clientWidth;
  height = hero.clientHeight;
  if (!width || !height) return;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cols = Math.ceil(width / CELL_WIDTH) + 2;
  rows = Math.ceil(height / ROW_STEP) + 2;
  cellX = new Float32Array(cols * rows);
  cellY = new Float32Array(cols * rows);
  level = new Uint8Array(cols * rows);
  lift = new Float32Array(cols * rows);
  rings = 0;
  pointer.active = false;
  pointer.scale = 0;
  lastRingX = -1e9;
  lastRingY = -1e9;

  lattice.width = canvas.width;
  lattice.height = canvas.height;
  latticeCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  latticeCtx.strokeStyle = 'rgba(245, 185, 66, 0.17)';
  latticeCtx.lineWidth = 1;
  latticeCtx.lineJoin = 'round';
  latticeCtx.beginPath();
  let n = 0;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++, n++) {
      const cx = (col + (row & 1 ? 0.5 : 0)) * CELL_WIDTH;
      const cy = row * ROW_STEP;
      cellX[n] = cx;
      cellY[n] = cy;
      latticeCtx.moveTo(cx, cy - SIZE + EDGE);
      for (let corner = 1; corner <= 6; corner++) {
        const angle = (60 * corner - 90) * DEG;
        latticeCtx.lineTo(cx + Math.cos(angle) * (SIZE - EDGE), cy + Math.sin(angle) * (SIZE - EDGE));
      }
    }
  }
  latticeCtx.stroke();
}

function step(dt, time) {
  pointer.scale += ((pointer.active ? 1 : 0) - pointer.scale) * Math.min(1, dt * 12);

  for (let index = 0; index < rings; index++) {
    ringAge[index] += dt;
    ringRadius[index] += RING_SPEED * dt;
    if (ringAge[index] >= RING_LIFE) {
      rings--;
      ringX[index] = ringX[rings];
      ringY[index] = ringY[rings];
      ringRadius[index] = ringRadius[rings];
      ringAge[index] = ringAge[rings];
      ringFade[index] = ringFade[rings];
      index--;
      continue;
    }
    const left = 1 - ringAge[index] / RING_LIFE;
    ringFade[index] = left * left;
  }

  const reach = POINTER_RADIUS;
  const reachSquared = reach * reach;
  const pointerX = pointer.x;
  const pointerY = pointer.y;
  const pointerScale = pointer.scale;
  const ringWidthSquared = RING_WIDTH * RING_WIDTH;

  let n = 0;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++, n++) {
      const cx = cellX[n];
      const cy = cellY[n];
      let light = AMBIENT * (0.5 + 0.5 * Math.sin(time * 0.9 + col * 0.8 + row * 0.5));

      if (pointerScale > 0.01) {
        const dx = cx - pointerX;
        const dy = cy - pointerY;
        const distanceSquared = dx * dx + dy * dy;
        if (distanceSquared < reachSquared) {
          const near = 1 - Math.sqrt(distanceSquared) / reach;
          light += near * near * pointerScale;
        }
      }
      for (let index = 0; index < rings; index++) {
        const offset = Math.hypot(cx - ringX[index], cy - ringY[index]) - ringRadius[index];
        light += Math.exp((-offset * offset) / ringWidthSquared) * ringFade[index];
      }

      const intensity = Math.min(1, light);
      level[n] = intensity < 0.015 ? 0 : Math.max(1, Math.round(intensity * LEVELS));
      lift[n] = 1 + LIFT * intensity;
    }
  }
}

function draw() {
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(lattice, 0, 0, width, height);

  const hot = LEVELS - 2;
  for (let current = 1; current <= LEVELS; current++) {
    ctx.fillStyle = fills[current];
    const outline = current >= hot;
    if (outline) {
      ctx.strokeStyle = 'rgba(255, 243, 214, 0.75)';
      ctx.lineWidth = 1;
    }
    const count = cols * rows;
    for (let n = 0; n < count; n++) {
      if (level[n] !== current) continue;
      const scale = dpr * lift[n];
      ctx.setTransform(scale, 0, 0, scale, dpr * cellX[n], dpr * cellY[n]);
      ctx.fill(cell);
      if (outline) ctx.stroke(cell);
    }
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

let last = performance.now();
let elapsed = 0;
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  elapsed += dt;
  step(dt, elapsed);
  draw();
  requestAnimationFrame(frame);
}

window.addEventListener(
  'pointermove',
  (event) => {
    const x = event.clientX;
    const y = event.clientY;
    if (!pointer.active || Math.hypot(x - lastRingX, y - lastRingY) > RING_SPACING) addRing(x, y);
    pointer.x = x;
    pointer.y = y;
    pointer.active = true;
  },
  { passive: true },
);
window.addEventListener('pointerout', (event) => {
  if (!event.relatedTarget) pointer.active = false;
});
window.addEventListener('blur', () => {
  pointer.active = false;
});

build();
requestAnimationFrame(frame);
window.addEventListener('resize', build);
