/**
 * Spot UV varnish under a raking light.
 *
 * The proof sheet is matte paper; its artwork exists only as a clear coat — a varnish map
 * derived from where the artwork's ink would sit. Scroll drives the light: flat-on, the
 * plate reads as coated paper with a faint ghost of the coat; a raking band then sweeps
 * across at 34 degrees and the picture emerges inside it (white specular sheen, wet ink
 * tint, hot core over the varnish alone); past the sweep the light holds the mirror angle
 * and the whole plate stands glassy while the matte margins stay dead.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 520; // must match .track in the CSS
const SWEEP0 = 0.14; // progress where the rake enters the sheet
const SWEEP1 = 0.72; // progress where the rake leaves and the glassy hold begins
const RAKE_DEG = 34; // rake angle of the light band
const RAKE_W = 0.34; // light band width, fraction of the plate diagonal
const TINT = 0.92; // artwork colour surfaced inside the band and in the hold
const GLOSS = 0.9; // specular strength of the glassy hold
const GHOST = 0.06; // idle ghost of the coat, flat-on
const SMOOTH = 0.2; // per-frame fraction the display progress lerps toward the scroll
const MAP_W = 480;
const MAP_H = 320;
const SEED = 40407;
// -----------------------------------------------------------------------------------------------

const sheet = document.querySelector('.sheet');
const canvas = document.querySelector('[data-sheet]');
const sctx = canvas.getContext('2d');
const stateEl = document.querySelector('[data-state]');
const rakeEl = document.querySelector('[data-rake]');
const fillEl = document.querySelector('[data-fill]');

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

function smoothstep(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function drawCover(g, img, w, h) {
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const iw = img.naturalWidth * s;
  const ih = img.naturalHeight * s;
  g.drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih);
}

const BAND_PROFILE = [
  [0, 0],
  [0.3, 0.5],
  [0.5, 1],
  [0.7, 0.5],
  [1, 0],
];
const TINT_PROFILE = [
  [0, 0],
  [0.5, 0.85],
  [1, 0],
];
const CORE_PROFILE = [
  [0, 0],
  [0.5, 1],
  [1, 0],
];

const PLATE_F = { x: 0.09, y: 0.125, w: 0.82, h: 0.545 };
let DPR = 1;
let SW = 0;
let SH = 0;
let P = { x: 0, y: 0, w: 0, h: 0 };
let paper;
let inkMap;
let glossMap;
let softMap;
let sheenHold;
const w1 = mkCanvas(MAP_W, MAP_H);
const w2 = mkCanvas(MAP_W, MAP_H);
const w3 = mkCanvas(MAP_W, MAP_H);
const w1ctx = w1.getContext('2d');
const w2ctx = w2.getContext('2d');
const w3ctx = w3.getContext('2d');

let target = 0;
let shown = 0;
let lastState = '';
let lastRake = '';

function bandGrad(g, w, h, pos, widthFrac, profile) {
  const d = Math.hypot(w, h);
  const a = (RAKE_DEG * Math.PI) / 180;
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  const px = -dy;
  const py = dx;
  const c = (pos - 0.5) * d * 1.4;
  const cx = w / 2 + dx * c;
  const cy = h / 2 + dy * c;
  const half = (d * widthFrac) / 2;
  const gr = g.createLinearGradient(cx - px * half, cy - py * half, cx + px * half, cy + py * half);
  profile.forEach(([o, al]) => gr.addColorStop(o, `rgba(255,255,255,${al})`));
  return gr;
}

function buildPaper() {
  const c = mkCanvas(Math.round(SW * DPR), Math.round(SH * DPR));
  const g = c.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.fillStyle = '#ece5d4';
  g.fillRect(0, 0, SW, SH);
  const rand = mulberry32(SEED);
  g.globalAlpha = 0.05;
  g.globalCompositeOperation = 'multiply';
  g.drawImage(paper_noise, 0, 0, SW, SH);
  g.globalCompositeOperation = 'overlay';
  g.globalAlpha = 0.045;
  g.drawImage(paper_noise, -SW * 0.3, -SH * 0.2, SW * 1.6, SH * 1.4);
  g.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 320; i++) {
    g.fillStyle = i % 3 ? 'rgba(94,82,60,1)' : 'rgba(255,255,248,1)';
    g.globalAlpha = 0.03 + rand() * 0.07;
    g.fillRect(rand() * SW, rand() * SH, 1 + rand() * 1.6, 1 + rand() * 1.2);
  }
  g.globalAlpha = 1;
  // the coated plate reads a touch smoother and brighter than the raw sheet
  g.fillStyle = 'rgba(255,252,242,0.16)';
  g.fillRect(P.x, P.y, P.w, P.h);
  const vg = g.createRadialGradient(SW / 2, SH / 2, Math.min(SW, SH) * 0.35, SW / 2, SH / 2, Math.max(SW, SH) * 0.75);
  vg.addColorStop(0, 'rgba(60,48,30,0)');
  vg.addColorStop(1, 'rgba(60,48,30,0.16)');
  g.fillStyle = vg;
  g.fillRect(0, 0, SW, SH);
  return c;
}

function layout() {
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  SW = sheet.offsetWidth;
  SH = sheet.offsetHeight;
  canvas.width = Math.round(SW * DPR);
  canvas.height = Math.round(SH * DPR);
  sctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  P = { x: PLATE_F.x * SW, y: PLATE_F.y * SH, w: PLATE_F.w * SW, h: PLATE_F.h * SH };
  paper = buildPaper();
}

function drawMarks() {
  sctx.save();
  sctx.strokeStyle = 'rgba(58,51,39,0.9)';
  sctx.lineWidth = 1.2;
  const o = 7;
  const len = 15;
  [
    [P.x, P.y, -1, -1],
    [P.x + P.w, P.y, 1, -1],
    [P.x, P.y + P.h, -1, 1],
    [P.x + P.w, P.y + P.h, 1, 1],
  ].forEach(([x, y, sx, sy]) => {
    sctx.beginPath();
    sctx.moveTo(x + sx * o, y);
    sctx.lineTo(x + sx * (o + len), y);
    sctx.moveTo(x, y + sy * o);
    sctx.lineTo(x, y + sy * (o + len));
    sctx.stroke();
  });
  sctx.strokeStyle = 'rgba(58,51,39,0.3)';
  sctx.lineWidth = 1;
  sctx.strokeRect(P.x, P.y, P.w, P.h);
  sctx.restore();
}

function drawBand(p) {
  const q = (p - SWEEP0) / (SWEEP1 - SWEEP0);
  const pos = 0.02 + q * 0.96;
  // wet ink first: the artwork's colour saturating inside the band
  w2ctx.clearRect(0, 0, MAP_W, MAP_H);
  w2ctx.drawImage(inkMap, 0, 0);
  w2ctx.globalCompositeOperation = 'source-in';
  w2ctx.fillStyle = bandGrad(w2ctx, MAP_W, MAP_H, pos, RAKE_W * 1.5, TINT_PROFILE);
  w2ctx.fillRect(0, 0, MAP_W, MAP_H);
  w2ctx.globalCompositeOperation = 'source-over';
  sctx.globalAlpha = TINT;
  sctx.drawImage(w2, P.x, P.y, P.w, P.h);
  // glassy white sheen over the wet band, only where varnish sits
  w1ctx.globalCompositeOperation = 'source-over';
  w1ctx.clearRect(0, 0, MAP_W, MAP_H);
  w1ctx.drawImage(glossMap, 0, 0);
  w1ctx.globalCompositeOperation = 'source-in';
  w1ctx.fillStyle = bandGrad(w1ctx, MAP_W, MAP_H, pos, RAKE_W, BAND_PROFILE);
  w1ctx.fillRect(0, 0, MAP_W, MAP_H);
  w1ctx.globalCompositeOperation = 'source-over';
  sctx.globalCompositeOperation = 'screen';
  sctx.globalAlpha = 0.55;
  sctx.drawImage(w1, P.x, P.y, P.w, P.h);
  sctx.globalCompositeOperation = 'source-over';
  // hot specular core
  w3ctx.clearRect(0, 0, MAP_W, MAP_H);
  w3ctx.drawImage(softMap, 0, 0);
  w3ctx.globalCompositeOperation = 'source-in';
  w3ctx.fillStyle = bandGrad(w3ctx, MAP_W, MAP_H, pos, RAKE_W * 0.3, CORE_PROFILE);
  w3ctx.fillRect(0, 0, MAP_W, MAP_H);
  w3ctx.globalCompositeOperation = 'source-over';
  sctx.globalCompositeOperation = 'screen';
  sctx.globalAlpha = 0.9;
  sctx.drawImage(w3, P.x, P.y, P.w, P.h);
  // the same light crosses the bare sheet, faintly
  sctx.globalAlpha = 0.08;
  sctx.fillStyle = bandGrad(sctx, SW, SH, pos, 0.5, BAND_PROFILE);
  sctx.fillRect(0, 0, SW, SH);
  sctx.globalCompositeOperation = 'source-over';
  sctx.globalAlpha = 1;
}

function drawHold(p) {
  const hr = Math.min(1, (p - SWEEP1) / 0.1);
  sctx.globalAlpha = TINT * hr;
  sctx.drawImage(inkMap, P.x, P.y, P.w, P.h);
  sctx.globalCompositeOperation = 'screen';
  sctx.globalAlpha = GLOSS * 0.2 * hr;
  sctx.drawImage(glossMap, P.x, P.y, P.w, P.h);
  sctx.globalAlpha = GLOSS * 0.67 * hr;
  sctx.drawImage(sheenHold, P.x, P.y, P.w, P.h);
  sctx.globalCompositeOperation = 'source-over';
  sctx.globalAlpha = 1;
}

function setReadout(state, rake) {
  if (state !== lastState) {
    lastState = state;
    stateEl.textContent = state;
  }
  if (rake !== lastRake) {
    lastRake = rake;
    rakeEl.textContent = rake;
  }
}

function render(p) {
  sctx.clearRect(0, 0, SW, SH);
  sctx.drawImage(paper, 0, 0, SW, SH);
  drawMarks();
  sctx.globalAlpha = GHOST;
  sctx.drawImage(softMap, P.x, P.y, P.w, P.h);
  sctx.globalAlpha = 1;
  if (p < SWEEP0) {
    setReadout('flat matte', '— off sheet');
  } else if (p < SWEEP1) {
    drawBand(p);
    setReadout('coat in motion', `${Math.round(RAKE_DEG)}° sweep`);
  } else {
    drawHold(p);
    setReadout('glass held', `${Math.round(RAKE_DEG)}° inspect`);
  }
  fillEl.style.transform = `scaleX(${p.toFixed(4)})`;
}

function readScroll() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  target = max > 0 ? Math.max(0, Math.min(1, window.scrollY / max)) : 0;
}

function frame() {
  shown += (target - shown) * SMOOTH;
  if (Math.abs(target - shown) < 0.0005) shown = target;
  render(shown);
  requestAnimationFrame(frame);
}

let paper_noise;

async function build() {
  const [artImg, noiseImg] = await Promise.all([
    loadImage('/assets/abstract-07.jpg'),
    loadImage('/assets/noise.png'),
  ]);
  paper_noise = noiseImg;

  // Varnish map: the coat sits wherever the artwork's ink would sit — anything that is not
  // paper. Alpha carries the coat thickness.
  const map = mkCanvas(MAP_W, MAP_H);
  const mctx = map.getContext('2d', { willReadFrequently: true });
  drawCover(mctx, artImg, MAP_W, MAP_H);
  const md = mctx.getImageData(0, 0, MAP_W, MAP_H);
  const pr = [236, 229, 212];
  for (let i = 0; i < md.data.length; i += 4) {
    const d = Math.max(
      Math.abs(md.data[i] - pr[0]),
      Math.abs(md.data[i + 1] - pr[1]),
      Math.abs(md.data[i + 2] - pr[2])
    );
    md.data[i + 3] = smoothstep(14, 70, d) * 255;
  }
  mctx.putImageData(md, 0, 0);
  inkMap = map;

  // White specular version of the same map.
  glossMap = mkCanvas(MAP_W, MAP_H);
  const gctx = glossMap.getContext('2d');
  gctx.drawImage(map, 0, 0);
  gctx.globalCompositeOperation = 'source-in';
  gctx.fillStyle = '#ffffff';
  gctx.fillRect(0, 0, MAP_W, MAP_H);
  gctx.globalCompositeOperation = 'source-over';

  // Soft coat, for the idle ghost and the hot core.
  softMap = mkCanvas(MAP_W, MAP_H);
  const sctx2 = softMap.getContext('2d');
  sctx2.filter = 'blur(4px)';
  sctx2.drawImage(map, 0, 0);
  sctx2.filter = 'none';

  // Directional sheen held across the plate for the final glassy state.
  sheenHold = mkCanvas(MAP_W, MAP_H);
  const sctx3 = sheenHold.getContext('2d');
  sctx3.drawImage(glossMap, 0, 0);
  sctx3.globalCompositeOperation = 'source-in';
  sctx3.fillStyle = bandGrad(sctx3, MAP_W, MAP_H, 0.5, 1.25, BAND_PROFILE);
  sctx3.fillRect(0, 0, MAP_W, MAP_H);
  sctx3.globalCompositeOperation = 'source-over';

  layout();
  readScroll();
  render(0);
  requestAnimationFrame(frame);
}

window.addEventListener('scroll', readScroll, { passive: true });
window.addEventListener('resize', () => {
  layout();
});
build();
