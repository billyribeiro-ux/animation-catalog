/**
 * Plasma interference field. Four smooth trigonometric waves (linear, diagonal, and two
 * orbiting radial emitters) sum on a compact offscreen pixel buffer and index a periodic
 * indigo-teal-magenta palette LUT, scaled cleanly to fill the viewport.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BUFFER_WIDTH = 320; // pixel buffer width (scaled up smoothly by CSS)
const BUFFER_HEIGHT = 180; // pixel buffer height
const SPEED = 1.05; // overall phase velocity in radians per second
const WAVE_SCALE = 5.4; // spatial frequency of the interfering bands
const CONTOUR_GLOW = 0.22; // subtle harmonic ridge highlight strength
const LUT_SIZE = 1024; // periodic palette lookup resolution
const PALETTE_STOPS = [
  [0.0, 9, 7, 30],      // deep midnight indigo
  [0.18, 36, 22, 108],  // rich indigo
  [0.36, 16, 152, 168], // luminous teal
  [0.48, 124, 245, 235],// electric aqua crest
  [0.62, 62, 18, 98],   // deep plum trough
  [0.78, 214, 38, 140], // vivid magenta
  [0.9, 255, 134, 206], // orchid highlight
  [1.0, 9, 7, 30],      // wrap back to deep indigo
];
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const phaseEl = document.querySelector('[data-phase]');
const ctx = canvas.getContext('2d', { alpha: false });

canvas.width = BUFFER_WIDTH;
canvas.height = BUFFER_HEIGHT;
const imageData = ctx.createImageData(BUFFER_WIDTH, BUFFER_HEIGHT);
const pixels = imageData.data;

// Precompute periodic smoothstep RGB lookup table (endian-safe byte array).
const lut = new Uint8Array(LUT_SIZE * 3);
for (let i = 0; i < LUT_SIZE; i++) {
  const u = i / LUT_SIZE;
  let seg = 0;
  while (seg < PALETTE_STOPS.length - 2 && u > PALETTE_STOPS[seg + 1][0]) seg++;
  const a = PALETTE_STOPS[seg];
  const b = PALETTE_STOPS[seg + 1];
  const t = (u - a[0]) / Math.max(1e-6, b[0] - a[0]);
  const s = t * t * (3 - 2 * t);
  const o = i * 3;
  lut[o] = Math.round(a[1] + (b[1] - a[1]) * s);
  lut[o + 1] = Math.round(a[2] + (b[2] - a[2]) * s);
  lut[o + 2] = Math.round(a[3] + (b[3] - a[3]) * s);
}

// Precompute normalized coordinates so zero allocations happen inside the frame loop.
const aspect = BUFFER_WIDTH / BUFFER_HEIGHT;
const xs = new Float32Array(BUFFER_WIDTH);
const ys = new Float32Array(BUFFER_HEIGHT);
for (let x = 0; x < BUFFER_WIDTH; x++) xs[x] = ((x / (BUFFER_WIDTH - 1)) * 2 - 1) * aspect;
for (let y = 0; y < BUFFER_HEIGHT; y++) ys[y] = (y / (BUFFER_HEIGHT - 1)) * 2 - 1;

const LUT_MASK = LUT_SIZE - 1;
const startTime = performance.now();

function render(elapsed) {
  const t = elapsed * SPEED + 1.4;
  // Two orbiting radial wave centers create sweeping interference contours.
  const cx1 = Math.sin(t * 0.58) * 0.85;
  const cy1 = Math.cos(t * 0.44) * 0.62;
  const cx2 = Math.cos(t * 0.49 + 1.9) * 0.92;
  const cy2 = Math.sin(t * 0.63 + 0.8) * 0.58;
  const paletteShift = elapsed * 0.16;

  let ptr = 0;
  for (let y = 0; y < BUFFER_HEIGHT; y++) {
    const ny = ys[y];
    const dy1 = ny - cy1;
    const dy2 = ny - cy2;
    const dy1Sq = dy1 * dy1;
    const dy2Sq = dy2 * dy2;
    const waveY = Math.sin(ny * WAVE_SCALE * 0.72 - t * 0.92);

    for (let x = 0; x < BUFFER_WIDTH; x++) {
      const nx = xs[x];
      const dx1 = nx - cx1;
      const dx2 = nx - cx2;
      const r1 = Math.sqrt(dx1 * dx1 + dy1Sq);
      const r2 = Math.sqrt(dx2 * dx2 + dy2Sq);

      const v1 = Math.sin(nx * WAVE_SCALE * 0.8 + t * 1.15);
      const v2 = Math.sin((nx * 0.65 + ny * 0.76) * WAVE_SCALE * 0.92 + t * 0.78);
      const v3 = Math.sin(r1 * WAVE_SCALE * 1.18 - t * 1.45);
      const v4 = Math.cos(r2 * WAVE_SCALE * 1.04 + t * 1.12);

      const sum = (v1 + v2 + v3 + v4 + waveY * 0.75) * 0.2105; // roughly [-1, 1]
      const normalized = sum * 0.5 + 0.5 + paletteShift;
      const idx = (Math.floor(normalized * LUT_SIZE) & LUT_MASK) * 3;

      // Subtle ridge shimmer where interference waves align in phase.
      const ridge = Math.pow(0.5 + 0.5 * Math.sin(sum * 9.424778), 6) * CONTOUR_GLOW;
      const r = lut[idx];
      const g = lut[idx + 1];
      const b = lut[idx + 2];

      pixels[ptr++] = Math.min(255, r + (255 - r) * ridge);
      pixels[ptr++] = Math.min(255, g + (255 - g) * ridge);
      pixels[ptr++] = Math.min(255, b + (255 - b) * ridge);
      pixels[ptr++] = 255;
    }
  }

  ctx.putImageData(imageData, 0, 0);
  phaseEl.textContent = `${(t % (Math.PI * 2)).toFixed(2)} rad`;
}

render(0);

function frame(now) {
  render((now - startTime) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
