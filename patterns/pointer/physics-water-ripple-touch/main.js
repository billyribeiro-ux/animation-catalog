/**
 * Heightfield water. The surface is a classic two-buffer ripple simulation (each cell becomes
 * the average of its four neighbours, minus its previous value, damped a little every step),
 * run at a quarter of screen resolution and rendered by shading each cell from its height and
 * its horizontal gradient, which reads as specular light on moving water. The pointer drops
 * stones along its path of travel; gentle ambient drips keep the surface alive when the hand
 * rests. The low-res canvas is scaled up by CSS.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL = 3;            // css px per simulation cell
const DAMPING = 0.97;      // height kept per step
const STEPS_PER_S = 55;    // simulation steps per second of wall clock
const STEP_CAP = 2;        // most steps taken in one frame
const DROP_RADIUS = 2;     // cells
const DROP_FORCE = 95;     // height units for a pointer drop
const PATH_SPACING = 5;    // css px between drops along the pointer's path
const DRIP_EVERY = 1.2;    // s between ambient drips
const DRIP_FORCE = 60;     // height units for an ambient drip
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-water]');
const readout = document.querySelector('[data-readout]');
const ctx = canvas.getContext('2d');

let GW = 1;
let GH = 1;
let h1 = new Float32Array(1);
let h2 = new Float32Array(1);
let baseR = new Uint8Array(1);
let baseG = new Uint8Array(1);
let baseB = new Uint8Array(1);
let img = null;
let rect = null;
let drops = 0;

function build() {
  const w = Math.max(1, hero.clientWidth);
  const h = Math.max(1, hero.clientHeight);
  GW = Math.max(16, Math.round(w / CELL));
  GH = Math.max(16, Math.round(h / CELL));
  canvas.width = GW;
  canvas.height = GH;
  const n = GW * GH;
  h1 = new Float32Array(n);
  h2 = new Float32Array(n);
  baseR = new Uint8Array(n);
  baseG = new Uint8Array(n);
  baseB = new Uint8Array(n);
  img = ctx.createImageData(GW, GH);
  for (let i = 3; i < img.data.length; i += 4) img.data[i] = 255;
  for (let y = 0; y < GH; y++) {
    for (let x = 0; x < GW; x++) {
      const i = y * GW + x;
      const t = Math.min(1, Math.max(0, 1 - (x / GW) * 0.35 - (y / GH) * 0.5));
      const e = Math.max(0.55, 1 - Math.hypot(x / GW - 0.5, y / GH - 0.5) * 1.15);
      baseR[i] = (6 + 14 * t) * e;
      baseG[i] = (22 + 26 * t) * e;
      baseB[i] = (34 + 30 * t) * e;
    }
  }
  rect = canvas.getBoundingClientRect();
  readout.textContent = `drops 0000 · ${(Math.round(n / 100) / 10).toFixed(1)}k cells`;
}

function drop(cx, cy, force) {
  const r = DROP_RADIUS;
  const xi = Math.round(cx);
  const yi = Math.round(cy);
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r * r) continue;
      const x = xi + dx;
      const y = yi + dy;
      if (x < 1 || x >= GW - 1 || y < 1 || y >= GH - 1) continue;
      const falloff = 1 - Math.sqrt(dx * dx + dy * dy) / (r + 1);
      h1[y * GW + x] -= force * falloff;
    }
  }
  drops++;
}

function step() {
  for (let y = 1; y < GH - 1; y++) {
    const row = y * GW;
    for (let x = 1; x < GW - 1; x++) {
      const i = row + x;
      h2[i] = ((h1[i - 1] + h1[i + 1] + h1[i - GW] + h1[i + GW]) * 0.5 - h2[i]) * DAMPING;
    }
  }
  const swap = h1;
  h1 = h2;
  h2 = swap;
}

function render() {
  const d = img.data;
  let j = 0;
  for (let y = 0; y < GH; y++) {
    const row = y * GW;
    for (let x = 0; x < GW; x++, j += 4) {
      const i = row + x;
      const xl = x > 0 ? i - 1 : i;
      const xr = x < GW - 1 ? i + 1 : i;
      const yu = y > 0 ? i - GW : i;
      const yd = y < GH - 1 ? i + GW : i;
      // Shading comes from the surface gradient, so each crest reads as a thin specular
      // line under a top-left light; the height itself only tints faintly.
      const s = (h1[xl] - h1[xr] + h1[yu] - h1[yd]) * 1.1;
      const h = h1[i];
      d[j] = baseR[i] + s * 0.9 + h * 0.05;
      d[j + 1] = baseG[i] + s * 1.3 + h * 0.08;
      d[j + 2] = baseB[i] + s * 1.6 + h * 0.12;
    }
  }
  ctx.putImageData(img, 0, 0);
}

build();
window.addEventListener('resize', build);

// A welcome drop so the surface is already ringing when the page opens.
drop(GW * 0.62, GH * 0.42, 130);

// Pointer drops: stones are laid along the path of travel, spaced PATH_SPACING apart.
let lastCX = null;
let lastCY = null;
window.addEventListener('pointermove', (event) => {
  if (!rect) return;
  const cx = ((event.clientX - rect.left) / rect.width) * GW;
  const cy = ((event.clientY - rect.top) / rect.height) * GH;
  if (lastCX === null) {
    lastCX = cx;
    lastCY = cy;
    return;
  }
  const dx = cx - lastCX;
  const dy = cy - lastCY;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.5) return;
  const count = Math.max(1, Math.ceil(dist / (PATH_SPACING / CELL)));
  const force = DROP_FORCE * Math.min(1, 0.4 + dist * 0.02);
  for (let k = 1; k <= count; k++) {
    drop(lastCX + (dx * k) / count, lastCY + (dy * k) / count, force);
  }
  lastCX = cx;
  lastCY = cy;
});

let last = performance.now();
let lastDrip = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (now / 1000 - lastDrip > DRIP_EVERY) {
    lastDrip = now / 1000;
    drop(4 + Math.random() * (GW - 8), 4 + Math.random() * (GH - 8), DRIP_FORCE * (0.6 + Math.random() * 0.8));
  }

  const steps = Math.max(1, Math.min(STEP_CAP, Math.round(dt * STEPS_PER_S)));
  for (let k = 0; k < steps; k++) step();
  render();

  if (drops % 3 === 0) {
    readout.textContent = `drops ${String(drops % 10000).padStart(4, '0')} · ${(Math.round((GW * GH) / 100) / 10).toFixed(1)}k cells`;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
