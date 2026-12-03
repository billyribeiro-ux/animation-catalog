/**
 * Mosaic tile opacity wave.
 *
 * A 6x4 grid of square photo tiles slices a single plate via percentage background positions.
 * A wall-clock diagonal Gaussian wave travels from the top-left corner to the bottom-right,
 * modulating each tile's opacity, brightness, scale, and rim highlight in phase.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 6;
const ROWS = 4;
const PERIOD = 4.6; // seconds for one full corner-to-corner diagonal shimmer pass
const WAVE_SPREAD = 0.24; // normalized diagonal width of the bright shimmer crest
const BASE_OPACITY = 0.22; // resting tile opacity outside the wave
const PEAK_BRIGHTNESS = 1.48; // peak exposure boost at the wave crest
const WARMUP = 0.65; // seconds offset on load so the wave enters immediately
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const phaseEl = document.querySelector('[data-phase]');

const tiles = [];
for (let row = 0; row < ROWS; row++) {
  for (let col = 0; col < COLS; col++) {
    const el = document.createElement('div');
    el.className = 'tile';
    const bx = (col / (COLS - 1)) * 100;
    const by = (row / (ROWS - 1)) * 100;
    el.style.backgroundPosition = `${bx}% ${by}%`;
    grid.appendChild(el);
    const diag = (col / (COLS - 1) + row / (ROWS - 1)) * 0.5;
    tiles.push({ el, diag });
  }
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const startTime = performance.now();

function render(nowSec) {
  const cycle = ((nowSec + WARMUP) % PERIOD) / PERIOD;
  const crest = -0.25 + cycle * 1.5;

  for (let i = 0; i < tiles.length; i++) {
    const { el, diag } = tiles[i];
    const dist = diag - crest;
    const wave = reduced ? 0.8 : Math.exp(-(((dist / WAVE_SPREAD) ** 2)));

    const opacity = BASE_OPACITY + (1 - BASE_OPACITY) * wave;
    const brightness = 0.52 + (PEAK_BRIGHTNESS - 0.52) * wave;
    const scale = 0.93 + 0.085 * wave;

    el.style.opacity = opacity.toFixed(3);
    el.style.filter = `brightness(${brightness.toFixed(2)})`;
    el.style.transform = `scale(${scale.toFixed(3)})`;
    el.style.setProperty('--ring', (wave * 0.55).toFixed(3));
  }

  const clamped = Math.max(0, Math.min(1, crest));
  phaseEl.textContent = `DIAG ${clamped.toFixed(2)} · 24 TILES`;
}

render(0);

function frame(now) {
  render((now - startTime) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
