/**
 * ASCII art banner. The headline is painted once into an offscreen bitmap, sampled on a
 * fixed grid and redrawn every frame as density-mapped characters. Per-cell phase flicker
 * and a bright diagonal sweep band keep the glyphs shimmering; a corner readout ticks too.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'RASTER'; // headline rendered as ASCII
const CELL = 10; // css px per ASCII cell
const RAMP = ' .:-=+*#%@'; // characters from lightest to densest
const FLICKER = 0.17; // amplitude of the per-cell shimmer
const FLICKER_SPEED = 2.2; // radians per second of the shimmer
const SWEEP_SPEED = 300; // px per second the bright diagonal band travels
const SWEEP_WIDTH = 170; // softness (sigma, px) of the band
const SWEEP_GAIN = 0.9; // brightness the band adds to a cell
// -----------------------------------------------------------------------------------------------

const TIER = [
  { at: 0.3, color: '#414c56' },
  { at: 0.62, color: '#8a98a3' },
  { at: 0.94, color: '#e2e9ee' },
  { at: 99, color: '#6ff2c6' },
];

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const readout = document.querySelector('[data-readout]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const DISPLAY = '"Mona Sans Var", "Inter Var", system-ui, sans-serif';

let w = 1;
let h = 1;
let cols = 1;
let rows = 1;
let density = new Float32Array(1);
let fontPx = 13;
let fps = 60;
let lastNow = 0;

function sample() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  fontPx = Math.round(CELL * 1.3);
  ctx.font = `${fontPx}px ${MONO}`;
  cols = Math.ceil(w / CELL);
  rows = Math.ceil(h / CELL);

  // Paint the headline into an offscreen bitmap and average its brightness per cell.
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const octx = off.getContext('2d', { willReadFrequently: true });
  octx.fillStyle = '#000';
  octx.fillRect(0, 0, w, h);
  octx.fillStyle = '#fff';
  octx.textAlign = 'center';
  octx.textBaseline = 'middle';
  octx.font = `900 100px ${DISPLAY}`;
  const width = Math.max(1, octx.measureText(WORD).width);
  const size = Math.min(((w * 0.92) / width) * 100, h * 0.6);
  octx.font = `900 ${Math.round(size)}px ${DISPLAY}`;
  octx.fillText(WORD, w / 2, h / 2);

  const img = octx.getImageData(0, 0, w, h).data;
  density = new Float32Array(cols * rows);
  const stride = 3;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let sum = 0;
      let n = 0;
      const y1 = Math.min((r + 1) * CELL, h);
      const x1 = Math.min((c + 1) * CELL, w);
      for (let y = r * CELL; y < y1; y += stride) {
        for (let x = c * CELL; x < x1; x += stride) {
          sum += img[(y * w + x) * 4];
          n++;
        }
      }
      density[r * cols + c] = n ? sum / (n * 255) : 0;
    }
  }
}

function render(t) {
  ctx.clearRect(0, 0, w, h);
  ctx.font = `${fontPx}px ${MONO}`;
  const sweepCenter = ((t * SWEEP_SPEED) % (w + h * 1.4 + 600)) - 300;
  let lit = 0;
  let color = '';
  for (let r = 0; r < rows; r++) {
    const y = (r + 0.5) * CELL;
    for (let c = 0; c < cols; c++) {
      const base = density[r * cols + c];
      if (base < 0.05) continue;
      const x = (c + 0.5) * CELL;
      let d = base + Math.sin(t * FLICKER_SPEED + (x * 0.05 + y * 0.083) * 2.6) * FLICKER * (0.3 + base);
      const du = x + y * 1.4 - sweepCenter;
      d += SWEEP_GAIN * Math.exp(-(du * du) / (2 * SWEEP_WIDTH * SWEEP_WIDTH));
      if (d <= 0.05) continue;
      d = Math.min(1, d);
      lit++;
      const idx = 1 + Math.min(RAMP.length - 2, Math.floor(d * (RAMP.length - 1)));
      let tier = TIER[0].color;
      for (const step of TIER) {
        if (d < step.at) break;
        tier = step.color;
      }
      if (tier !== color) {
        ctx.fillStyle = tier;
        color = tier;
      }
      ctx.fillText(RAMP[idx], x, y);
    }
  }
  return lit;
}

function frame(now) {
  const t = now / 1000;
  const dt = Math.min(0.5, Math.max(0.001, (now - lastNow) / 1000));
  lastNow = now;
  fps = fps * 0.92 + (1 / dt) * 0.08;
  const lit = render(t);
  readout.textContent = `${cols}×${rows} cells · ${lit} glyphs · ${Math.round(fps)} fps`;
  requestAnimationFrame(frame);
}

new ResizeObserver(() => sample()).observe(hero);
document.fonts.ready.then(() => {
  sample();
  render(0);
  requestAnimationFrame(frame);
});
