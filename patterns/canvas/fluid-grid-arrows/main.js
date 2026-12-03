/**
 * Fluid Grid Arrows.
 *
 * Evaluates a superposition of drifting 2D Rankine vortex cores plus ambient shear across
 * a structured Eulerian vector grid, rendering color-coded directional velocity arrows
 * scaled by local flow speed along with subtle glowing vortex core markers.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRID_SPACING = 38; // pixel spacing between adjacent velocity grid nodes
const VORTEX_STRENGTH = 1850; // circulation strength of each drifting vortex core
const CORE_RADIUS = 88; // Rankine smoothing radius in pixels (prevents center singularity)
const AMBIENT_FLOW = 2.6; // subtle background horizontal stream velocity
const DRIFT_SPEED = 0.58; // angular orbit rate of the drifting vortex cores in rad/s
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const peakEl = document.querySelector('[data-peak]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Pre-rendered soft glow sprites for positive (cyan) and negative (amber) vortex cores.
function makeCoreGlow(r, g, b) {
  const off = document.createElement('canvas');
  off.width = 160;
  off.height = 160;
  const o = off.getContext('2d');
  const grad = o.createRadialGradient(80, 80, 2, 80, 80, 80);
  grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.42)`);
  grad.addColorStop(0.4, `rgba(${r}, ${g}, ${b}, 0.14)`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  o.fillStyle = grad;
  o.fillRect(0, 0, 160, 160);
  return off;
}

const cwGlow = makeCoreGlow(255, 148, 66);
const ccwGlow = makeCoreGlow(46, 212, 245);

// Pre-computed 64-entry speed color ramp lookup table (zero per-arrow string building).
const RAMP_STOPS = [
  [0.0, 37, 82, 150],
  [0.34, 31, 196, 230],
  [0.64, 69, 240, 165],
  [0.85, 255, 157, 59],
  [1.0, 255, 77, 93],
];
const RAMP_SIZE = 64;
const SPEED_COLORS = new Array(RAMP_SIZE);
for (let i = 0; i < RAMP_SIZE; i++) {
  const t = i / (RAMP_SIZE - 1);
  let s = 0;
  while (s < RAMP_STOPS.length - 2 && t > RAMP_STOPS[s + 1][0]) s++;
  const a = RAMP_STOPS[s];
  const b = RAMP_STOPS[s + 1];
  const u = (t - a[0]) / Math.max(0.0001, b[0] - a[0]);
  const r = Math.round(a[1] + (b[1] - a[1]) * u);
  const g = Math.round(a[2] + (b[2] - a[2]) * u);
  const bl = Math.round(a[3] + (b[3] - a[3]) * u);
  SPEED_COLORS[i] = `rgb(${r}, ${g}, ${bl})`;
}

// Four counter-rotating drifting vortex definitions (normalized viewport orbits).
const VORTEX_DEFS = [
  { bx: 0.54, by: 0.36, ax: 0.14, ay: 0.16, fx: 1.0, fy: 1.35, ph: 0.2, sign: 1 },
  { bx: 0.78, by: 0.62, ax: 0.13, ay: 0.18, fx: 0.85, fy: 1.15, ph: 1.9, sign: -1 },
  { bx: 0.64, by: 0.68, ax: 0.17, ay: 0.14, fx: 1.25, fy: 0.9, ph: 3.7, sign: 1 },
  { bx: 0.44, by: 0.52, ax: 0.15, ay: 0.2, fx: 0.92, fy: 1.4, ph: 5.1, sign: -1 },
];

const vxPos = new Float32Array(VORTEX_DEFS.length);
const vyPos = new Float32Array(VORTEX_DEFS.length);

let width = 1;
let height = 1;
let cols = 1;
let rows = 1;
let offsetX = 0;
let offsetY = 0;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  cols = Math.max(4, Math.floor(width / GRID_SPACING));
  rows = Math.max(4, Math.floor(height / GRID_SPACING));
  offsetX = (width - (cols - 1) * GRID_SPACING) * 0.5;
  offsetY = (height - (rows - 1) * GRID_SPACING) * 0.5;
}

function render(now) {
  const t = now + 2.1;
  const coreSq = CORE_RADIUS * CORE_RADIUS;

  // Advance drifting vortex positions smoothly from wall-clock time.
  for (let v = 0; v < VORTEX_DEFS.length; v++) {
    const d = VORTEX_DEFS[v];
    vxPos[v] = (d.bx + Math.cos(t * DRIFT_SPEED * d.fx + d.ph) * d.ax) * width;
    vyPos[v] = (d.by + Math.sin(t * DRIFT_SPEED * d.fy + d.ph * 1.3) * d.ay) * height;
  }

  // Deep naval CFD canvas backdrop.
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#080d17';
  ctx.fillRect(0, 0, width, height);

  // Faint Eulerian grid dots.
  ctx.fillStyle = 'rgba(130, 165, 208, 0.14)';
  for (let r = 0; r < rows; r++) {
    const gy = offsetY + r * GRID_SPACING;
    for (let c = 0; c < cols; c++) {
      const gx = offsetX + c * GRID_SPACING;
      ctx.fillRect(gx - 0.75, gy - 0.75, 1.5, 1.5);
    }
  }

  // Soft glowing aura under each drifting vortex core.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let v = 0; v < VORTEX_DEFS.length; v++) {
    const sprite = VORTEX_DEFS[v].sign > 0 ? ccwGlow : cwGlow;
    const size = CORE_RADIUS * 2.5;
    ctx.drawImage(sprite, vxPos[v] - size * 0.5, vyPos[v] - size * 0.5, size, size);
  }
  ctx.restore();

  // Evaluate velocity vector at each grid node and draw speed-colored arrows.
  let maxSpeed = 0;
  const maxRef = 17.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let r = 0; r < rows; r++) {
    const gy = offsetY + r * GRID_SPACING;
    for (let c = 0; c < cols; c++) {
      const gx = offsetX + c * GRID_SPACING;
      let u = AMBIENT_FLOW;
      let v = Math.sin(gx * 0.008 + t * 0.8) * 1.1;

      for (let k = 0; k < VORTEX_DEFS.length; k++) {
        const dx = gx - vxPos[k];
        const dy = gy - vyPos[k];
        const r2 = dx * dx + dy * dy + coreSq;
        const factor = (VORTEX_DEFS[k].sign * VORTEX_STRENGTH) / r2;
        u += -dy * factor;
        v += dx * factor;
      }

      const speed = Math.hypot(u, v);
      if (speed > maxSpeed) maxSpeed = speed;
      const norm = Math.min(1, speed / maxRef);
      const colorIdx = Math.min(RAMP_SIZE - 1, Math.floor(norm * (RAMP_SIZE - 1)));
      const inv = speed > 0.0001 ? 1 / speed : 0;
      const dirX = u * inv;
      const dirY = v * inv;
      const perpX = -dirY;
      const perpY = dirX;

      const halfLen = GRID_SPACING * (0.18 + norm * 0.27);
      const tipX = gx + dirX * halfLen;
      const tipY = gy + dirY * halfLen;
      const tailX = gx - dirX * halfLen;
      const tailY = gy - dirY * halfLen;
      const headLen = 4.2 + norm * 4.4;
      const headW = 2.6 + norm * 2.4;

      ctx.strokeStyle = SPEED_COLORS[colorIdx];
      ctx.lineWidth = 1.2 + norm * 1.15;
      ctx.globalAlpha = 0.42 + norm * 0.58;
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(tipX, tipY);
      ctx.moveTo(tipX - dirX * headLen + perpX * headW, tipY - dirY * headLen + perpY * headW);
      ctx.lineTo(tipX, tipY);
      ctx.lineTo(tipX - dirX * headLen - perpX * headW, tipY - dirY * headLen - perpY * headW);
      ctx.stroke();
    }
  }

  // Crisp vortex eye markers showing rotation polarity.
  ctx.globalAlpha = 1;
  for (let v = 0; v < VORTEX_DEFS.length; v++) {
    const x = vxPos[v];
    const y = vyPos[v];
    const pos = VORTEX_DEFS[v].sign > 0;
    const stroke = pos ? 'rgba(92, 232, 255, 0.78)' : 'rgba(255, 168, 92, 0.82)';

    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(x, y, 10, t * 2.2 * VORTEX_DEFS[v].sign, t * 2.2 * VORTEX_DEFS[v].sign + Math.PI * 1.45);
    ctx.stroke();

    ctx.fillStyle = pos ? '#7eeeff' : '#ffb873';
    ctx.beginPath();
    ctx.arc(x, y, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  peakEl.textContent = (maxSpeed * 0.24).toFixed(1);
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
