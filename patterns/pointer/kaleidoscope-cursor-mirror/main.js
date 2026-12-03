/**
 * Kaleidoscope Cursor Mirror.
 *
 * Pointer motion records luminous stroke segments relative to the center of the stage and
 * renders them with 6-fold dihedral (rotational + mirror) symmetry, producing radiant
 * iridescent mandala forms that glow softly and fade cleanly over time.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLDS = 6; // 6-fold radial kaleidoscope symmetry
const STROKE_LIFETIME = 7.5; // seconds before an older stroke fades away completely
const MAX_SEGMENTS = 240; // maximum live stroke segments kept in the trail buffer
const BASE_WIDTH = 3.2; // px crisp inner luminous filament width
const GLOW_MULTIPLIER = 3.8; // outer soft aura multiplier around each stroke
const HUE_SPEED = 0.55; // hue shift rate per pixel of pointer travel
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const strokesEl = document.querySelector('[data-strokes]');
const radiusEl = document.querySelector('[data-radius]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let cx = 0;
let cy = 0;

const segments = [];
let hueCursor = 195;
let seeded = false;

const pointer = {
  x: 0,
  y: 0,
  prevX: 0,
  prevY: 0,
  hasPrev: false,
  active: false,
};

function addSegment(x0, y0, x1, y1, widthScale = 1) {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  if (dist < 1.2) return;
  hueCursor = (hueCursor + dist * HUE_SPEED) % 360;
  segments.push({
    x0: x0 - cx,
    y0: y0 - cy,
    x1: x1 - cx,
    y1: y1 - cy,
    age: 0,
    hue: hueCursor,
    w: BASE_WIDTH * widthScale,
  });
  if (segments.length > MAX_SEGMENTS) segments.shift();
}

function seedMandala() {
  const steps = 42;
  const maxR = Math.min(width, height) * 0.34;
  let prevX = cx + Math.cos(0.15) * (maxR * 0.32);
  let prevY = cy + Math.sin(0.15) * (maxR * 0.32);

  for (let i = 1; i <= steps; i++) {
    const u = i / steps;
    const angle = 0.15 + u * 1.15;
    const r = maxR * (0.32 + Math.sin(u * Math.PI) * 0.62);
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    addSegment(prevX, prevY, x, y, 0.75 + Math.sin(u * Math.PI) * 0.55);
    prevX = x;
    prevY = y;
  }
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  cx = width * 0.5;
  cy = height * 0.5;
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!seeded && width > 10) {
    seeded = true;
    seedMandala();
  }
}

resize();
new ResizeObserver(resize).observe(stage);

function onPointer(event) {
  const rect = stage.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  pointer.active = true;
  if (!pointer.hasPrev) {
    pointer.prevX = x;
    pointer.prevY = y;
    pointer.hasPrev = true;
  } else {
    const dist = Math.hypot(x - pointer.prevX, y - pointer.prevY);
    const sub = Math.max(1, Math.min(12, Math.ceil(dist / 14)));
    let lx = pointer.prevX;
    let ly = pointer.prevY;
    const wScale = Math.max(0.75, Math.min(1.55, 0.85 + dist * 0.015));
    for (let s = 1; s <= sub; s++) {
      const u = s / sub;
      const nx = pointer.prevX + (x - pointer.prevX) * u;
      const ny = pointer.prevY + (y - pointer.prevY) * u;
      addSegment(lx, ly, nx, ny, wScale);
      lx = nx;
      ly = ny;
    }
    pointer.prevX = x;
    pointer.prevY = y;
  }
  pointer.x = x;
  pointer.y = y;
}

stage.addEventListener('pointerenter', onPointer);
stage.addEventListener('pointermove', onPointer);
stage.addEventListener('pointerleave', () => {
  pointer.active = false;
  pointer.hasPrev = false;
});

// Precompute 6-fold cosine/sine table
const sectorCos = new Float32Array(FOLDS);
const sectorSin = new Float32Array(FOLDS);
for (let k = 0; k < FOLDS; k++) {
  const a = (k * Math.PI * 2) / FOLDS;
  sectorCos[k] = Math.cos(a);
  sectorSin[k] = Math.sin(a);
}

let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.08, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const t = now * 0.001;

  for (let i = segments.length - 1; i >= 0; i--) {
    segments[i].age += dt;
    if (segments[i].age >= STROKE_LIFETIME) {
      segments.splice(i, 1);
    }
  }

  ctx.clearRect(0, 0, width, height);

  // Subtle 6-axis optical kaleidoscope mirror guidelines & concentric rings
  const guideR = Math.min(width, height) * 0.43;
  ctx.save();
  ctx.strokeStyle = 'rgba(186, 166, 255, 0.08)';
  ctx.lineWidth = 1;
  for (let k = 0; k < FOLDS; k++) {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + sectorCos[k] * guideR, cy + sectorSin[k] * guideR);
    ctx.stroke();
  }
  for (const frac of [0.35, 0.68, 1]) {
    ctx.strokeStyle = frac === 1 ? 'rgba(186, 166, 255, 0.12)' : 'rgba(186, 166, 255, 0.06)';
    ctx.beginPath();
    ctx.arc(cx, cy, guideR * frac, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Draw all 6-fold mirrored luminous strokes with additive glow compositing
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const seg of segments) {
    const lifeFrac = 1 - seg.age / STROKE_LIFETIME;
    const alpha = Math.pow(lifeFrac, 1.15);
    const hue = (seg.hue + t * 14) % 360;

    // Outer luminous glow pass
    ctx.strokeStyle = `hsla(${hue.toFixed(0)}, 92%, 62%, ${(alpha * 0.24).toFixed(3)})`;
    ctx.lineWidth = seg.w * GLOW_MULTIPLIER;
    ctx.beginPath();
    for (let k = 0; k < FOLDS; k++) {
      const c = sectorCos[k];
      const s = sectorSin[k];
      // Primary rotated segment
      ctx.moveTo(cx + seg.x0 * c - seg.y0 * s, cy + seg.x0 * s + seg.y0 * c);
      ctx.lineTo(cx + seg.x1 * c - seg.y1 * s, cy + seg.x1 * s + seg.y1 * c);
      // Mirror-reflected twin across the radial wedge axis
      ctx.moveTo(cx + seg.x0 * c + seg.y0 * s, cy + seg.x0 * s - seg.y0 * c);
      ctx.lineTo(cx + seg.x1 * c + seg.y1 * s, cy + seg.x1 * s - seg.y1 * c);
    }
    ctx.stroke();

    // Crisp bright incandescent core pass
    ctx.strokeStyle = `hsla(${hue.toFixed(0)}, 96%, 82%, ${(alpha * 0.92).toFixed(3)})`;
    ctx.lineWidth = seg.w * (0.55 + lifeFrac * 0.45);
    ctx.beginPath();
    for (let k = 0; k < FOLDS; k++) {
      const c = sectorCos[k];
      const s = sectorSin[k];
      ctx.moveTo(cx + seg.x0 * c - seg.y0 * s, cy + seg.x0 * s + seg.y0 * c);
      ctx.lineTo(cx + seg.x1 * c - seg.y1 * s, cy + seg.x1 * s + seg.y1 * c);
      ctx.moveTo(cx + seg.x0 * c + seg.y0 * s, cy + seg.x0 * s - seg.y0 * c);
      ctx.lineTo(cx + seg.x1 * c + seg.y1 * s, cy + seg.x1 * s - seg.y1 * c);
    }
    ctx.stroke();
  }

  // Symmetrical 6-fold pointer beads when pointer is active
  if (pointer.active) {
    const rx = pointer.x - cx;
    const ry = pointer.y - cy;
    ctx.fillStyle = 'rgba(255, 245, 255, 0.92)';
    for (let k = 0; k < FOLDS; k++) {
      const c = sectorCos[k];
      const s = sectorSin[k];
      ctx.beginPath();
      ctx.arc(cx + rx * c - ry * s, cy + rx * s + ry * c, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + rx * c + ry * s, cy + rx * s - ry * c, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Luminous center hub
  ctx.fillStyle = 'rgba(220, 198, 255, 0.65)';
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  const rad = pointer.active ? Math.hypot(pointer.x - cx, pointer.y - cy) : 0;
  strokesEl.textContent = String(segments.length).padStart(3, '0');
  radiusEl.textContent = `${String(Math.round(rad)).padStart(3, '0')} px`;

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
