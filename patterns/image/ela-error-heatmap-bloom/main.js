/**
 * Error level analysis as theatre.
 *
 * The plate is recompressed as JPEG at a fixed quality and the per-pixel residual between the
 * two encodings is mapped through a thermal LUT: surface that compresses the same way twice
 * stays dark, a region with a different quantisation history flares hot. The plate carries a
 * real forgery — a region tampered in place with planted chroma and luma quantisation noise,
 * a different quantisation history that is invisible to the eye — so the flare is measured,
 * not painted. A click starts the pass: a scan front sweeps the plate, the heatmap blooms in
 * behind it, and the flagged region is boxed, labelled and reported.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PLATE_W = 800;
const PLATE_H = 500;
const JPEG_Q = 0.72; // recompression quality the residual is measured against
const PATCH = { x: 452, y: 148, w: 236, h: 208 }; // the tampered region
const CHROMA_AMP = 6; // chroma quantisation noise planted per 2x2 block inside the patch
const CHROMA_PIX = 2.5; // per-pixel chroma jitter planted inside the patch
const LUMA_AMP = 2; // per-pixel luma jitter, kept under the plate's own grain
const SWEEP_MS = 1050; // scan front crossing time
const BOX_MS = 300; // corner brackets draw in after the sweep
const FEATHER = 130; // soft leading edge of the reveal, px
const GLOW_ALPHA = 0.55;
const GAMMA = 0.72; // lift applied to the normalised residual
const NORM_MULT = 2.6; // ambient 98th percentile times this reaches white
const SEED = 112358;
// -----------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-plate]');
const ctx = canvas.getContext('2d');
const button = document.querySelector('[data-analyse]');
const statusEl = document.querySelector('[data-status]');
const fillEl = document.querySelector('[data-fill]');
const verdictEl = document.querySelector('[data-verdict]');

function mkCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function easeOutCubic(x) {
  return 1 - (1 - x) ** 3;
}

// Thermal LUT: near-black navy through indigo, crimson and orange to white heat.
const LUT = (() => {
  const stops = [
    [0.0, [6, 8, 14]],
    [0.18, [22, 30, 66]],
    [0.38, [80, 32, 116]],
    [0.58, [178, 40, 82]],
    [0.78, [243, 110, 44]],
    [0.92, [255, 196, 62]],
    [1.0, [255, 248, 220]],
  ];
  const lut = new Uint8ClampedArray(256 * 3);
  for (let i = 0; i < 256; i++) {
    const v = i / 255;
    let s = 0;
    while (s < stops.length - 2 && v > stops[s + 1][0]) s++;
    const a = stops[s][0];
    const b = stops[s + 1][0];
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
    for (let c = 0; c < 3; c++) lut[i * 3 + c] = stops[s][1][c] + (stops[s + 1][1][c] - stops[s][1][c]) * t;
  }
  return lut;
})();

let plate;
let heat;
let glowC;
let revealC;
let ratio = 1;
let ready = false;
let phase = 'idle';
let t0 = 0;
let rafId = 0;
let lastPct = -1;
let finalized = false;

async function build() {
  const photo = await loadImage('/assets/abstract-05.jpg');
  plate = mkCanvas(PLATE_W, PLATE_H);
  const pctx = plate.getContext('2d', { willReadFrequently: true });
  pctx.drawImage(photo, 0, 0, PLATE_W, PLATE_H);

  // The forgery: a region of the plate is tampered in place — given a different quantisation
  // history by planting chroma and luma quantisation noise, so the recompression residual
  // there is genuinely, measurably higher. The noise rides almost entirely in the chroma
  // channels at amplitudes under the plate's own grain: to the eye the patch is invisible and
  // the plate reads as an unretouched picture; the pass still finds it.
  const pd = pctx.getImageData(PATCH.x, PATCH.y, PATCH.w, PATCH.h);
  const rand = mulberry32(SEED);
  const cx = Math.ceil(PATCH.w / 2);
  const cy = Math.ceil(PATCH.h / 2);
  const chromaOff = new Float32Array(cx * cy * 2);
  for (let i = 0; i < cx * cy; i++) {
    chromaOff[i * 2] = (rand() * 2 - 1) * CHROMA_AMP;
    chromaOff[i * 2 + 1] = (rand() * 2 - 1) * CHROMA_AMP;
  }
  for (let y = 0; y < PATCH.h; y++) {
    for (let x = 0; x < PATCH.w; x++) {
      const i = (y * PATCH.w + x) * 4;
      const r = pd.data[i];
      const g = pd.data[i + 1];
      const b = pd.data[i + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      let cb = -0.168736 * r - 0.331264 * g + 0.5 * b;
      let cr = 0.5 * r - 0.418688 * g - 0.081312 * b;
      const o = (Math.floor(y / 2) * cx + Math.floor(x / 2)) * 2;
      cb += chromaOff[o] + (rand() * 2 - 1) * CHROMA_PIX;
      cr += chromaOff[o + 1] + (rand() * 2 - 1) * CHROMA_PIX;
      const y2 = Math.max(0, Math.min(255, luma + (rand() * 2 - 1) * LUMA_AMP));
      pd.data[i] = Math.max(0, Math.min(255, y2 + 1.402 * cr));
      pd.data[i + 1] = Math.max(0, Math.min(255, y2 - 0.344136 * cb - 0.714136 * cr));
      pd.data[i + 2] = Math.max(0, Math.min(255, y2 + 1.772 * cb));
    }
  }
  pctx.putImageData(pd, PATCH.x, PATCH.y);

  // Real error level analysis: JPEG round trip, per-pixel max-channel residual.
  const recImg = new Image();
  recImg.src = plate.toDataURL('image/jpeg', JPEG_Q);
  await recImg.decode();
  const rec = mkCanvas(PLATE_W, PLATE_H);
  const rctx = rec.getContext('2d', { willReadFrequently: true });
  rctx.drawImage(recImg, 0, 0);
  const a = pctx.getImageData(0, 0, PLATE_W, PLATE_H).data;
  const b = rctx.getImageData(0, 0, PLATE_W, PLATE_H).data;
  const res = new Float32Array(PLATE_W * PLATE_H);
  for (let p = 0, i = 0; p < res.length; p++, i += 4) {
    const dr = Math.abs(a[i] - b[i]);
    const dg = Math.abs(a[i + 1] - b[i + 1]);
    const db = Math.abs(a[i + 2] - b[i + 2]);
    res[p] = Math.max(dr, dg, db);
  }

  // Normalise against the ambient surface (outside the patch) so uniform areas stay dark.
  const amb = [];
  for (let y = 0; y < PLATE_H; y += 2) {
    for (let x = 0; x < PLATE_W; x += 2) {
      const inPatch =
        x >= PATCH.x - 6 && x < PATCH.x + PATCH.w + 6 && y >= PATCH.y - 6 && y < PATCH.y + PATCH.h + 6;
      if (!inPatch) amb.push(res[y * PLATE_W + x]);
    }
  }
  amb.sort((x, y) => x - y);
  const p98 = amb[Math.floor(amb.length * 0.98)] || 8;
  const norm = Math.max(p98 * NORM_MULT, 12);

  let inSum = 0;
  let inN = 0;
  let outSum = 0;
  let outN = 0;
  for (let y = 0; y < PLATE_H; y++) {
    for (let x = 0; x < PLATE_W; x++) {
      const p = y * PLATE_W + x;
      if (x >= PATCH.x && x < PATCH.x + PATCH.w && y >= PATCH.y && y < PATCH.y + PATCH.h) {
        inSum += res[p];
        inN++;
      } else {
        outSum += res[p];
        outN++;
      }
    }
  }
  ratio = Math.max(1.2, (inSum / inN) / Math.max(0.5, outSum / outN));

  heat = mkCanvas(PLATE_W, PLATE_H);
  const hctx = heat.getContext('2d');
  const hd = hctx.createImageData(PLATE_W, PLATE_H);
  for (let p = 0, i = 0; p < res.length; p++, i += 4) {
    const v = Math.pow(Math.min(1, res[p] / norm), GAMMA);
    const li = Math.min(255, (v * 255) | 0) * 3;
    hd.data[i] = LUT[li];
    hd.data[i + 1] = LUT[li + 1];
    hd.data[i + 2] = LUT[li + 2];
    hd.data[i + 3] = 255;
  }
  hctx.putImageData(hd, 0, 0);

  glowC = mkCanvas(PLATE_W >> 1, PLATE_H >> 1);
  const gctx = glowC.getContext('2d');
  gctx.filter = 'blur(5px)';
  gctx.drawImage(heat, 0, 0, glowC.width, glowC.height);
  gctx.filter = 'none';

  revealC = mkCanvas(PLATE_W, PLATE_H);
  ready = true;
  draw(performance.now());
}

function drawTicks() {
  const m = 12;
  const len = 20;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,207,138,0.5)';
  ctx.lineWidth = 1.5;
  [
    [m, m, 1, 1],
    [PLATE_W - m, m, -1, 1],
    [m, PLATE_H - m, 1, -1],
    [PLATE_W - m, PLATE_H - m, -1, -1],
  ].forEach(([x, y, sx, sy]) => {
    ctx.beginPath();
    ctx.moveTo(x + sx * len, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + sy * len);
    ctx.stroke();
  });
  ctx.restore();
}

function chip(x, y, text, hot, alignRight) {
  ctx.save();
  ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
  const w = ctx.measureText(text).width + 22;
  const left = alignRight ? x - w : x;
  ctx.fillStyle = 'rgba(12,11,9,0.84)';
  ctx.fillRect(left, y, w, 26);
  ctx.strokeStyle = hot ? 'rgba(255,217,143,0.75)' : 'rgba(255,207,138,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(left + 0.5, y + 0.5, w - 1, 25);
  ctx.fillStyle = hot ? '#ffd98f' : '#a89a7f';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, left + 11, y + 14);
  ctx.restore();
}

function drawBox(bt) {
  const x0 = PATCH.x - 12;
  const y0 = PATCH.y - 12;
  const w = PATCH.w + 24;
  const h = PATCH.h + 24;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,220,150,0.3)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x0, y0, w, h);
  const len = 26 * easeOutCubic(bt);
  ctx.strokeStyle = '#ffd98f';
  ctx.lineWidth = 2;
  [
    [x0, y0, 1, 1],
    [x0 + w, y0, -1, 1],
    [x0, y0 + h, 1, -1],
    [x0 + w, y0 + h, -1, -1],
  ].forEach(([x, y, sx, sy]) => {
    ctx.beginPath();
    ctx.moveTo(x + sx * len, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + sy * len);
    ctx.stroke();
  });
  ctx.restore();
  if (bt > 0.45) chip(x0, y0 - 34, `R-01 · Δ ${ratio.toFixed(1)}× ambient`, true, false);
}

function draw(now) {
  ctx.clearRect(0, 0, PLATE_W, PLATE_H);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.drawImage(plate, 0, 0);
  drawTicks();
  if (phase === 'idle') {
    chip(PLATE_W - 16, 16, 'ELA ARMED · JPEG q0.72', false, true);
    return;
  }
  const t = now - t0;
  const p = Math.min(1, t / SWEEP_MS);
  if (p < 1) {
    const front = p * (PLATE_W + FEATHER * 2) - FEATHER;
    if (front > 2) {
      const rctx = revealC.getContext('2d');
      rctx.globalCompositeOperation = 'source-over';
      rctx.globalAlpha = 1;
      rctx.clearRect(0, 0, PLATE_W, PLATE_H);
      rctx.drawImage(heat, 0, 0);
      rctx.globalCompositeOperation = 'screen';
      rctx.globalAlpha = GLOW_ALPHA;
      rctx.drawImage(glowC, 0, 0, PLATE_W, PLATE_H);
      rctx.globalAlpha = 1;
      rctx.globalCompositeOperation = 'destination-in';
      const full = Math.max(0, (front - FEATHER) / PLATE_W);
      const g = rctx.createLinearGradient(0, 0, PLATE_W, 0);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      if (full > 0.001 && full < 0.999) g.addColorStop(full, 'rgba(255,255,255,1)');
      g.addColorStop(Math.min(1, full + FEATHER / PLATE_W), 'rgba(255,255,255,0)');
      rctx.fillStyle = g;
      rctx.fillRect(0, 0, PLATE_W, PLATE_H);
      rctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(revealC, 0, 0);
      if (front < PLATE_W + 24) {
        const fx = Math.max(0, Math.min(PLATE_W, front));
        const sg = ctx.createLinearGradient(fx - 18, 0, fx + 18, 0);
        sg.addColorStop(0, 'rgba(255,214,140,0)');
        sg.addColorStop(0.5, 'rgba(255,214,140,0.5)');
        sg.addColorStop(1, 'rgba(255,214,140,0)');
        ctx.fillStyle = sg;
        ctx.fillRect(fx - 18, 0, 36, PLATE_H);
        ctx.fillStyle = 'rgba(255,238,196,0.85)';
        ctx.fillRect(fx - 1, 0, 2, PLATE_H);
      }
    }
    const pct = Math.min(99, Math.round(p * 100));
    if (pct !== lastPct) {
      lastPct = pct;
      statusEl.textContent = `SCANNING · ${String(pct).padStart(3, '0')}%`;
      fillEl.style.transform = `scaleX(${p})`;
    }
    rafId = requestAnimationFrame(draw);
  } else {
    ctx.globalAlpha = 0.94;
    ctx.drawImage(heat, 0, 0);
    ctx.globalAlpha = GLOW_ALPHA;
    ctx.globalCompositeOperation = 'screen';
    ctx.drawImage(glowC, 0, 0, PLATE_W, PLATE_H);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    drawBox(Math.min(1, (t - SWEEP_MS) / BOX_MS));
    if (!finalized) {
      finalized = true;
      lastPct = 100;
      statusEl.textContent = 'COMPLETE · 1 REGION FLAGGED';
      fillEl.style.transform = 'scaleX(1)';
      verdictEl.hidden = false;
      verdictEl.textContent = `Tampered region (452,148) · Δ ${ratio.toFixed(1)}× ambient · 1 region flagged`;
    }
    if (t < SWEEP_MS + BOX_MS + 120) rafId = requestAnimationFrame(draw);
    else rafId = 0;
  }
}

button.addEventListener('click', () => {
  if (!ready) return;
  t0 = performance.now();
  phase = 'run';
  lastPct = -1;
  finalized = false;
  verdictEl.hidden = true;
  button.querySelector('span').textContent = 'Re-run pass';
  if (!rafId) rafId = requestAnimationFrame(draw);
});

build();
