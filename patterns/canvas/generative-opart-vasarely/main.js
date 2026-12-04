/**
 * Vasarely-style optical bulge on canvas.
 *
 * A flat checkerboard lattice is warped through two drifting spherical lenses: every lattice
 * point inside a lens radius is pushed outward along a sine profile, so cells magnify toward
 * the bulge centre and compress at its rim — the Vega illusion. Corner heights shade the
 * cells, and the checker phase drifts so the field keeps moving.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 34; // cells across
const ROWS = 20; // cells down
const STRENGTH = 0.85; // 0..1 — how hard the lens pushes lattice points outward
const BULGE_SHARE = 0.46; // lens radius as a share of the smaller canvas side
const FLOW = 0.55; // checker columns flipped per second
const LENSES = [
  { sx: 0.30, sy: 0.24, fx: 0.34, fy: 0.21, ph: 0.0, scale: 1.0 },
  { sx: 0.24, sy: 0.30, fx: 0.27, fy: 0.33, ph: 2.4, scale: 0.72 },
];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readCells = document.querySelector('[data-read-cells]');
const readLenses = document.querySelector('[data-read-lenses]');
const readPhase = document.querySelector('[data-read-phase]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const GW = COLS + 1;
const GH = ROWS + 1;
const wx = new Float32Array(GW * GH);
const wy = new Float32Array(GW * GH);
const shade = new Float32Array(GW * GH);
const lensX = new Float32Array(LENSES.length);
const lensY = new Float32Array(LENSES.length);
const lensR = new Float32Array(LENSES.length);

let width = 1, height = 1;
let lastPhase = '';

// quantised shading palettes, pre-built so the frame loop only assigns strings
const DARKS = [];
const LIGHTS = [];
for (let k = 0; k < 8; k++) {
  const t = k / 7;
  const d = Math.round(13 + t * 50);
  const l = Math.round(237 - t * -18);
  DARKS.push(`rgb(${d}, ${d}, ${Math.round(17 + t * 57)})`);
  LIGHTS.push(`rgb(${l}, ${Math.round(l - 3)}, ${Math.round(220 + t * 35)})`);
}
const SEAM = '#101014';

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function update(now) {
  const baseR = Math.min(width, height) * BULGE_SHARE;
  for (let f = 0; f < LENSES.length; f++) {
    const p = LENSES[f];
    lensX[f] = width * (0.5 + p.sx * Math.sin(now * p.fx + p.ph));
    lensY[f] = height * (0.5 + p.sy * Math.sin(now * p.fy + p.ph * 1.3));
    lensR[f] = baseR * p.scale * (1 + 0.08 * Math.sin(now * 0.5 + p.ph));
  }
  const stepX = width / COLS;
  const stepY = height / ROWS;
  for (let gy = 0; gy < GH; gy++) {
    for (let gx = 0; gx < GW; gx++) {
      let X = gx * stepX;
      let Y = gy * stepY;
      let s = 0;
      for (let f = 0; f < LENSES.length; f++) {
        const dx = X - lensX[f], dy = Y - lensY[f];
        const r = Math.sqrt(dx * dx + dy * dy) + 1e-6;
        const R = lensR[f];
        if (r < R) {
          const th = (r / R) * (Math.PI / 2);
          const push = (Math.sin(th) * R - r) * STRENGTH;
          X += (dx / r) * push;
          Y += (dy / r) * push;
          s += Math.cos(th);
        }
      }
      const g = gy * GW + gx;
      wx[g] = X;
      wy[g] = Y;
      shade[g] = s;
    }
  }
}

function render(now) {
  ctx.fillStyle = SEAM;
  ctx.fillRect(0, 0, width, height);
  const phase = Math.floor(now * FLOW);
  ctx.lineWidth = 1;
  ctx.strokeStyle = SEAM;
  for (let j = 0; j < ROWS; j++) {
    for (let i = 0; i < COLS; i++) {
      const a = j * GW + i;
      const b = a + 1;
      const c = a + GW;
      const d = c + 1;
      const light = (i + j + phase) % 2 === 0;
      const s = (shade[a] + shade[b] + shade[c] + shade[d]) * 0.25;
      const q = Math.min(7, (s * 7) | 0);
      ctx.fillStyle = light ? LIGHTS[q] : DARKS[q];
      ctx.beginPath();
      ctx.moveTo(wx[a], wy[a]);
      ctx.lineTo(wx[b], wy[b]);
      ctx.lineTo(wx[d], wy[d]);
      ctx.lineTo(wx[c], wy[c]);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  // lens centres marked with a faint reticle
  ctx.strokeStyle = 'rgba(255, 178, 87, 0.4)';
  ctx.lineWidth = 1.5;
  for (let f = 0; f < LENSES.length; f++) {
    ctx.beginPath();
    ctx.arc(lensX[f], lensY[f], 7, 0, Math.PI * 2);
    ctx.moveTo(lensX[f] - 13, lensY[f]);
    ctx.lineTo(lensX[f] + 13, lensY[f]);
    ctx.moveTo(lensX[f], lensY[f] - 13);
    ctx.lineTo(lensX[f], lensY[f] + 13);
    ctx.stroke();
  }

  const ph = String(phase % 1000).padStart(3, '0');
  if (ph !== lastPhase) {
    readPhase.textContent = ph;
    lastPhase = ph;
  }
}

new ResizeObserver(layout).observe(hero);
layout();
update(performance.now() / 1000);
render(performance.now() / 1000);

let lastMs = performance.now();
function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.34, Math.max(0, (nowMs - lastMs) / 1000));
  lastMs = nowMs;
  update(now);
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
