/**
 * Spectrogram waterfall. Time flows to the left on a persistent buffer: each frame the
 * canvas shifts left, and fresh columns are synthesised at the right edge — two gliding
 * harmonic voices, a formant band and broadband clicks, mapped through an inferno-style
 * colormap in log-frequency space. The buffer is pre-rolled at load, so the waterfall is
 * full on the first frame; the colormap table is sampled once from an offscreen gradient.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPEED = 46;          // px/s the waterfall scrolls leftward
const F_MIN = 60;          // Hz at the bottom row
const F_MAX = 8000;        // Hz at the top row
const VOICE1 = 180;        // Hz base of the first voice
const VOICE2 = 262;        // Hz base of the second voice
const HARMONICS = 6;       // partials per voice
const CLICK_EVERY = 5;     // seconds between broadband clicks
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let sx = 0;   // spectrogram rect, logical px
let sy = 0;
let sw = 0;
let sh = 0;
let spec = null;      // persistent waterfall buffer, device px
let spx = null;
let col = null;       // reusable 1 x H ImageData column
let cmap = null;      // 256-entry colormap table
let lastNow = 0;
let peakLabel = '';

// Spectral intensity in [0, ~1.3] for a frequency (Hz) at an absolute time t.
function intensity(f, t) {
  let v = 0.05;
  // Two gliding voices with harmonic stacks.
  const f1 = VOICE1 * 2 ** (Math.sin(t * 0.1) * 0.7);
  const f2 = VOICE2 * 2 ** (Math.sin(t * 0.07 + 2) * 0.5);
  const env1 = 0.55 + 0.35 * Math.sin(t * 0.5 + 1);
  const env2 = 0.45 + 0.3 * Math.sin(t * 0.37 + 3.4);
  for (let n = 1; n <= HARMONICS; n++) {
    const amp1 = (env1 * 0.95) / n;
    v += amp1 * Math.exp(-((Math.log2(f / (f1 * n)) / 0.09) ** 2));
    const amp2 = (env2 * 0.8) / n;
    v += amp2 * Math.exp(-((Math.log2(f / (f2 * n)) / 0.09) ** 2));
  }
  // A formant band around 1 kHz.
  v += 0.12 * Math.exp(-((Math.log2(f / 1000) / 0.5) ** 2));
  // Broadband click, decaying in time, tilted toward low frequencies.
  const dt2 = (t % CLICK_EVERY) - CLICK_EVERY;
  v += 0.6 * Math.exp(-((dt2 / 0.05) ** 2)) * (1 - Math.log2(f / F_MIN) / 8);
  return v;
}

const rowToFreq = (row, rows) => F_MAX * (F_MIN / F_MAX) ** (row / (rows - 1));

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  sx = 74;
  sy = Math.round(H * 0.4);
  sw = Math.max(10, W - sx - 30);
  sh = Math.max(10, Math.round(H - sy - 92));

  // Colormap: sample an inferno-style gradient once into a 256-entry table.
  const ramp = document.createElement('canvas');
  ramp.width = 256;
  ramp.height = 1;
  const rctx = ramp.getContext('2d');
  const g = rctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, '#000004');
  g.addColorStop(0.18, '#320a5a');
  g.addColorStop(0.38, '#781c6d');
  g.addColorStop(0.56, '#bb3754');
  g.addColorStop(0.74, '#ed6925');
  g.addColorStop(0.9, '#fcbf33');
  g.addColorStop(1, '#fcffa4');
  rctx.fillStyle = g;
  rctx.fillRect(0, 0, 256, 1);
  cmap = rctx.getImageData(0, 0, 256, 1).data;

  // Persistent waterfall buffer in device pixels.
  const bw = Math.round(sw * DPR);
  const bh = Math.round(sh * DPR);
  spec = document.createElement('canvas');
  spec.width = bw;
  spec.height = bh;
  spx = spec.getContext('2d');
  spx.fillStyle = '#000004';
  spx.fillRect(0, 0, bw, bh);
  col = spx.createImageData(1, bh);

  // Pre-roll the whole buffer so the first frame shows a full waterfall.
  const cols = bw;
  const tStart = performance.now() / 1000;
  for (let cx = 0; cx < cols; cx++) {
    fillColumn(cx, tStart - (cols - 1 - cx) / (SPEED * DPR));
  }
  lastNow = tStart;
}

// Synthesise buffer column cx from the spectral state at time t.
function fillColumn(cx, t) {
  const data = col.data;
  const rows = col.height;
  for (let row = 0; row < rows; row++) {
    const f = rowToFreq(row, rows);
    let v = intensity(f, t);
    if (v > 1.25) v = 1.25;
    const idx = (v / 1.25) * 255 | 0;
    const o = idx * 4;
    const p = row * 4;
    data[p] = cmap[o];
    data[p + 1] = cmap[o + 1];
    data[p + 2] = cmap[o + 2];
    data[p + 3] = 255;
  }
  spx.putImageData(col, cx, 0);
}

function render(nowMs) {
  const t = nowMs / 1000;
  const dt = Math.min(0.2, Math.max(0.001, t - lastNow));
  lastNow = t;
  const bw = spec.width;
  const shift = Math.max(1, Math.round(SPEED * DPR * dt));
  spx.drawImage(spec, -shift, 0);
  for (let cx = bw - shift; cx < bw; cx++) {
    fillColumn(cx, t - (bw - 1 - cx) / (SPEED * DPR));
  }

  // Page background and the framed waterfall.
  ctx.fillStyle = '#0c0a12';
  ctx.fillRect(0, 0, W, H);
  ctx.drawImage(spec, sx, sy, sw, sh);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1;
  ctx.strokeRect(sx - 0.5, sy - 0.5, sw + 1, sh + 1);

  // Frequency axis on a log scale.
  ctx.font = '500 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  const marks = [8000, 4000, 2000, 1000, 500, 250, 100];
  for (const f of marks) {
    const row = (Math.log(f / F_MIN) / Math.log(F_MAX / F_MIN)) * (sh - 1);
    const y = sy + sh - 1 - row;
    ctx.fillStyle = 'rgba(239, 233, 228, 0.6)';
    ctx.fillText(f >= 1000 ? `${f / 1000}K` : String(f), sx - 10, y);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.fillRect(sx, y, sw, 1);
  }

  // Live peak readout under the panel.
  const data = spx.getImageData(bw - 2, 0, 1, spec.height).data;
  let bestRow = 0;
  let bestV = -1;
  const rows = spec.height;
  for (let row = 0; row < rows; row += 2) {
    const v = data[row * 4] + data[row * 4 + 1] + data[row * 4 + 2];
    if (v > bestV) {
      bestV = v;
      bestRow = row;
    }
  }
  const peakF = rowToFreq(bestRow, rows);
  peakLabel = `PEAK ${peakF >= 1000 ? `${(peakF / 1000).toFixed(1)} KHZ` : `${Math.round(peakF)} HZ`} · 1 PX = 22 MS · INFERNO`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(239, 233, 228, 0.55)';
  ctx.font = '500 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(peakLabel, sx, sy + sh + 28);
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
