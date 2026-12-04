/**
 * Halftone type pulse. The word is rasterised once, sampled on a square grid, and redrawn
 * every frame as dots whose radius follows the glyph density times a travelling diagonal
 * wave — brightness rolls across the letters forever. Dots heat from ink to accent at the
 * crest of the wave.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'PULSE';
const PITCH = 10; // css px between dot centres
const DOT_MAX = 0.66; // full-density dot radius, share of pitch
const BASE = 0.72; // resting radius factor (at the wave trough it dips lower)
const BOOM = 0.46; // pulse amplitude added by the wave crest
const WAVE_SLOPE_X = 0.009; // diagonal steepness, radians per px of x
const WAVE_SLOPE_Y = 0.016; // ... and per px of y
const WAVE_SPEED = 2.6; // radians per second of travel
const COLOR_STEPS = 6; // quantisation buckets from ink to accent
// -----------------------------------------------------------------------------------------------

const INK = [23, 19, 13];
const ACCENT = [232, 72, 31];

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const readout = document.querySelector('[data-readout]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const DISPLAY = '"Mona Sans Var", "Inter Var", system-ui, sans-serif';

let w = 1;
let h = 1;
let cols = 1;
let rows = 1;
let density = new Float32Array(1);
const bucketColors = [];
for (let i = 0; i < COLOR_STEPS; i++) {
  const k = i / (COLOR_STEPS - 1);
  const c = INK.map((v, j) => Math.round(v + (ACCENT[j] - v) * Math.pow(k, 1.4)));
  bucketColors.push(`rgb(${c[0]}, ${c[1]}, ${c[2]})`);
}

function sample() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cols = Math.ceil(w / PITCH);
  rows = Math.ceil(h / PITCH);

  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const octx = off.getContext('2d', { willReadFrequently: true });
  octx.textAlign = 'center';
  octx.textBaseline = 'middle';
  octx.font = `900 100px ${DISPLAY}`;
  const width = Math.max(1, octx.measureText(WORD).width);
  const size = Math.min(((w * 0.9) / width) * 100, h * 0.58);
  octx.font = `900 ${Math.round(size)}px ${DISPLAY}`;
  octx.fillStyle = '#000';
  octx.fillText(WORD, w / 2, h / 2);

  const img = octx.getImageData(0, 0, w, h).data;
  density = new Float32Array(cols * rows);
  const stride = 2;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let sum = 0;
      let n = 0;
      const y1 = Math.min((r + 1) * PITCH, h);
      const x1 = Math.min((c + 1) * PITCH, w);
      for (let y = r * PITCH; y < y1; y += stride) {
        for (let x = c * PITCH; x < x1; x += stride) {
          sum += img[(y * w + x) * 4 + 3];
          n++;
        }
      }
      density[r * cols + c] = n ? sum / (n * 255) : 0;
    }
  }
}

function render(t) {
  ctx.clearRect(0, 0, w, h);
  const buckets = [];
  for (let i = 0; i < COLOR_STEPS; i++) buckets.push([]);
  for (let r = 0; r < rows; r++) {
    const y = (r + 0.5) * PITCH;
    for (let c = 0; c < cols; c++) {
      const d = density[r * cols + c];
      if (d < 0.04) continue;
      const x = (c + 0.5) * PITCH;
      const s = (Math.sin(x * WAVE_SLOPE_X + y * WAVE_SLOPE_Y - t * WAVE_SPEED) + 1) / 2;
      const radius = Math.sqrt(d) * PITCH * DOT_MAX * (BASE + BOOM * (s * 2 - 1));
      if (radius < 0.45) continue;
      const b = Math.min(COLOR_STEPS - 1, Math.floor(Math.pow(s, 1.7) * COLOR_STEPS));
      buckets[b].push(x, y, radius);
    }
  }
  for (let b = 0; b < COLOR_STEPS; b++) {
    const list = buckets[b];
    if (!list.length) continue;
    ctx.fillStyle = bucketColors[b];
    ctx.beginPath();
    for (let i = 0; i < list.length; i += 3) {
      const x = list[i];
      const y = list[i + 1];
      const radius = list[i + 2];
      ctx.moveTo(x + radius, y);
      ctx.arc(x, y, radius, 0, Math.PI * 2);
    }
    ctx.fill();
  }
}

function frame(now) {
  const t = now / 1000;
  render(t);
  const phase = ((t * WAVE_SPEED) % (Math.PI * 2)).toFixed(2);
  readout.textContent = `phase ${phase} rad · ${cols}×${rows} cells`;
  requestAnimationFrame(frame);
}

new ResizeObserver(() => sample()).observe(hero);
document.fonts.ready.then(() => {
  sample();
  render(0);
  requestAnimationFrame(frame);
});
