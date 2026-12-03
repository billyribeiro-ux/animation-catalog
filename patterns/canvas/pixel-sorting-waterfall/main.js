/**
 * Pixel Sorting Waterfall.
 * A compact 320x180 offscreen pixel buffer continuously injects stratified chromatic bands
 * at the top edge, cascades columns downward at varied flow rates, and runs vertical
 * luminance-threshold pixel-sorting passes each frame so bright streaks drip like a waterfall.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BUF_W = 320; // pixel buffer width (scaled up via CSS)
const BUF_H = 180; // pixel buffer height
const SORT_PASSES = 3; // vertical odd-even luminance sort passes per simulation step
const MIN_LUMA = 46; // pixels darker than this act as rocky barriers that stop a sort span
const MAX_LUMA = 248; // upper luminance ceiling for active sort intervals
const FLOW_RATE = 24; // base downward pixel steps per second
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
canvas.width = BUF_W;
canvas.height = BUF_H;

const imgData = ctx.createImageData(BUF_W, BUF_H);
const px = imgData.data;
const luma = new Uint8Array(BUF_W * BUF_H);
const colPhase = new Float32Array(BUF_W);
const colSpeed = new Float32Array(BUF_W);
const colShift = new Float32Array(BUF_W);

let rng = 6151;
const rand = () => {
  rng = (rng * 16807) % 2147483647;
  return (rng - 1) / 2147483646;
};

// Curated palette stops (deep indigo -> cobalt -> cyan -> coral -> gold -> cream foam)
const STOPS = [
  [12, 16, 30],
  [26, 48, 108],
  [28, 138, 182],
  [78, 224, 218],
  [244, 118, 92],
  [255, 194, 82],
  [248, 244, 232],
];

for (let x = 0; x < BUF_W; x++) {
  colPhase[x] = rand() * Math.PI * 2;
  colSpeed[x] = 0.55 + 0.9 * (0.5 + 0.5 * Math.sin(x * 0.09 + Math.cos(x * 0.03) * 2.4)) + rand() * 0.35;
  colShift[x] = rand();
}

let simTime = 0;
let parity = 0;
let lastMs = performance.now();

function sampleColor(u, x, t) {
  const wave =
    Math.sin(x * 0.045 + t * 0.8) * 0.28 +
    Math.cos(x * 0.11 - t * 1.3 + colPhase[x]) * 0.22 +
    Math.sin(u * 6.5 + t * 1.7 + x * 0.015) * 0.25 +
    0.5;
  // Occasional dark mineral rock pockets that break the sorted ribbons
  if (Math.sin(x * 0.08 + u * 9 - t * 1.1) > 0.78 && rand() < 0.55) {
    return [14 + Math.floor(rand() * 14), 18 + Math.floor(rand() * 16), 28 + Math.floor(rand() * 18)];
  }
  const v = Math.max(0, Math.min(0.999, wave + (rand() - 0.5) * 0.16));
  const scaled = v * (STOPS.length - 1);
  const idx = Math.floor(scaled);
  const f = scaled - idx;
  const a = STOPS[idx];
  const b = STOPS[idx + 1];
  return [
    Math.round(a[0] + (b[0] - a[0]) * f),
    Math.round(a[1] + (b[1] - a[1]) * f),
    Math.round(a[2] + (b[2] - a[2]) * f),
  ];
}

function setPixel(x, y, r, g, b) {
  const i = y * BUF_W + x;
  const o = i * 4;
  px[o] = r;
  px[o + 1] = g;
  px[o + 2] = b;
  px[o + 3] = 255;
  luma[i] = (r * 77 + g * 150 + b * 29) >> 8;
}

function seedBuffer() {
  for (let y = 0; y < BUF_H; y++) {
    const u = y / BUF_H;
    for (let x = 0; x < BUF_W; x++) {
      const [r, g, b] = sampleColor(u, x, 0);
      setPixel(x, y, r, g, b);
    }
  }
}

function step(dt) {
  simTime += dt;

  // 1. Cascade each column downward by its flow rate, feeding new chromatic strata at top
  for (let x = 0; x < BUF_W; x++) {
    colShift[x] += colSpeed[x] * FLOW_RATE * dt;
    const drop = Math.floor(colShift[x]);
    if (drop > 0) {
      colShift[x] -= drop;
      const clamped = Math.min(4, drop);
      for (let y = BUF_H - 1; y >= clamped; y--) {
        const dst = y * BUF_W + x;
        const src = (y - clamped) * BUF_W + x;
        const d4 = dst * 4;
        const s4 = src * 4;
        px[d4] = px[s4];
        px[d4 + 1] = px[s4 + 1];
        px[d4 + 2] = px[s4 + 2];
        luma[dst] = luma[src];
      }
      for (let y = 0; y < clamped; y++) {
        const [r, g, b] = sampleColor(y / BUF_H, x, simTime);
        setPixel(x, y, r, g, b);
      }
    }
  }

  // 2. Vertical pixel sorting (odd-even transposition passes inside luminance-active spans)
  for (let pass = 0; pass < SORT_PASSES; pass++) {
    const startY = (parity++ & 1);
    for (let y = startY; y < BUF_H - 1; y += 2) {
      const rowA = y * BUF_W;
      const rowB = rowA + BUF_W;
      for (let x = 0; x < BUF_W; x++) {
        const ia = rowA + x;
        const ib = rowB + x;
        const la = luma[ia];
        const lb = luma[ib];
        // Sort brighter pixels downward while dark barrier pixels hold their position
        if (la > lb && la > MIN_LUMA && lb > MIN_LUMA && la < MAX_LUMA) {
          const oa = ia * 4;
          const ob = ib * 4;
          const r = px[oa];
          const g = px[oa + 1];
          const b = px[oa + 2];
          px[oa] = px[ob];
          px[oa + 1] = px[ob + 1];
          px[oa + 2] = px[ob + 2];
          px[ob] = r;
          px[ob + 1] = g;
          px[ob + 2] = b;
          luma[ia] = lb;
          luma[ib] = la;
        }
      }
    }
  }
}

function render() {
  ctx.putImageData(imgData, 0, 0);
}

seedBuffer();
for (let k = 0; k < 120; k++) step(1 / 30);
render();

function frame(now) {
  const rawDt = Math.min(0.4, Math.max(0.001, (now - lastMs) / 1000));
  lastMs = now;
  const substeps = Math.max(1, Math.min(14, Math.ceil(rawDt / (1 / 30))));
  const dt = rawDt / substeps;
  for (let s = 0; s < substeps; s++) step(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
