/**
 * Gum bichromate brush coats. A procedural still life acts as the negative and is separated
 * into three pigmented coats. Scroll brushes each coat onto the paper through hake strokes:
 * a pale first wash, a streaky second coat, and a rich final print with bristle texture.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COAT_2_SWEEP = [0.1, 0.4]; // scroll span in which coat 2 is brushed on
const COAT_3_SWEEP = [0.52, 0.88]; // scroll span in which coat 3 is brushed on
const FINISH_AT = 0.88; // dry-bristle finish overlay begins here
const BANDS = 7; // brush stroke bands per coat
const BRISTLE_GAP = 4.2; // px between bristle streaks inside a stroke
const SRC_W = 520; // print resolution; coats are built once at this size
const SRC_H = 347;
const COATS = [
  { color: [199, 124, 66], gamma: 2.35, max: 0.44 }, // raw sienna, first wash
  { color: [168, 92, 46], gamma: 1.5, max: 0.54 }, // burnt sienna, second coat
  { color: [108, 60, 29], gamma: 0.92, max: 0.62 }, // sepia umber, third coat
];
// -----------------------------------------------------------------------------------------------

const sheet = document.querySelector('[data-print]');
const ctx = sheet.getContext('2d');
const track = document.querySelector('[data-track]');
const readout = document.querySelector('[data-readout]');
const coatRows = [...document.querySelectorAll('[data-coat]')];

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const sweep = (p, a, b) => clamp01((p - a) / (b - a));

// -- The still life "negative", painted once ---------------------------------------------------
const src = document.createElement('canvas');
src.width = SRC_W;
src.height = SRC_H;
const sctx = src.getContext('2d');
paintStillLife(sctx, SRC_W, SRC_H);
const srcData = sctx.getImageData(0, 0, SRC_W, SRC_H).data;

function paintStillLife(cx, w, h) {
  // back wall
  let g = cx.createLinearGradient(0, 0, w * 0.55, h);
  g.addColorStop(0, '#e3d5b8');
  g.addColorStop(0.55, '#d3c19d');
  g.addColorStop(1, '#b9a478');
  cx.fillStyle = g;
  cx.fillRect(0, 0, w, h);
  // window light, upper left
  g = cx.createRadialGradient(w * 0.16, h * 0.18, 10, w * 0.16, h * 0.18, w * 0.5);
  g.addColorStop(0, 'rgba(255, 248, 224, 0.85)');
  g.addColorStop(1, 'rgba(255, 248, 224, 0)');
  cx.fillStyle = g;
  cx.fillRect(0, 0, w, h);
  // table
  const tableTop = h * 0.72;
  g = cx.createLinearGradient(0, tableTop, 0, h);
  g.addColorStop(0, '#a8815a');
  g.addColorStop(1, '#7c5c3a');
  cx.fillStyle = g;
  cx.fillRect(0, tableTop, w, h - tableTop);
  cx.fillStyle = 'rgba(58, 40, 20, 0.5)';
  cx.fillRect(0, tableTop, w, 2);
  cx.fillStyle = 'rgba(255, 240, 210, 0.1)';
  cx.fillRect(0, tableTop + (h - tableTop) * 0.45, w, h * 0.05);
  // shadows under the objects
  shadow(cx, w * 0.26, h * 0.85, w * 0.1, h * 0.045);
  shadow(cx, w * 0.52, h * 0.8, w * 0.09, h * 0.04);
  shadow(cx, w * 0.72, h * 0.8, w * 0.13, h * 0.045);
  // bottle
  const bx = w * 0.26;
  cx.fillStyle = '#3e4a2c';
  cx.beginPath();
  cx.moveTo(bx - w * 0.045, h * 0.84);
  cx.lineTo(bx - w * 0.045, h * 0.6);
  cx.quadraticCurveTo(bx - w * 0.045, h * 0.545, bx - w * 0.016, h * 0.535);
  cx.lineTo(bx - w * 0.016, h * 0.475);
  cx.lineTo(bx + w * 0.016, h * 0.475);
  cx.lineTo(bx + w * 0.016, h * 0.535);
  cx.quadraticCurveTo(bx + w * 0.045, h * 0.545, bx + w * 0.045, h * 0.6);
  cx.lineTo(bx + w * 0.045, h * 0.84);
  cx.closePath();
  cx.fill();
  cx.fillStyle = 'rgba(238, 231, 200, 0.9)';
  cx.fillRect(bx - w * 0.03, h * 0.7, w * 0.06, h * 0.12);
  cx.fillStyle = 'rgba(70, 52, 26, 0.8)';
  cx.fillRect(bx - w * 0.024, h * 0.735, w * 0.048, 2);
  cx.fillRect(bx - w * 0.024, h * 0.765, w * 0.048, 2);
  cx.fillStyle = 'rgba(255, 250, 230, 0.3)';
  cx.fillRect(bx - w * 0.038, h * 0.56, w * 0.008, h * 0.26);
  // pear
  const px = w * 0.52;
  cx.fillStyle = '#c69a3e';
  cx.beginPath();
  cx.ellipse(px, h * 0.738, w * 0.043, h * 0.058, 0, 0, Math.PI * 2);
  cx.fill();
  cx.beginPath();
  cx.ellipse(px, h * 0.675, w * 0.03, h * 0.045, 0, 0, Math.PI * 2);
  cx.fill();
  cx.fillStyle = 'rgba(178, 74, 34, 0.55)';
  cx.beginPath();
  cx.ellipse(px + w * 0.016, h * 0.728, w * 0.022, h * 0.032, 0.4, 0, Math.PI * 2);
  cx.fill();
  cx.strokeStyle = '#5a4322';
  cx.lineWidth = 3;
  cx.lineCap = 'round';
  cx.beginPath();
  cx.moveTo(px, h * 0.635);
  cx.quadraticCurveTo(px + 6, h * 0.605, px + 13, h * 0.6);
  cx.stroke();
  // bowl with fruit
  const cxr = w * 0.72;
  cx.fillStyle = '#8d8f95';
  cx.beginPath();
  cx.ellipse(cxr, h * 0.785, w * 0.105, h * 0.055, 0, 0, Math.PI);
  cx.fill();
  cx.fillStyle = '#a9abb1';
  cx.beginPath();
  cx.ellipse(cxr, h * 0.785, w * 0.105, h * 0.02, 0, 0, Math.PI * 2);
  cx.fill();
  cx.fillStyle = '#b34a2e';
  cx.beginPath();
  cx.arc(cxr - w * 0.045, h * 0.757, w * 0.03, 0, Math.PI * 2);
  cx.fill();
  cx.fillStyle = '#c8b054';
  cx.beginPath();
  cx.arc(cxr + w * 0.005, h * 0.745, w * 0.033, 0, Math.PI * 2);
  cx.fill();
  cx.fillStyle = '#7f9a4e';
  cx.beginPath();
  cx.arc(cxr + w * 0.052, h * 0.761, w * 0.026, 0, Math.PI * 2);
  cx.fill();
}

function shadow(cx, x, y, rx, ry) {
  const sg = cx.createRadialGradient(x, y, 2, x, y, rx);
  sg.addColorStop(0, 'rgba(52, 34, 16, 0.42)');
  sg.addColorStop(1, 'rgba(52, 34, 16, 0)');
  cx.save();
  cx.translate(x, y);
  cx.scale(1, ry / rx);
  cx.translate(-x, -y);
  cx.fillStyle = sg;
  cx.beginPath();
  cx.arc(x, y, rx, 0, Math.PI * 2);
  cx.fill();
  cx.restore();
}

// -- Coat layers -------------------------------------------------------------------------------
function edgeFactor(x, y) {
  const wob = 7 * Math.sin(x * 0.045) + 5 * Math.sin(y * 0.062 + x * 0.02);
  let d = Math.min(x, y, SRC_W - 1 - x, SRC_H - 1 - y) + wob;
  d = clamp01(d / 26);
  return d * d * (3 - 2 * d);
}

function buildCoat(index) {
  const c = document.createElement('canvas');
  c.width = SRC_W;
  c.height = SRC_H;
  const cx = c.getContext('2d');
  const img = cx.createImageData(SRC_W, SRC_H);
  const coat = COATS[index];
  for (let y = 0; y < SRC_H; y++) {
    for (let x = 0; x < SRC_W; x++) {
      const i = (y * SRC_W + x) * 4;
      const lum = (0.2126 * srcData[i] + 0.7152 * srcData[i + 1] + 0.0722 * srcData[i + 2]) / 255;
      const a = coat.max * Math.pow(1 - lum, coat.gamma) * edgeFactor(x, y);
      img.data[i] = coat.color[0];
      img.data[i + 1] = coat.color[1];
      img.data[i + 2] = coat.color[2];
      img.data[i + 3] = Math.round(clamp01(a) * 255);
    }
  }
  cx.putImageData(img, 0, 0);
  combStrokes(cx, index);
  return c;
}

// Comb bristle streaks and soft band edges out of a coat so every stroke stays visible.
function combStrokes(cx, seed) {
  const bandH = SRC_H / BANDS;
  cx.globalCompositeOperation = 'destination-out';
  for (let b = 0; b < BANDS; b++) {
    const y0 = b * bandH - bandH * 0.2;
    const bh = bandH * 1.4;
    cx.save();
    cx.translate(SRC_W / 2, y0 + bh / 2);
    cx.rotate((b % 2 === 0 ? 1 : -1) * 0.02);
    cx.translate(-SRC_W / 2, -(y0 + bh / 2));
    for (let x = -6; x < SRC_W + 6; x += BRISTLE_GAP) {
      const n = Math.abs(Math.sin(x * 12.9898 + (b + seed) * 78.233) * 43758.5453) % 1;
      cx.globalAlpha = 0.1 + 0.24 * n;
      cx.fillRect(x + n * 2 - 1, y0, 1.4, bh);
    }
    cx.globalAlpha = 1;
    let g = cx.createLinearGradient(0, 0, SRC_W * 0.085, 0);
    g.addColorStop(0, 'rgba(0,0,0,0.55)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    cx.fillStyle = g;
    cx.fillRect(0, y0, SRC_W * 0.085, bh);
    g = cx.createLinearGradient(SRC_W, 0, SRC_W * 0.915, 0);
    g.addColorStop(0, 'rgba(0,0,0,0.55)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    cx.fillStyle = g;
    cx.fillRect(SRC_W * 0.915, y0, SRC_W * 0.085, bh);
    g = cx.createLinearGradient(0, y0, 0, y0 + 6);
    g.addColorStop(0, 'rgba(0,0,0,0.5)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    cx.fillStyle = g;
    cx.fillRect(0, y0, SRC_W, 6);
    g = cx.createLinearGradient(0, y0 + bh, 0, y0 + bh - 6);
    g.addColorStop(0, 'rgba(0,0,0,0.5)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    cx.fillStyle = g;
    cx.fillRect(0, y0 + bh - 6, SRC_W, 6);
    cx.restore();
  }
  cx.globalCompositeOperation = 'source-over';
  cx.globalAlpha = 1;
}

const coatCanvases = [0, 1, 2].map(buildCoat);

// Dry-bristle finish: short paper-coloured and dark strokes over the finished print.
const streaks = document.createElement('canvas');
streaks.width = SRC_W;
streaks.height = SRC_H;
{
  const cx = streaks.getContext('2d');
  for (let i = 0; i < 240; i++) {
    const y = Math.random() * SRC_H;
    const x = Math.random() * SRC_W;
    const len = 30 + Math.random() * 140;
    cx.fillStyle = i % 3 === 0 ? 'rgba(250, 243, 226, 0.55)' : 'rgba(56, 30, 12, 0.35)';
    cx.fillRect(x, y, len, 1);
  }
}

let grainPattern = null;
const noiseImg = new Image();
noiseImg.onload = () => {
  grainPattern = ctx.createPattern(noiseImg, 'repeat');
};
noiseImg.src = '/assets/noise.png';

// -- Stage --------------------------------------------------------------------------------------
function layout() {
  sheet.width = Math.max(2, sheet.clientWidth);
  sheet.height = Math.max(2, sheet.clientHeight);
}
window.addEventListener('resize', layout);
layout();

function wetEdge(y, W) {
  ctx.fillStyle = 'rgba(74, 40, 16, 0.15)';
  ctx.fillRect(0, y - 3, W, 6);
  ctx.fillStyle = 'rgba(74, 40, 16, 0.1)';
  for (let x = 4; x < W; x += 11) ctx.fillRect(x, y - 2, 1.2, 4);
}

function draw(p) {
  const W = sheet.width;
  const H = sheet.height;
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#f7f0df';
  ctx.fillRect(0, 0, W, H);
  if (grainPattern) {
    ctx.globalAlpha = 0.07;
    ctx.fillStyle = grainPattern;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }
  ctx.drawImage(coatCanvases[0], 0, 0, W, H);
  const r2 = sweep(p, COAT_2_SWEEP[0], COAT_2_SWEEP[1]);
  if (r2 > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, H * r2 + 2);
    ctx.clip();
    ctx.drawImage(coatCanvases[1], 0, 0, W, H);
    ctx.restore();
    if (r2 < 1) wetEdge(H * r2, W);
  }
  const r3 = sweep(p, COAT_3_SWEEP[0], COAT_3_SWEEP[1]);
  if (r3 > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, H * r3 + 2);
    ctx.clip();
    ctx.drawImage(coatCanvases[2], 0, 0, W, H);
    ctx.restore();
    if (r3 < 1) wetEdge(H * r3, W);
  }
  const fin = sweep(p, FINISH_AT, 1);
  if (fin > 0) {
    ctx.globalAlpha = 0.5 * fin;
    ctx.drawImage(streaks, 0, 0, W, H);
    ctx.globalAlpha = 1;
  }
}

const STAGES = [
  [0, 'Coat 01 / 03 — first wash drying', 0],
  [COAT_2_SWEEP[0], 'Coat 02 / 03 — brushing burnt sienna', 1],
  [COAT_2_SWEEP[1], 'Coat 02 / 03 — second exposure', 1],
  [COAT_3_SWEEP[0], 'Coat 03 / 03 — brushing sepia umber', 2],
  [COAT_3_SWEEP[1], 'Coat 03 / 03 — final print, sun-exposed', 2],
];
let lastStage = -1;
function updateReadout(p) {
  let s = 0;
  for (let i = 0; i < STAGES.length; i++) if (p >= STAGES[i][0]) s = i;
  if (s === lastStage) return;
  lastStage = s;
  readout.textContent = STAGES[s][1];
  coatRows.forEach((row, i) => row.classList.toggle('on', i <= STAGES[s][2]));
}

function progress() {
  const max = track.offsetHeight - window.innerHeight;
  return max > 0 ? clamp01(window.scrollY / max) : 1;
}

function frame() {
  const p = progress();
  draw(p);
  updateReadout(p);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
