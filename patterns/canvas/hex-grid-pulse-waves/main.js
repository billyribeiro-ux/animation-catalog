/**
 * Hex grid pulse waves: a honeycomb grid of flat-top hexagons ripples with expanding
 * concentric energy waves and smooth scale breathing driven by wall-clock time.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HEX_RADIUS = 27; // outer radius of each hexagon in CSS pixels
const WAVE_SPEED = 240; // radial expansion speed of energy rings in px/s
const WAVE_PERIOD = 225; // pixel distance between successive concentric wave crests
const RING_SHARPNESS = 2.6; // exponent sharpening each energy wave crest
const MIN_SCALE = 0.62; // resting minimum cell scale in wave troughs
const MAX_SCALE = 0.96; // expanded peak cell scale on wave crests
const BREATH_SPEED = 1.6; // ambient breathing frequency (rad/s)
const BG_COLOR = '#eef2f6';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const cellsEl = document.querySelector('[data-cells]');
const radiusEl = document.querySelector('[data-radius]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let cells = [];

// Precompute unit hexagon vertex offsets (pointy-top honeycomb).
const HEX_COS = new Float32Array(6);
const HEX_SIN = new Float32Array(6);
for (let i = 0; i < 6; i++) {
  const a = (Math.PI / 3) * i - Math.PI / 6;
  HEX_COS[i] = Math.cos(a);
  HEX_SIN[i] = Math.sin(a);
}

function buildGrid() {
  cells = [];
  const dx = Math.sqrt(3) * HEX_RADIUS;
  const dy = 1.5 * HEX_RADIUS;
  const cols = Math.ceil(width / dx) + 2;
  const rows = Math.ceil(height / dy) + 2;

  for (let row = -1; row <= rows; row++) {
    const offset = (row & 1) ? dx * 0.5 : 0;
    const cy = row * dy;
    for (let col = -1; col <= cols; col++) {
      const cx = col * dx + offset;
      cells.push({ x: cx, y: cy, phase: (row * 0.35 + col * 0.25) });
    }
  }
  cellsEl.textContent = String(cells.length).padStart(3, '0');
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildGrid();
}

function traceHex(cx, cy, r) {
  ctx.beginPath();
  ctx.moveTo(cx + HEX_COS[0] * r, cy + HEX_SIN[0] * r);
  for (let i = 1; i < 6; i++) {
    ctx.lineTo(cx + HEX_COS[i] * r, cy + HEX_SIN[i] * r);
  }
  ctx.closePath();
}

function render(now) {
  ctx.fillStyle = BG_COLOR;
  ctx.fillRect(0, 0, width, height);

  // Wave emitter gently orbits right-of-center to balance the editorial copy.
  const originX = (width >= 900 ? width * 0.65 : width * 0.5) + Math.cos(now * 0.45) * 44;
  const originY = height * 0.5 + Math.sin(now * 0.6) * 32;
  const k = (Math.PI * 2) / WAVE_PERIOD;
  const travel = now * WAVE_SPEED;

  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    const dist = Math.hypot(cell.x - originX, cell.y - originY);

    // Primary expanding concentric wave plus subtle harmonic ripple and breathing.
    const primary = 0.5 + 0.5 * Math.cos((dist - travel) * k);
    const pulse = Math.pow(primary, RING_SHARPNESS);
    const harmonic = 0.5 + 0.5 * Math.cos((dist - travel * 0.62) * k * 0.5 + 1.4);
    const breath = 0.5 + 0.5 * Math.sin(now * BREATH_SPEED + cell.phase);

    // Soft radial vignette falloff far from the emitter keeps focus crisp.
    const atten = Math.max(0.25, 1 - dist / (Math.max(width, height) * 0.92));
    const energy = Math.min(1, (pulse * 0.85 + harmonic * 0.22) * atten);

    const scale = MIN_SCALE + (MAX_SCALE - MIN_SCALE) * (energy * 0.78 + breath * 0.22);
    const r = HEX_RADIUS * scale;

    traceHex(cell.x, cell.y, r);

    // Architectural tonal progression: pale slate -> crisp cerulean -> deep cobalt core.
    const fillR = Math.round(226 - energy * 204);
    const fillG = Math.round(233 - energy * 92);
    const fillB = Math.round(240 - energy * 62);
    ctx.fillStyle = `rgb(${fillR}, ${fillG}, ${fillB})`;
    ctx.fill();

    ctx.strokeStyle =
      energy > 0.45
        ? `rgba(10, 127, 168, ${(0.35 + energy * 0.55).toFixed(2)})`
        : 'rgba(19, 32, 46, 0.13)';
    ctx.lineWidth = energy > 0.55 ? 1.5 : 1;
    ctx.stroke();

    // Inner bright resonance core on active wave crest hexagons.
    if (energy > 0.58) {
      traceHex(cell.x, cell.y, r * 0.46);
      ctx.fillStyle = `rgba(220, 248, 255, ${((energy - 0.58) * 1.9).toFixed(2)})`;
      ctx.fill();
    }
  }

  // Subtle concentric wavefront ring accent at the emitter origin.
  const leadR = (travel % WAVE_PERIOD) + 18;
  ctx.strokeStyle = 'rgba(10, 127, 168, 0.34)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(originX, originY, leadR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#0a7fa8';
  ctx.beginPath();
  ctx.arc(originX, originY, 4.2, 0, Math.PI * 2);
  ctx.fill();

  radiusEl.textContent = `${String(Math.round(leadR)).padStart(3, '0')} px`;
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
