/**
 * Pixelate resolve. The headline is drawn once to an offscreen layer; a clock steps the
 * mosaic cell down by half on a fixed beat, re-sampling the layer through a shrinking proxy
 * canvas with smoothing off until it lands sharp. A short pulse keeps re-pixelating the mark
 * afterwards so the specimen never goes still.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'MOSAIC';
const STEPS = [64, 32, 16, 8, 4, 2, 0]; // mosaic cell in CSS px; 0 is the sharp cut
const BEAT = 0.62; // seconds each cell size holds before halving
const FIRST_BEAT = 0.35; // seconds the coarsest cell holds before the first step
const PULSE_STEP = 0.16; // seconds per cell of the post-resolve pulse
const PULSE_EVERY = 3.2; // seconds between pulses
const PULSE = [16, 6, 0]; // cells the pulse passes through
// ---------------------------------------------------------------------------------------------

const BG = '#0e0f13';
const IVORY = '#f0ece2';
const ACCENT = '#ff6a3d';

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const cellsOut = document.querySelector('[data-cells]');
const fill = document.querySelector('[data-fill]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let layer = null; // offscreen sharp headline, internal resolution
const proxy = document.createElement('canvas');
const pctx = proxy.getContext('2d');
let lastCell = -1;

function buildLayer() {
  layer = document.createElement('canvas');
  layer.width = Math.max(2, canvas.width);
  layer.height = Math.max(2, canvas.height);
  const lc = layer.getContext('2d');
  lc.textBaseline = 'alphabetic';
  let size = Math.round(layer.height * 0.32);
  const limit = layer.width * 0.78;
  lc.font = `700 ${size}px "Mona Sans Var"`;
  lc.letterSpacing = `${Math.round(size * 0.02)}px`;
  const wide = lc.measureText(WORD).width;
  if (wide > limit) size = Math.max(24, Math.floor((size * limit) / wide));
  lc.font = `700 ${size}px "Mona Sans Var"`;
  const tw = lc.measureText(WORD).width;
  const x = (layer.width - tw - size * 0.24) / 2;
  const y = layer.height / 2 + size * 0.35;
  lc.fillStyle = IVORY;
  lc.fillText(WORD, x, y);
  lc.fillStyle = ACCENT; // cursor block, a second colour for the mosaic to chew on
  lc.fillRect(x + tw + size * 0.08, y - size * 0.72, size * 0.16, size * 0.72);
  lastCell = -1;
}

function layout() {
  canvas.width = Math.round(Math.max(1, hero.clientWidth) * DPR);
  canvas.height = Math.round(Math.max(1, hero.clientHeight) * DPR);
  buildLayer();
}

function cellAt(t) {
  if (t < FIRST_BEAT) return STEPS[0];
  const k = Math.floor((t - FIRST_BEAT) / BEAT);
  if (k < STEPS.length) return STEPS[k];
  const rest = (t - FIRST_BEAT - STEPS.length * BEAT) % (PULSE_EVERY + PULSE.length * PULSE_STEP);
  if (rest < PULSE.length * PULSE_STEP) return PULSE[Math.floor(rest / PULSE_STEP)];
  return 0;
}

function render(t) {
  const cell = cellAt(t);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (!cell) {
    ctx.drawImage(layer, 0, 0);
  } else {
    const c = Math.max(1, Math.round(cell * DPR));
    const cw = Math.max(1, Math.ceil(layer.width / c));
    const ch = Math.max(1, Math.ceil(layer.height / c));
    if (cell !== lastCell) {
      proxy.width = cw;
      proxy.height = ch;
      pctx.imageSmoothingEnabled = true;
      pctx.clearRect(0, 0, cw, ch);
      pctx.drawImage(layer, 0, 0, cw, ch);
      lastCell = cell;
    }
    ctx.drawImage(proxy, 0, 0, canvas.width, canvas.height);
  }
  const span = STEPS.length * BEAT;
  const p = Math.min(1, Math.max(0, (t - FIRST_BEAT) / span));
  fill.style.transform = `scaleX(${p.toFixed(3)})`;
  const label = cell ? `cell ${cell}px` : 'sharp cut';
  if (cellsOut.textContent !== label) cellsOut.textContent = label;
}

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);
requestAnimationFrame(frame);
document.fonts.ready.then(buildLayer);
