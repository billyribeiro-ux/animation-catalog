/**
 * Hexagon Packing Breathe.
 *
 * Builds an axial hexagonal ring lattice around a central nucleus and renders three
 * nested concentric hexagons per cell. Staggered harmonic waves propagate radially
 * outward, driving expansion, counter-rotation and warm terracotta crest accents.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RING_COUNT = 4; // concentric hexagonal rings around the center cell (4 -> 61 cells)
const NESTED_LEVELS = 3; // nested concentric hexagons drawn inside each packed cell
const BREATHE_SPEED = 2.05; // harmonic wave speed in radians per second
const RING_PHASE_LAG = 0.72; // phase delay in radians between successive concentric rings
const EXPAND_AMP = 0.17; // fractional radial breathing expansion amplitude
const ROTATE_AMP = 0.48; // peak per-cell harmonic rotation in radians
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseEl = document.querySelector('[data-phase]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Pre-compute unit hexagon vertices (pointy-top orientation).
const HEX_COS = new Float32Array(6);
const HEX_SIN = new Float32Array(6);
for (let i = 0; i < 6; i++) {
  const a = (i * Math.PI) / 3 - Math.PI / 6;
  HEX_COS[i] = Math.cos(a);
  HEX_SIN[i] = Math.sin(a);
}

// Build axial hex coordinates for rings 0..RING_COUNT.
const SQRT3 = Math.sqrt(3);
const cells = [];
for (let q = -RING_COUNT; q <= RING_COUNT; q++) {
  const r1 = Math.max(-RING_COUNT, -q - RING_COUNT);
  const r2 = Math.min(RING_COUNT, -q + RING_COUNT);
  for (let r = r1; r <= r2; r++) {
    const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(-q - r));
    // Unit-radius axial -> Cartesian for pointy-top hex grid.
    const ux = SQRT3 * (q + r * 0.5);
    const uy = 1.5 * r;
    const angle = Math.atan2(uy, ux);
    cells.push({ ring, ux, uy, angle });
  }
}

let width = 1;
let height = 1;
let cx = 0;
let cy = 0;
let hexR = 26;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const side = width >= 900;
  cx = side ? width * 0.65 : width * 0.5;
  cy = side ? height * 0.5 : height * 0.57;
  const maxSpan = Math.min(width * (side ? 0.34 : 0.44), height * 0.44);
  hexR = maxSpan / (RING_COUNT * SQRT3 + 1.65);
}

function drawHex(x, y, r, rot) {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const lx = HEX_COS[i] * r;
    const ly = HEX_SIN[i] * r;
    const px = x + lx * c - ly * s;
    const py = y + lx * s + ly * c;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function lerpColor(c1, c2, t) {
  const r = Math.round(c1[0] + (c2[0] - c1[0]) * t);
  const g = Math.round(c1[1] + (c2[1] - c1[1]) * t);
  const b = Math.round(c1[2] + (c2[2] - c1[2]) * t);
  return `rgb(${r}, ${g}, ${b})`;
}

const PINE = [20, 48, 42];
const SAGE = [58, 114, 104];
const TERRA = [199, 85, 46];
const CREAM = [245, 243, 236];

function render(now) {
  const t = now + 0.85;
  const phaseDeg = ((((t * BREATHE_SPEED) * 180) / Math.PI) % 360 + 360) % 360;
  phaseEl.textContent = `${String(Math.round(phaseDeg)).padStart(3, '0')}°`;

  // Warm travertine gallery backdrop.
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#eceae3';
  ctx.fillRect(0, 0, width, height);

  // Subtle concentric harmonic reference rings.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = 'rgba(20, 48, 42, 0.08)';
  ctx.lineWidth = 1;
  for (let ring = 1; ring <= RING_COUNT; ring++) {
    const wave = Math.sin(t * BREATHE_SPEED - ring * RING_PHASE_LAG);
    const guideR = hexR * ring * SQRT3 * (1 + EXPAND_AMP * 0.55 * wave);
    ctx.beginPath();
    ctx.arc(0, 0, guideR, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Slow global harmonic sway of the entire packed honeycomb.
  const globalRot = Math.sin(t * 0.42) * 0.16;
  ctx.rotate(globalRot);

  const nestedScales = [0.91, 0.62, 0.34];

  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    // Radial harmonic wave with subtle 6-fold angular ripple.
    const radialArg = t * BREATHE_SPEED - cell.ring * RING_PHASE_LAG + Math.cos(cell.angle * 3) * 0.25;
    const wave = Math.sin(radialArg);
    const crest = 0.5 + 0.5 * wave; // [0..1]

    // Breathing radial displacement pushes rings gently apart on inhale, tightens on exhale.
    const spacingMul = 1.03 + EXPAND_AMP * wave;
    const px = cell.ux * hexR * spacingMul;
    const py = cell.uy * hexR * spacingMul;
    const cellScale = 0.8 + 0.24 * crest;

    // Outer hex cell subtle paper-tinted fill + architectural pine border.
    const outerRot = ROTATE_AMP * wave * (cell.ring % 2 === 0 ? 1 : -1);
    const outerR = hexR * nestedScales[0] * cellScale;
    drawHex(px, py, outerR, outerRot);
    ctx.fillStyle = lerpColor(CREAM, [232, 228, 218], 1 - crest);
    ctx.fill();
    ctx.strokeStyle = lerpColor(SAGE, PINE, crest);
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Middle nested hexagon counter-rotates with staggered phase.
    if (NESTED_LEVELS >= 2) {
      const midWave = Math.sin(radialArg - 0.55);
      const midCrest = 0.5 + 0.5 * midWave;
      const midRot = -ROTATE_AMP * 1.35 * midWave + Math.PI / 6;
      const midR = hexR * nestedScales[1] * (0.76 + 0.28 * midCrest);
      drawHex(px, py, midR, midRot);
      ctx.strokeStyle = lerpColor(SAGE, TERRA, Math.pow(midCrest, 1.8));
      ctx.lineWidth = 1.65;
      ctx.stroke();
    }

    // Innermost nested hexagon breathes like a luminous terracotta/pine nucleus.
    if (NESTED_LEVELS >= 3) {
      const inWave = Math.sin(radialArg - 1.1);
      const inCrest = 0.5 + 0.5 * inWave;
      const inRot = ROTATE_AMP * 1.9 * inWave;
      const inR = hexR * nestedScales[2] * (0.62 + 0.45 * inCrest);
      drawHex(px, py, inR, inRot);
      ctx.fillStyle = lerpColor(PINE, TERRA, Math.pow(inCrest, 1.4));
      ctx.fill();
    }
  }

  ctx.restore();
}

new ResizeObserver(() => {
  layout();
  render(performance.now() / 1000);
}).observe(hero);

layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
