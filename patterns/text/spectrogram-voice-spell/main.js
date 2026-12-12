/**
 * Spectrogram voice spell: a scrolling spectrogram plays a voice whose formants are drawn
 * into the word. The word's letterforms are baked into a synthetic spectrogram field —
 * vowel bands bloom as harmonic stripes, consonant onsets strike as high-frequency ticks —
 * and the field scrolls under a playhead while the DOM word above ignites letter by letter
 * in sync. The whole page is a pure function of a clock, so the utterance loops.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'AURORA';
const LOOP = 6.0; // seconds of the utterance cycle
const T0 = 0.55; // when the voice starts
const PXPS = 0.21; // scroll speed, share of viewport width per second
const BAND_TOP = 0.26; // spectrogram band, shares of the viewport height
const BAND_BOTTOM = 0.88;
const PLAYHEAD = 0.7; // playhead x, share of viewport width
const FMAX = 6000; // top of the frequency axis, Hz
const MARKS = [300, 1000, 3000, 6000];
const TRACKING = 12; // px between letters in the field
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const timeEl = document.querySelector('[data-time]');
const glyphs = [...document.querySelectorAll('[data-word] span')];
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let fx = 1; // field pixels per second
let bandY = 0;
let bandH = 1;
let phX = 0; // playhead x in pixels
let field = null; // the baked spectrogram
let fieldW = 1;
let colEnergy = null;
let letterTimes = [];

// Heat map: deep blue to hot magenta.
const LUT = (() => {
  const stops = [
    [0, 7, 11, 30],
    [46, 18, 32, 92],
    [110, 43, 73, 184],
    [150, 123, 87, 217],
    [185, 212, 87, 200],
    [215, 255, 138, 216],
    [240, 255, 217, 242],
    [255, 255, 240, 252],
  ];
  const table = new Uint8ClampedArray(256 * 3);
  for (let i = 0; i < 256; i++) {
    let a = stops[0];
    let b = stops[stops.length - 1];
    for (let s = 0; s < stops.length - 1; s++) {
      if (i >= stops[s][0] && i <= stops[s + 1][0]) {
        a = stops[s];
        b = stops[s + 1];
        break;
      }
    }
    const t = (i - a[0]) / Math.max(1, b[0] - a[0]);
    table[i * 3] = a[1] + (b[1] - a[1]) * t;
    table[i * 3 + 1] = a[2] + (b[2] - a[2]) * t;
    table[i * 3 + 2] = a[3] + (b[3] - a[3]) * t;
  }
  return table;
})();

function layout() {
  W = Math.max(2, canvas.clientWidth);
  H = Math.max(2, canvas.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  fx = W * PXPS;
  bandY = Math.round(H * BAND_TOP);
  bandH = Math.round((BAND_BOTTOM - BAND_TOP) * H);
  phX = Math.round(W * PLAYHEAD);
}

function buildField() {
  const preroll = Math.round(fx * 2.2);
  fieldW = Math.round(fx * LOOP) + W + preroll;
  const bins = 96;

  // The word, rendered once at band scale to sample letterform energy.
  const textC = document.createElement('canvas');
  textC.width = fieldW;
  textC.height = bandH;
  const tc = textC.getContext('2d');
  const fontPx = Math.round(bandH * 0.62);
  tc.font = `900 ${fontPx}px "Mona Sans Var"`;
  tc.textBaseline = 'middle';
  tc.fillStyle = '#fff';
  const widths = [...WORD].map((ch) => tc.measureText(ch).width);
  const wordW = widths.reduce((a, b) => a + b, 0) + TRACKING * (WORD.length - 1);
  const startX = Math.round(fx * T0);
  const cy = bandH / 2;
  const letterBounds = [];
  let x = startX;
  [...WORD].forEach((ch, i) => {
    tc.fillText(ch, x, cy);
    letterBounds.push([x, widths[i]]);
    x += widths[i] + TRACKING;
  });

  // Per-column letter alpha, sampled from that render.
  const src = tc.getImageData(0, 0, fieldW, bandH).data;
  const alpha = new Float32Array(fieldW * bins);
  const binH = bandH / bins;
  for (let c = 0; c < fieldW; c++) {
    for (let bi = 0; bi < bins; bi++) {
      const y0 = Math.floor(bi * binH);
      const y1 = Math.min(bandH, Math.floor((bi + 1) * binH));
      let acc = 0;
      for (let y = y0; y < y1; y += 2) acc += src[(y * fieldW + c) * 4 + 3];
      alpha[c * bins + bi] = acc / ((y1 - y0) / 2) / 255;
    }
  }

  // Bake the field: letterforms through harmonic stripes, onsets as ticks, rumble at the base.
  field = document.createElement('canvas');
  field.width = fieldW;
  field.height = bandH;
  const fc = field.getContext('2d');
  const img = fc.createImageData(fieldW, bandH);
  const data = img.data;
  const stripeBins = Math.max(4, Math.round(bandH / 26));
  colEnergy = new Float32Array(fieldW);
  const onsetOf = (c) => {
    let burst = 0;
    for (const [lx, lw] of letterBounds) {
      const d = (c - lx - lw * 0.5) / 14;
      burst = Math.max(burst, Math.exp(-d * d));
    }
    return burst;
  };
  for (let c = 0; c < fieldW; c++) {
    const tCol = (c - preroll) / fx;
    const onset = onsetOf(c);
    let sum = 0;
    for (let bi = 0; bi < bins; bi++) {
      const yFrac = bi / bins;
      let la = 0;
      for (let k = -2; k <= 2; k++) {
        const cc = Math.min(fieldW - 1, Math.max(0, c + k));
        la += alpha[cc * bins + bi];
      }
      la /= 5;
      const stripe = 0.4 + 0.6 * (0.5 + 0.5 * Math.cos((2 * Math.PI * bi) / stripeBins));
      const hfWeight = 1 - 0.55 * yFrac;
      let e = Math.pow(la, 0.8) * (0.25 + 0.75 * stripe) * (0.45 + 0.55 * hfWeight);
      if (yFrac < 0.62) e += onset * 0.5 * (0.4 + 0.6 * (0.5 + 0.5 * Math.cos((2 * Math.PI * bi) / (stripeBins * 0.6))));
      const rumbleY = clampN((yFrac - 0.86) / 0.14);
      if (rumbleY > 0) e += rumbleY * (0.5 + 0.25 * Math.sin(c * 0.011 + 2));
      e += 0.045 + 0.025 * Math.sin(c * 0.004 + bi * 0.12);
      const ei = Math.max(0, Math.min(255, Math.round(e * 255)));
      for (let y = Math.floor(bi * binH); y < Math.floor((bi + 1) * binH); y++) {
        const px = (y * fieldW + c) * 4;
        data[px] = LUT[ei * 3];
        data[px + 1] = LUT[ei * 3 + 1];
        data[px + 2] = LUT[ei * 3 + 2];
        data[px + 3] = 255;
      }
      sum += e;
    }
    colEnergy[c] = sum / bins;
  }
  fc.putImageData(img, 0, 0);

  letterTimes = letterBounds.map(([lx, lw]) => (lx + lw / 2 - preroll) / fx);
}
const clampN = (v) => Math.max(0, Math.min(1, v));

let lastLit = -1;
function render(t) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#060913';
  ctx.fillRect(0, 0, W, H);

  const preroll = Math.round(fx * 2.2);
  const sx = Math.max(0, Math.round(t * fx - phX + preroll));
  ctx.drawImage(field, sx, 0, Math.round(W), bandH, 0, bandY, Math.round(W), bandH);

  // Frequency grid and labels.
  ctx.font = '500 11px "Inter Var"';
  ctx.textBaseline = 'alphabetic';
  MARKS.forEach((f) => {
    const y = Math.round(bandY + bandH * (1 - f / FMAX));
    ctx.strokeStyle = 'rgba(122,140,200,0.16)';
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(W, y + 0.5);
    ctx.stroke();
    ctx.fillStyle = '#8b97c4';
    ctx.textAlign = 'right';
    ctx.fillText(f >= 1000 ? `${f / 1000}k` : String(f), W - 10, y - 5);
  });
  ctx.strokeStyle = 'rgba(122,140,200,0.25)';
  ctx.beginPath();
  ctx.moveTo(0, bandY + 0.5);
  ctx.lineTo(W, bandY + 0.5);
  ctx.moveTo(0, bandY + bandH + 0.5);
  ctx.lineTo(W, bandY + bandH + 0.5);
  ctx.stroke();

  // Time ticks scrolling with the field.
  const firstTick = Math.floor(t / 0.5) * 0.5;
  ctx.strokeStyle = 'rgba(122,140,200,0.10)';
  for (let i = 0; i < 12; i++) {
    const tk = firstTick - i * 0.5;
    const x = Math.round(phX - (t - tk) * fx);
    if (x < 0 || x > W) continue;
    ctx.beginPath();
    ctx.moveTo(x + 0.5, bandY);
    ctx.lineTo(x + 0.5, bandY + bandH);
    ctx.stroke();
  }

  // The playhead.
  ctx.fillStyle = 'rgba(255,157,224,0.28)';
  ctx.fillRect(phX - 3, bandY - 6, 6, bandH + 12);
  ctx.fillStyle = '#ff9de0';
  ctx.fillRect(phX - 1, bandY - 10, 2, bandH + 20);
  ctx.beginPath();
  ctx.moveTo(phX - 6, bandY - 10);
  ctx.lineTo(phX + 6, bandY - 10);
  ctx.lineTo(phX, bandY - 2);
  ctx.closePath();
  ctx.fill();

  // Waveform strip under the band, amplitude follows the field at each screen column.
  const midY = bandY + bandH + (H - bandY - bandH) * 0.52;
  const stripH = (H - bandY - bandH) * 0.72;
  ctx.strokeStyle = 'rgba(143,160,255,0.22)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 6) {
    const idx = Math.min(fieldW - 1, Math.max(0, Math.round(t * fx + x - phX + preroll)));
    const e = colEnergy[idx];
    const y = midY + Math.sin(x * 0.055 + t * 8.2) * e * stripH * 0.5 + Math.sin(x * 0.013 - t * 3.1) * e * stripH * 0.24;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(190,205,255,0.8)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // DOM glyphs ignite as the playhead crosses each letter.
  let lit = 0;
  letterTimes.forEach((lt) => {
    if (t >= lt) lit++;
  });
  if (lit !== lastLit) {
    glyphs.forEach((g, i) => g.classList.toggle('lit', i < lit));
    lastLit = lit;
  }

  timeEl.textContent = `${t.toFixed(2).padStart(5, '0')} s`;
}

let start = performance.now();
function frame(now) {
  const t = ((now - start) / 1000) % LOOP;
  render(t);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => {
  layout();
  buildField();
});

Promise.all([
  document.fonts.load('900 200px "Mona Sans Var"'),
  document.fonts.load('500 12px "Inter Var"'),
]).then(() => {
  layout();
  buildField();
  render(0);
  start = performance.now();
  requestAnimationFrame(frame);
});
