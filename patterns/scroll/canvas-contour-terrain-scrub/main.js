/**
 * Contour terrain scrub: a procedural heightfield is evaluated on a grid every frame;
 * hypsometric tints come from the same field via a low-resolution ImageData pass, and
 * marching squares extracts contour lines at fixed elevations, so when scroll raises
 * and drifts the peaks the lines morph exactly like a real topo sheet.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const GRID_COLS = 96; // sample columns across the viewport
const GRID_ROWS = 60; // sample rows down the viewport
const LEVELS = 14; // contour lines between sea level and the summit
const SCRUB = 0.8; // seconds the terrain lags behind the scroll
const MAX_ELEV = 2850; // metres at height 1
const INTERVAL = 250; // metres between labelled index contours
const PEAKS = [
  { x0: 0.30, y0: 0.62, x1: 0.44, y1: 0.42, r: 0.16, a0: 0.25, a1: 0.72 },
  { x0: 0.58, y0: 0.30, x1: 0.66, y1: 0.52, r: 0.19, a0: 0.15, a1: 0.88 },
  { x0: 0.80, y0: 0.68, x1: 0.86, y1: 0.62, r: 0.13, a0: 0.10, a1: 0.52 },
];
const TINTS = [
  [0.0, [247, 242, 228]], [0.28, [238, 226, 199]], [0.52, [219, 193, 152]],
  [0.72, [196, 152, 104]], [0.88, [156, 105, 66]], [1.0, [110, 71, 46]],
];
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const elevOut = document.querySelector('[data-elev]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const COLS = GRID_COLS + 1;
const ROWS = GRID_ROWS + 1;
const field = new Float32Array(COLS * ROWS);
const tintLUT = [];
for (let i = 0; i < 64; i++) {
  const t = i / 63;
  let a = TINTS[0];
  let b = TINTS[TINTS.length - 1];
  for (let k = 0; k < TINTS.length - 1; k++) {
    if (t >= TINTS[k][0] && t <= TINTS[k + 1][0]) {
      a = TINTS[k];
      b = TINTS[k + 1];
      break;
    }
  }
  const local = (t - a[0]) / Math.max(1e-6, b[0] - a[0]);
  tintLUT.push([0, 1, 2].map((c) => Math.round(a[1][c] + (b[1][c] - a[1][c]) * local)));
}
const tintCanvas = document.createElement('canvas');
tintCanvas.width = GRID_COLS;
tintCanvas.height = GRID_ROWS;
const tintCtx = tintCanvas.getContext('2d');
const tintImage = tintCtx.createImageData(GRID_COLS, GRID_ROWS);

let w = 1;
let h = 1;

function layout() {
  w = Math.max(1, window.innerWidth);
  h = Math.max(1, window.innerHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

// Deterministic value noise, two smooth steps, no state.
function hash(ix, iy) {
  const s = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function noise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy);
  const b = hash(ix + 1, iy);
  const c = hash(ix, iy + 1);
  const d = hash(ix + 1, iy + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function buildField(p) {
  for (let j = 0; j < ROWS; j++) {
    for (let i = 0; i < COLS; i++) {
      const u = i / GRID_COLS;
      const v = j / GRID_ROWS;
      let e =
        0.5 * noise(u * 3 + 11.3, v * 3 + 4.7) +
        0.28 * noise(u * 6 + 23.1, v * 6 + 8.9) +
        0.14 * noise(u * 12 + 5.5, v * 12 + 2.2);
      e /= 0.92;
      let height = e * 0.34;
      for (const peak of PEAKS) {
        const px = peak.x0 + (peak.x1 - peak.x0) * p;
        const py = peak.y0 + (peak.y1 - peak.y0) * p;
        const amp = peak.a0 + (peak.a1 - peak.a0) * p;
        const du = u - px;
        const dv = (v - py) * 1.4;
        height += amp * Math.exp(-((du * du + dv * dv) / (peak.r * peak.r)));
      }
      field[j * COLS + i] = Math.min(1, height);
    }
  }
}

// Marching squares: line segments for one elevation level across the whole grid.
function contourSegments(level) {
  const segs = [];
  const t = (v0, v1) => {
    const d = v1 - v0;
    if (Math.abs(d) < 1e-6) return 0.5;
    return Math.min(1, Math.max(0, (level - v0) / d));
  };
  for (let j = 0; j < GRID_ROWS; j++) {
    for (let i = 0; i < GRID_COLS; i++) {
      const a = field[j * COLS + i];
      const b = field[j * COLS + i + 1];
      const c = field[(j + 1) * COLS + i + 1];
      const d = field[(j + 1) * COLS + i];
      let code = (a > level ? 8 : 0) | (b > level ? 4 : 0) | (c > level ? 2 : 0) | (d > level ? 1 : 0);
      if (code === 0 || code === 15) continue;
      const top = [i + t(a, b), j];
      const right = [i + 1, j + t(b, c)];
      const bottom = [i + t(d, c), j + 1];
      const left = [i, j + t(a, d)];
      const push = (p1, p2) => segs.push([p1, p2]);
      switch (code) {
        case 1: case 14: push(left, bottom); break;
        case 2: case 13: push(bottom, right); break;
        case 3: case 12: push(left, right); break;
        case 4: case 11: push(top, right); break;
        case 6: case 9: push(top, bottom); break;
        case 7: case 8: push(left, top); break;
        case 5:
          if ((a + b + c + d) / 4 > level) { push(top, left); push(right, bottom); }
          else { push(top, right); push(left, bottom); }
          break;
        case 10:
          if ((a + b + c + d) / 4 > level) { push(top, right); push(left, bottom); }
          else { push(top, left); push(right, bottom); }
          break;
      }
    }
  }
  return segs;
}

function render() {
  const p = Math.min(1, Math.max(0, state.p));
  buildField(p);
  ctx.clearRect(0, 0, w, h);

  // Soft hypsometric tints from the same field, one pixel per grid cell, smoothed by scaling.
  const px = tintImage.data;
  let k = 0;
  for (let j = 0; j < GRID_ROWS; j++) {
    for (let i = 0; i < GRID_COLS; i++) {
      const hv = (field[j * COLS + i] + field[j * COLS + i + 1] + field[(j + 1) * COLS + i + 1] + field[(j + 1) * COLS + i]) / 4;
      const c = tintLUT[Math.min(63, Math.max(0, Math.round(hv * 63)))];
      px[k++] = c[0];
      px[k++] = c[1];
      px[k++] = c[2];
      px[k++] = 255;
    }
  }
  tintCtx.putImageData(tintImage, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(tintCanvas, 0, 0, w, h);

  // Contour lines: index contours heavier, labelled with their elevation.
  ctx.lineJoin = 'round';
  for (let li = 0; li < LEVELS; li++) {
    const level = (li + 0.5) / LEVELS;
    const segs = contourSegments(level);
    const index = li % 4 === 2;
    ctx.beginPath();
    for (const [p1, p2] of segs) {
      ctx.moveTo(p1[0] * (w / GRID_COLS), p1[1] * (h / GRID_ROWS));
      ctx.lineTo(p2[0] * (w / GRID_COLS), p2[1] * (h / GRID_ROWS));
    }
    ctx.strokeStyle = index ? 'rgba(58, 44, 28, 0.9)' : 'rgba(74, 61, 44, 0.5)';
    ctx.lineWidth = index ? 1.7 : 1;
    ctx.stroke();
    if (index && segs.length > 12) {
      const metres = Math.round((level * MAX_ELEV) / INTERVAL) * INTERVAL;
      ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const stride = Math.max(16, Math.floor(segs.length / 6));
      for (let s = Math.floor(stride / 2); s < segs.length; s += stride) {
        const [p1] = segs[s];
        const lx = p1[0] * (w / GRID_COLS);
        const ly = p1[1] * (h / GRID_ROWS);
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(247, 242, 228, 0.9)';
        ctx.strokeText(String(metres), lx, ly);
        ctx.fillStyle = '#3a2c1c';
        ctx.fillText(String(metres), lx, ly);
      }
    }
  }

  // Benchmark probe: a fixed spot height, read out in the sheet's margin.
  const probeI = Math.round(0.64 * GRID_COLS);
  const probeJ = Math.round(0.4 * GRID_ROWS);
  const probeH = field[probeJ * COLS + probeI];
  const px0 = probeI * (w / GRID_COLS);
  const py0 = probeJ * (h / GRID_ROWS);
  ctx.beginPath();
  ctx.arc(px0, py0, 6, 0, Math.PI * 2);
  ctx.strokeStyle = '#3a2c1c';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(px0, py0, 1.8, 0, Math.PI * 2);
  ctx.fillStyle = '#8a4a2b';
  ctx.fill();
  elevOut.textContent = `${Math.round(probeH * MAX_ELEV).toLocaleString('en-US')} M`;
}

// --- Scroll wiring ----------------------------------------------------------------------------
const state = { p: 0 };

gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
}).to(state, { p: 1, ease: 'none', duration: 1 }, 0);

function loop() {
  render();
  requestAnimationFrame(loop);
}
window.addEventListener('resize', layout);
layout();
requestAnimationFrame(loop);
