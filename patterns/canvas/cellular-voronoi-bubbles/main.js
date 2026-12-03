/**
 * Cellular Voronoi bubbles. Evaluates a smooth pixel-level Voronoi distance field on a compact
 * buffer scaled cleanly by CSS to evoke organic microscopic foam under dark-field illumination,
 * where cell membranes scatter luminous cyan-pearl light and interiors glow softly around nuclei.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL_COUNT = 24; // mobile Voronoi nuclei jostling across the field
const BUFFER_W = 300; // horizontal pixel-field resolution (scaled smoothly by CSS)
const BUFFER_H = 168; // vertical pixel-field resolution
const MOTION_SPEED = 0.78; // oscillation speed of cell nuclei
const MEMBRANE_WIDTH = 5.4; // optical scatter thickness of cell walls in buffer pixels
const PULSE_STRENGTH = 0.34; // breathing luminance modulation per cell
const WARMUP = 2.1; // clock offset in seconds at load
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
canvas.width = BUFFER_W;
canvas.height = BUFFER_H;

const imgData = ctx.createImageData(BUFFER_W, BUFFER_H);
const data = imgData.data;

// Deterministic jittered grid placement so cells evenly populate the frame like living foam.
let seed = 8821;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const COLS = 6;
const ROWS = 4;
const baseX = new Float32Array(CELL_COUNT);
const baseY = new Float32Array(CELL_COUNT);
const ampX = new Float32Array(CELL_COUNT);
const ampY = new Float32Array(CELL_COUNT);
const freqX = new Float32Array(CELL_COUNT);
const freqY = new Float32Array(CELL_COUNT);
const phaseX = new Float32Array(CELL_COUNT);
const phaseY = new Float32Array(CELL_COUNT);
const cellTint = new Float32Array(CELL_COUNT);

for (let i = 0; i < CELL_COUNT; i++) {
  const c = i % COLS;
  const r = Math.floor(i / COLS);
  baseX[i] = ((c + 0.5 + (rand() - 0.5) * 0.45) / COLS) * BUFFER_W;
  baseY[i] = ((r + 0.5 + (rand() - 0.5) * 0.45) / ROWS) * BUFFER_H;
  ampX[i] = 14 + rand() * 14;
  ampY[i] = 12 + rand() * 12;
  freqX[i] = 0.65 + rand() * 0.7;
  freqY[i] = 0.65 + rand() * 0.7;
  phaseX[i] = rand() * Math.PI * 2;
  phaseY[i] = rand() * Math.PI * 2;
  cellTint[i] = rand();
}

const curX = new Float32Array(CELL_COUNT);
const curY = new Float32Array(CELL_COUNT);
const curPulse = new Float32Array(CELL_COUNT);

function render(elapsed) {
  const t = (elapsed + WARMUP) * MOTION_SPEED;

  for (let i = 0; i < CELL_COUNT; i++) {
    curX[i] = baseX[i] + Math.sin(t * freqX[i] + phaseX[i]) * ampX[i];
    curY[i] = baseY[i] + Math.cos(t * freqY[i] + phaseY[i]) * ampY[i];
    curPulse[i] = 1 + PULSE_STRENGTH * Math.sin(t * 1.9 + phaseX[i] * 1.7);
  }

  let ptr = 0;
  const invMem = 1 / MEMBRANE_WIDTH;

  for (let y = 0; y < BUFFER_H; y++) {
    for (let x = 0; x < BUFFER_W; x++) {
      let d1 = 1e9;
      let d2 = 1e9;
      let closest = 0;

      for (let i = 0; i < CELL_COUNT; i++) {
        const dx = x - curX[i];
        const dy = y - curY[i];
        const dist2 = dx * dx + dy * dy;
        if (dist2 < d1) {
          d2 = d1;
          d1 = dist2;
          closest = i;
        } else if (dist2 < d2) {
          d2 = dist2;
        }
      }

      const r1 = Math.sqrt(d1);
      const r2 = Math.sqrt(d2);
      const edge = r2 - r1;

      // Dark-field optical wall scatter: sharp glowing membrane + soft inner halo.
      const wall = Math.exp(-edge * invMem);
      const crispEdge = Math.exp(-((edge * 0.55) ** 2));
      const bubbleRim = wall * wall * 0.72 + crispEdge * 0.85;

      // Subtle glowing cytoplasmic nucleus near each cell center.
      const pulse = curPulse[closest];
      const nucleus = Math.exp(-(d1 * 0.0042)) * 0.34 * pulse;
      const tint = cellTint[closest];

      // Deep abyssal dark-field base + luminous teal/aquamarine/pearl scatter.
      const glow = bubbleRim * (0.78 + 0.22 * pulse);
      const red = 6 + glow * (112 + tint * 55) + nucleus * 70;
      const green = 15 + glow * (222 + tint * 24) + nucleus * 175;
      const blue = 26 + glow * (228 - tint * 18) + nucleus * 195;

      data[ptr++] = red > 255 ? 255 : red;
      data[ptr++] = green > 255 ? 255 : green;
      data[ptr++] = blue > 255 ? 255 : blue;
      data[ptr++] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

render(0);

const start = performance.now();
function frame(now) {
  render((now - start) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
