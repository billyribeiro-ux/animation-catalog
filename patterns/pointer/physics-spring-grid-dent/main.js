/**
 * Spring grid dent.
 *
 * A lattice of cells, each a damped spring chasing a target surface height. The pointer
 * presses a smooth gaussian dent into that target; a Laplacian coupling to the four
 * neighbours makes the dent spread and recover like memory foam. The sheet is rendered with
 * per-cell normals lit by a fixed key light (diffuse plus a specular peak), with height
 * lifting each dot off the sheet — a 3D read from pure canvas 2D.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPACING = 32; // px between cells
const DENT_DEPTH = 66; // deepest press below the surface, px
const DENT_RADIUS = 165; // radius of the pointer's press, px
const STIFF = 30; // spring stiffness pulling a cell to its target
const DAMP = 6.5; // spring damping
const COUPLE = 26; // neighbour coupling strength
const WAVE_HEIGHT = 7; // amplitude of the ambient breathing wave, px
const LIFT = 0.72; // how far height moves a dot up the screen
const SIZE_GAIN = 0.05; // dot radius gained per px of height
// ----------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const dentOut = document.querySelector('[data-dent]');
const cellsOut = document.querySelector('[data-cells]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let cols = 1;
let rows = 1;
let count = 0;
let h;
let hv;
let ox = 0;
let oy = 0;
let target = null;
const pointer = { x: -9999, y: -9999 };

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cols = Math.ceil(W / SPACING) + 2;
  rows = Math.ceil(H / SPACING) + 2;
  count = cols * rows;
  h = new Float32Array(count);
  hv = new Float32Array(count);
  target = new Float32Array(count);
  ox = (W - (cols - 1) * SPACING) / 2;
  oy = (H - (rows - 1) * SPACING) / 2;
  cellsOut.textContent = String(count);
}

function step(dt, t) {
  const px = pointer.x;
  const py = pointer.y;
  const hasPointer = px > -9000;
  const r2 = DENT_RADIUS * DENT_RADIUS * 0.55;
  let deepest = 0;

  for (let ry2 = 0; ry2 < rows; ry2++) {
    const gy = oy + ry2 * SPACING;
    for (let rx2 = 0; rx2 < cols; rx2++) {
      const i = rx2 + ry2 * cols;
      const gx = ox + rx2 * SPACING;
      let tg = WAVE_HEIGHT * Math.sin(t * 1.4 + (gx + gy) * 0.022);
      if (hasPointer) {
        const dx = gx - px;
        const dy = gy - py;
        tg -= DENT_DEPTH * Math.exp(-(dx * dx + dy * dy) / r2);
      }
      target[i] = tg;
    }
  }

  for (let ry2 = 0; ry2 < rows; ry2++) {
    for (let rx2 = 0; rx2 < cols; rx2++) {
      const i = rx2 + ry2 * cols;
      const l = h[rx2 > 0 ? i - 1 : i];
      const r = h[rx2 < cols - 1 ? i + 1 : i];
      const up = h[ry2 > 0 ? i - cols : i];
      const dn = h[ry2 < rows - 1 ? i + cols : i];
      const lap = (l + r + up + dn) * 0.25 - h[i];
      const acc = (target[i] - h[i]) * STIFF + lap * COUPLE - hv[i] * DAMP;
      hv[i] += acc * dt;
      h[i] += hv[i] * dt;
      if (h[i] < deepest) deepest = h[i];
    }
  }
  return deepest;
}

const DEEP = [22, 32, 44];
const LIT = [150, 192, 222];
const SPEC = [234, 246, 255];

function draw() {
  ctx.clearRect(0, 0, W, H);
  // Light from the upper left; view straight down the sheet.
  const lx = -0.45;
  const ly = -0.6;
  const lz = 0.66;
  const hx = lx;
  const hy = ly;
  const hz = lz + 1;
  const hl = Math.hypot(hx, hy, hz);
  for (let ry2 = 0; ry2 < rows; ry2++) {
    for (let rx2 = 0; rx2 < cols; rx2++) {
      const i = rx2 + ry2 * cols;
      const hi = h[i];
      const hxL = (h[rx2 > 0 ? i - 1 : i] - h[rx2 < cols - 1 ? i + 1 : i]) / (2 * SPACING);
      const hyL = (h[ry2 > 0 ? i - cols : i] - h[ry2 < rows - 1 ? i + cols : i]) / (2 * SPACING);
      const exaggerate = 2.6;
      let nx2 = hxL * exaggerate;
      let ny2 = hyL * exaggerate;
      let nz2 = 1;
      const nl = Math.hypot(nx2, ny2, nz2);
      nx2 /= nl;
      ny2 /= nl;
      nz2 /= nl;
      const diff = Math.max(0, nx2 * lx + ny2 * ly + nz2 * lz);
      const spec = Math.pow(Math.max(0, nx2 * hx + ny2 * hy + nz2 * (hz / hl)), 26) * 1.5;
      let r = DEEP[0] + (LIT[0] - DEEP[0]) * diff;
      let g = DEEP[1] + (LIT[1] - DEEP[1]) * diff;
      let b = DEEP[2] + (LIT[2] - DEEP[2]) * diff;
      const sk = Math.min(1, spec);
      r += (SPEC[0] - r) * sk;
      g += (SPEC[1] - g) * sk;
      b += (SPEC[2] - b) * sk;
      ctx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
      const rad = Math.max(2.0, Math.min(5.4, 3.4 + hi * SIZE_GAIN));
      ctx.beginPath();
      ctx.arc(ox + rx2 * SPACING, oy + ry2 * SPACING - hi * LIFT, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

let last = performance.now();
let tick = 0;

function frame(now) {
  const t = now / 1000;
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  const deepest = step(dt, t);
  draw();
  tick++;
  if (tick % 10 === 0) dentOut.textContent = String(Math.round(-deepest));
  requestAnimationFrame(frame);
}

window.addEventListener('pointermove', (event) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
});

window.addEventListener('resize', layout);

layout();
requestAnimationFrame(frame);
