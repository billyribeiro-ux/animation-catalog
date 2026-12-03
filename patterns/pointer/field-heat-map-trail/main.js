/**
 * Thermographic heat trail. The pointer deposits heat into a low-res field along its path;
 * each frame the field cools exponentially and diffuses into its neighbours, and the values
 * are mapped through a thermal palette. A faint pilot flame wanders on its own so the map
 * never goes fully cold.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FIELD_W = 192;
const FIELD_H = 108;
const SPLAT_RADIUS = 6;     // cells
const SPLAT_HEAT = 0.34;    // heat added per splat step at the core
const STEP_PX = 4;          // screen px between splats along the move
const DECAY = 2.0;          // 1/s exponential cooling
const DIFFUSE = 0.11;       // neighbour share blended in per frame
const HEAT_MAX = 3.0;
const DISPLAY_RANGE = 1.6;  // field value that maps to the top of the palette
const EMBER_RATE = 2.4;     // pilot-flame deposit, field units/s
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const peakEl = document.querySelector('[data-peak]');
const ctx = canvas.getContext('2d');

let W = 2;
let H = 2;

const STOPS = [
  [0.0, 6, 5, 10],
  [0.18, 26, 30, 100],
  [0.38, 122, 28, 138],
  [0.56, 208, 34, 40],
  [0.72, 240, 120, 44],
  [0.86, 249, 198, 48],
  [1.0, 255, 248, 216],
];
const LUT = new Uint8Array(256 * 3);
for (let i = 0; i < 256; i++) {
  const v = i / 255;
  let s = 0;
  while (s < STOPS.length - 2 && v > STOPS[s + 1][0]) s++;
  const f = Math.min(1, Math.max(0, (v - STOPS[s][0]) / (STOPS[s + 1][0] - STOPS[s][0] || 1)));
  LUT[i * 3] = STOPS[s][1] + (STOPS[s + 1][1] - STOPS[s][1]) * f;
  LUT[i * 3 + 1] = STOPS[s][2] + (STOPS[s + 1][2] - STOPS[s][2]) * f;
  LUT[i * 3 + 2] = STOPS[s][3] + (STOPS[s + 1][3] - STOPS[s][3]) * f;
}

let heat = new Float32Array(FIELD_W * FIELD_H);
let tmp = new Float32Array(FIELD_W * FIELD_H);
const fieldCanvas = document.createElement('canvas');
fieldCanvas.width = FIELD_W;
fieldCanvas.height = FIELD_H;
const fieldCtx = fieldCanvas.getContext('2d');
const img = fieldCtx.createImageData(FIELD_W, FIELD_H);

function resize() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  canvas.width = W;
  canvas.height = H;
  ctx.imageSmoothingEnabled = true;
  ctx.fillStyle = '#0a0806';
  ctx.fillRect(0, 0, W, H);
}

function splat(x, y, amount) {
  const fx = (x / W) * FIELD_W;
  const fy = (y / H) * FIELD_H;
  const r = SPLAT_RADIUS;
  const x0 = Math.max(0, Math.floor(fx - r));
  const x1 = Math.min(FIELD_W - 1, Math.ceil(fx + r));
  const y0 = Math.max(0, Math.floor(fy - r));
  const y1 = Math.min(FIELD_H - 1, Math.ceil(fy + r));
  for (let gy = y0; gy <= y1; gy++) {
    for (let gx = x0; gx <= x1; gx++) {
      const d = Math.hypot(gx - fx, gy - fy);
      if (d >= r) continue;
      const i = gy * FIELD_W + gx;
      const v = heat[i] + amount * (1 - d / r);
      heat[i] = v > HEAT_MAX ? HEAT_MAX : v;
    }
  }
}

let pointerSeen = false;
let prevPX = 0;
let prevPY = 0;
let pointerX = 0;
let pointerY = 0;
window.addEventListener('pointermove', (e) => {
  pointerSeen = true;
  pointerX = e.clientX;
  pointerY = e.clientY;
});

let frameCount = 0;
let last = performance.now();

function frame(nowMs) {
  const t = nowMs / 1000;
  const dt = Math.min(0.1, Math.max(0.001, (nowMs - last) / 1000));
  last = nowMs;

  const decayF = Math.exp(-DECAY * dt);
  for (let i = 0; i < heat.length; i++) heat[i] *= decayF;

  if (pointerSeen) {
    const dx = pointerX - prevPX;
    const dy = pointerY - prevPY;
    const dist = Math.hypot(dx, dy);
    if (dist > STEP_PX) {
      const steps = Math.ceil(dist / STEP_PX);
      for (let s = 1; s <= steps; s++) {
        splat(prevPX + (dx * s) / steps, prevPY + (dy * s) / steps, SPLAT_HEAT);
      }
    } else {
      splat(pointerX, pointerY, SPLAT_HEAT * Math.min(1, dt * 10));
    }
    prevPX = pointerX;
    prevPY = pointerY;
  }

  // Pilot flames: faint cold blooms that wander on their own.
  const ex = W * (0.72 + 0.16 * Math.sin(t * 0.2));
  const ey = H * (0.56 + 0.2 * Math.cos(t * 0.147));
  splat(ex, ey, EMBER_RATE * dt);
  const ex2 = W * (0.22 + 0.12 * Math.cos(t * 0.16));
  const ey2 = H * (0.74 + 0.14 * Math.sin(t * 0.13));
  splat(ex2, ey2, EMBER_RATE * dt * 0.8);

  // Diffuse into neighbours.
  for (let y = 1; y < FIELD_H - 1; y++) {
    const row = y * FIELD_W;
    for (let x = 1; x < FIELD_W - 1; x++) {
      const i = row + x;
      tmp[i] =
        heat[i] +
        DIFFUSE * ((heat[i - 1] + heat[i + 1] + heat[i - FIELD_W] + heat[i + FIELD_W]) * 0.25 - heat[i]);
    }
  }
  for (let x = 0; x < FIELD_W; x++) {
    tmp[x] = heat[x];
    tmp[(FIELD_H - 1) * FIELD_W + x] = heat[(FIELD_H - 1) * FIELD_W + x];
  }
  for (let y = 0; y < FIELD_H; y++) {
    tmp[y * FIELD_W] = heat[y * FIELD_W];
    tmp[y * FIELD_W + FIELD_W - 1] = heat[y * FIELD_W + FIELD_W - 1];
  }

  // Map through the thermal palette.
  let maxV = 0;
  const d = img.data;
  const cells = FIELD_W * FIELD_H;
  for (let i = 0; i < cells; i++) {
    const v = tmp[i];
    if (v > maxV) maxV = v;
    const idx = ((v > DISPLAY_RANGE ? 1 : v / DISPLAY_RANGE) * 255) | 0;
    const p = i * 4;
    const l = idx * 3;
    d[p] = LUT[l];
    d[p + 1] = LUT[l + 1];
    d[p + 2] = LUT[l + 2];
    d[p + 3] = 255;
  }
  const sw = heat;
  heat = tmp;
  tmp = sw;

  fieldCtx.putImageData(img, 0, 0);
  ctx.drawImage(fieldCanvas, 0, 0, W, H);

  if ((frameCount & 7) === 0) {
    peakEl.textContent = (24 + Math.min(1, maxV / DISPLAY_RANGE) * 44).toFixed(1) + '°';
  }
  frameCount++;
  requestAnimationFrame(frame);
}

new ResizeObserver(resize).observe(stage);
resize();
requestAnimationFrame(frame);
