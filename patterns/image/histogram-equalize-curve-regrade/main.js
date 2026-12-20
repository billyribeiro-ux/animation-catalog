/**
 * Histogram equalization regrade. The photograph starts compressed into a flat grey plate;
 * scroll blends it toward its per-channel equalized state while the scope redraws the live
 * luma histogram and the cumulative curve, which straightens onto the even-grade diagonal.
 * Every readout comes from the same pixel pass that paints the plate.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the regrade lags behind the scroll
const TRACK_VH = 380; // height of the scroll track, in viewport heights
const BINS = 48; // bars in the live luma histogram
const PLATE_W = 640; // working width of the plate's pixel pass
const FLAT_CONTRAST = 0.42; // contrast compression of the starting flat plate
const FLAT_SATURATION = 0.45; // how grey the starting plate is (1 keeps full colour)
const PHASE_A = 0.55; // share of the scroll that stretches the grey plate
const GREY_HOLD = 0.35; // saturation the stretched plate keeps before the equalize pass
const EQ_CHROMA = 0.85; // how much of the per-channel equalization reaches the colour
const RUST = '#b8451a';
// ---------------------------------------------------------------------------------------------

const smooth01 = (t) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};
const clamp255 = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);

const track = document.querySelector('[data-track]');
track.style.height = `${TRACK_VH}vh`;

const plateCanvas = document.querySelector('[data-plate]');
const plateCtx = plateCanvas.getContext('2d');
const plotCanvas = document.querySelector('[data-plot]');
const plotCtx = plotCanvas.getContext('2d');
const elProgress = document.querySelector('[data-read-progress]');
const elDev = document.querySelector('[data-read-dev]');
const elRange = {
  r: document.querySelector('[data-range-r]'),
  g: document.querySelector('[data-range-g]'),
  b: document.querySelector('[data-range-b]'),
};

const state = { p: 0 };

let work = null;
let workCtx = null;
let orig = null;
let eq = null;
let cur = null;
let plateH = 1;
let boxW = 1;
let boxH = 1;
let plotW = 1;
let plotH = 1;
let dpr = 1;

const scratch = new Float64Array(256);
const lumaHist = new Float64Array(BINS);
const cdfLine = new Float64Array(256);
const ranges = [
  [255, 0],
  [255, 0],
  [255, 0],
];
let dev = 1;

function layout() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const plateBox = plateCanvas.parentElement.getBoundingClientRect();
  boxW = Math.max(1, Math.round(plateBox.width));
  boxH = Math.max(1, Math.round(plateBox.height));
  plateCanvas.width = Math.round(boxW * dpr);
  plateCanvas.height = Math.round(boxH * dpr);
  const plotBox = plotCanvas.parentElement.getBoundingClientRect();
  plotW = Math.max(1, Math.round(plotBox.width));
  plotH = Math.max(1, Math.round(plotBox.height));
  plotCanvas.width = Math.round(plotW * dpr);
  plotCanvas.height = Math.round(plotH * dpr);
}

function buildSource() {
  const iw = image.naturalWidth;
  const ih = image.naturalHeight;
  if (!iw || !ih) return;
  const ratio = boxW / boxH;
  plateH = Math.max(2, Math.round(PLATE_W / ratio));
  work = document.createElement('canvas');
  work.width = PLATE_W;
  work.height = plateH;
  workCtx = work.getContext('2d', { willReadFrequently: true });
  const scale = Math.max(PLATE_W / iw, plateH / ih);
  const sw = PLATE_W / scale;
  const sh = plateH / scale;
  workCtx.drawImage(image, (iw - sw) / 2, (ih - sh) / 2, sw, sh, 0, 0, PLATE_W, plateH);
  orig = workCtx.getImageData(0, 0, PLATE_W, plateH);
  const d = orig.data;
  // Flatten: compress contrast toward mid grey and pull the colour toward grey with it.
  for (let i = 0; i < d.length; i += 4) {
    const luma = (d[i] * 77 + d[i + 1] * 151 + d[i + 2] * 28) / 255;
    for (let c = 0; c < 3; c++) {
      const flat = 128 + (d[i + c] - 128) * FLAT_CONTRAST;
      const v = luma * (1 - FLAT_SATURATION) + flat * FLAT_SATURATION;
      d[i + c] = v < 0 ? 0 : v > 255 ? 255 : v;
    }
    d[i + 3] = 255;
  }
  // Equalized target: per-channel CDF of the flattened plate.
  const hist = [new Float64Array(256), new Float64Array(256), new Float64Array(256)];
  for (let i = 0; i < d.length; i += 4) {
    hist[0][d[i]] += 1;
    hist[1][d[i + 1]] += 1;
    hist[2][d[i + 2]] += 1;
  }
  const cdf = hist.map((h) => {
    const c = new Float64Array(256);
    let s = 0;
    for (let v = 0; v < 256; v++) {
      s += h[v];
      c[v] = s;
    }
    const total = s || 1;
    for (let v = 0; v < 256; v++) c[v] /= total;
    // A short box smooth keeps steep single-bin steps from fringing the regraded edges.
    const sm = new Float64Array(256);
    for (let v = 0; v < 256; v++) {
      let sum = 0;
      let n = 0;
      for (let k = -2; k <= 2; k++) {
        const vv = v + k;
        if (vv >= 0 && vv < 256) {
          sum += c[vv];
          n += 1;
        }
      }
      sm[v] = sum / n;
    }
    return sm;
  });
  eq = workCtx.createImageData(PLATE_W, plateH);
  const e = eq.data;
  for (let i = 0; i < d.length; i += 4) {
    const er = 255 * cdf[0][d[i]];
    const eg = 255 * cdf[1][d[i + 1]];
    const eb = 255 * cdf[2][d[i + 2]];
    // Hold a little equalized luma in every channel so the punch stays clean at the edges.
    const el = (er * 77 + eg * 151 + eb * 28) / 255;
    e[i] = el * (1 - EQ_CHROMA) + er * EQ_CHROMA;
    e[i + 1] = el * (1 - EQ_CHROMA) + eg * EQ_CHROMA;
    e[i + 2] = el * (1 - EQ_CHROMA) + eb * EQ_CHROMA;
    e[i + 3] = 255;
  }
  cur = workCtx.createImageData(PLATE_W, plateH);
  cur.data.set(d);
}

function blend(p) {
  const o = orig.data;
  const e = eq.data;
  const c = cur.data;
  // Phase A stretches the flat plate to full contrast while it stays grey; phase B carries
  // the stretched plate to its equalized state, which brings the colour back.
  const sA = smooth01(p / PHASE_A);
  const sB = smooth01((p - PHASE_A) / (1 - PHASE_A));
  scratch.fill(0);
  const min = [255, 255, 255];
  const max = [0, 0, 0];
  for (let i = 0; i < o.length; i += 4) {
    const sr = 128 + (o[i] - 128) / FLAT_CONTRAST;
    const sg = 128 + (o[i + 1] - 128) / FLAT_CONTRAST;
    const sb = 128 + (o[i + 2] - 128) / FLAT_CONTRAST;
    const lum = (sr * 77 + sg * 151 + sb * 28) / 255;
    const kr = clamp255(lum * (1 - GREY_HOLD) + sr * GREY_HOLD);
    const kg = clamp255(lum * (1 - GREY_HOLD) + sg * GREY_HOLD);
    const kb = clamp255(lum * (1 - GREY_HOLD) + sb * GREY_HOLD);
    const ar = o[i] + (kr - o[i]) * sA;
    const ag = o[i + 1] + (kg - o[i + 1]) * sA;
    const ab = o[i + 2] + (kb - o[i + 2]) * sA;
    c[i] = ar + (e[i] - ar) * sB;
    c[i + 1] = ag + (e[i + 1] - ag) * sB;
    c[i + 2] = ab + (e[i + 2] - ab) * sB;
    c[i + 3] = 255;
    scratch[(c[i] * 77 + c[i + 1] * 151 + c[i + 2] * 28) >> 8] += 1;
    for (let ch = 0; ch < 3; ch++) {
      const v = c[i + ch];
      if (v < min[ch]) min[ch] = v;
      if (v > max[ch]) max[ch] = v;
    }
  }
  for (let ch = 0; ch < 3; ch++) {
    ranges[ch][0] = min[ch];
    ranges[ch][1] = max[ch];
  }
  const total = o.length / 4;
  let s = 0;
  let devSum = 0;
  for (let v = 0; v < 256; v++) {
    s += scratch[v];
    cdfLine[v] = s / total;
    devSum += Math.abs(cdfLine[v] - v / 255);
  }
  dev = devSum / 256;
  const per = 256 / BINS;
  for (let b = 0; b < BINS; b++) {
    let sum = 0;
    const start = Math.round(b * per);
    const end = Math.round((b + 1) * per);
    for (let v = start; v < end; v++) sum += scratch[v];
    lumaHist[b] = sum;
  }
}

function drawPlate() {
  workCtx.putImageData(cur, 0, 0);
  plateCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  plateCtx.imageSmoothingEnabled = true;
  plateCtx.imageSmoothingQuality = 'high';
  plateCtx.clearRect(0, 0, boxW, boxH);
  plateCtx.drawImage(work, 0, 0, boxW, boxH);
}

function drawPlot() {
  const ctx = plotCtx;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, plotW, plotH);
  const padL = 12;
  const padR = 12;
  const padT = 24;
  const padB = 22;
  const pw = plotW - padL - padR;
  const ph = plotH - padT - padB;
  ctx.strokeStyle = 'rgba(28, 25, 19, 0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padL, padT + ph + 0.5);
  ctx.lineTo(padL + pw, padT + ph + 0.5);
  ctx.stroke();
  let peak = 0;
  for (let b = 0; b < BINS; b++) if (lumaHist[b] > peak) peak = lumaHist[b];
  const bw = pw / BINS;
  ctx.fillStyle = 'rgba(28, 25, 19, 0.8)';
  for (let b = 0; b < BINS; b++) {
    const bh = (lumaHist[b] / (peak || 1)) * ph * 0.8;
    if (bh > 0.5) ctx.fillRect(padL + b * bw + 1, padT + ph - bh, Math.max(1, bw - 2), bh);
  }
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = 'rgba(28, 25, 19, 0.42)';
  ctx.beginPath();
  ctx.moveTo(padL, padT + ph);
  ctx.lineTo(padL + pw, padT);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = RUST;
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let v = 0; v <= 255; v += 4) {
    const x = padL + (v / 255) * pw;
    const y = padT + ph - cdfLine[v] * ph;
    if (v === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.font = '500 10px Inter, sans-serif';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(28, 25, 19, 0.62)';
  ctx.textAlign = 'left';
  ctx.fillText('0', padL, plotH - 6);
  ctx.textAlign = 'right';
  ctx.fillText('255', padL + pw, plotH - 6);
  ctx.textAlign = 'center';
  ctx.fillText('LUMINANCE', padL + pw / 2, plotH - 6);
  ctx.textAlign = 'left';
  ctx.fillStyle = RUST;
  ctx.fillText('cumulative', padL, padT - 8);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(28, 25, 19, 0.62)';
  ctx.fillText('dashed = even grade', padL + pw, padT - 8);
}

function readouts() {
  elProgress.textContent = `${String(Math.round(state.p * 100)).padStart(3, '0')}%`;
  elDev.textContent = `${String(Math.round(dev * 100)).padStart(2, '0')}%`;
  elRange.r.textContent = `${Math.round(ranges[0][0])}–${Math.round(ranges[0][1])}`;
  elRange.g.textContent = `${Math.round(ranges[1][0])}–${Math.round(ranges[1][1])}`;
  elRange.b.textContent = `${Math.round(ranges[2][0])}–${Math.round(ranges[2][1])}`;
}

function render() {
  blend(state.p);
  drawPlate();
  drawPlot();
  readouts();
}

const image = new Image();
let started = false;
function start() {
  if (started || !image.naturalWidth) return;
  started = true;
  layout();
  buildSource();
  render();
  const timeline = gsap.timeline({
    scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  });
  timeline.to(state, { p: 1, ease: 'none', duration: 1, onUpdate: render });
  window.addEventListener('resize', () => {
    layout();
    buildSource();
    render();
  });
}
image.addEventListener('load', start);
image.src = '/assets/depth-color.jpg';
if (image.complete && image.naturalWidth) start();
document.fonts.ready.then(() => {
  if (started) render();
});
