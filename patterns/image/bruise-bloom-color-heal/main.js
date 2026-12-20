/**
 * Bruise-bloom heal. The photograph sits under a bruise whose chemistry runs on scroll:
 * an impact-red flush spreads to deep purple, then green and healing yellow dissolve the
 * bloom through a noise alpha map until the print stands whole. Every frame is a pure
 * function of scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the heal lags behind the scroll
const TRACK_VH = 380; // height of the scroll track, in viewport heights
const PLATE_W = 680; // working width of the photo pass
const IMPACT = { x: 0.46, y: 0.36 }; // impact point, as a fraction of the plate
const MAX_BLOOM = 0.62; // bloom radius at full spread, as a fraction of plate width
const FLUSH_END = 0.24; // scroll progress at which the red flush has fully spread
const SPREAD_END = 0.48; // scroll progress at which the purple spread peaks
const HEAL_START = 0.55; // scroll progress where the heal begins
const OUTER_END = 0.92; // scroll progress at which the outer bloom has cleared
const CORE_FADE = 0.9; // scroll progress where the last yellow-green traces start to fade
const VEIL_END = 0.85; // scroll progress at which the plum veil is fully gone
const VEIL = 0.62; // opacity of the plum veil at the first frame
const FLUSH_AT_START = 0.3; // the flush is already under way at the first frame
// ---------------------------------------------------------------------------------------------

const RED = [161, 43, 43];
const PURPLE = [69, 39, 92];

const track = document.querySelector('[data-track]');
track.style.height = `${TRACK_VH}vh`;
const canvas = document.querySelector('[data-photo]');
const ctx = canvas.getContext('2d');
const elClear = document.querySelector('[data-read-clear]');
const elStage = document.querySelector('[data-stage]');
const rows = [...document.querySelectorAll('[data-row]')];
const state = { p: 0 };

const sstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

let sourceImg = null;
let photoCanvas = null;
let noiseImg = null;
let holePat = null;
let greenPat = null;
let goldPat = null;
let temp = null;
let tctx = null;
let boxW = 1;
let boxH = 1;
let dpr = 1;

function layout() {
  const box = canvas.parentElement.getBoundingClientRect();
  boxW = Math.max(1, Math.round(box.width));
  boxH = Math.max(1, Math.round(box.height));
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(boxW * dpr);
  canvas.height = Math.round(boxH * dpr);
}

function buildPhoto() {
  const iw = sourceImg.naturalWidth;
  const ih = sourceImg.naturalHeight;
  if (!iw || !ih) return;
  const ratio = boxW / boxH;
  const lh = Math.max(2, Math.round(PLATE_W / ratio));
  photoCanvas = document.createElement('canvas');
  photoCanvas.width = PLATE_W;
  photoCanvas.height = lh;
  const g = photoCanvas.getContext('2d');
  const scale = Math.max(PLATE_W / iw, lh / ih);
  const sw = PLATE_W / scale;
  const sh = lh / scale;
  g.drawImage(sourceImg, (iw - sw) / 2, (ih - sh) / 2, sw, sh, 0, 0, PLATE_W, lh);
  temp = document.createElement('canvas');
  temp.width = boxW;
  temp.height = boxH;
  tctx = temp.getContext('2d');
}

function buildNoise() {
  if (!noiseImg.naturalWidth) return;
  const w = noiseImg.naturalWidth;
  const h = noiseImg.naturalHeight;
  const n = document.createElement('canvas');
  n.width = w;
  n.height = h;
  const g = n.getContext('2d');
  g.drawImage(noiseImg, 0, 0);
  const id = g.getImageData(0, 0, w, h);
  const d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    const l = (d[i] * 77 + d[i + 1] * 151 + d[i + 2] * 28) >> 8;
    d[i] = 255;
    d[i + 1] = 255;
    d[i + 2] = 255;
    d[i + 3] = l;
  }
  g.putImageData(id, 0, 0);
  holePat = ctx.createPattern(n, 'repeat');
  const tint = (color) => {
    const c2 = document.createElement('canvas');
    c2.width = w;
    c2.height = h;
    const g2 = c2.getContext('2d');
    g2.drawImage(n, 0, 0);
    g2.globalCompositeOperation = 'source-in';
    g2.fillStyle = color;
    g2.fillRect(0, 0, w, h);
    return ctx.createPattern(c2, 'repeat');
  };
  greenPat = tint('#6a7432');
  goldPat = tint('#aa8630');
}

function blob(g, x, y, r, a, col) {
  const rad = Math.max(2, r);
  const grad = g.createRadialGradient(x, y, 0, x, y, rad);
  grad.addColorStop(0, `rgba(${col[0]}, ${col[1]}, ${col[2]}, ${a.toFixed(3)})`);
  grad.addColorStop(0.55, `rgba(${col[0]}, ${col[1]}, ${col[2]}, ${(a * 0.55).toFixed(3)})`);
  grad.addColorStop(1, `rgba(${col[0]}, ${col[1]}, ${col[2]}, 0)`);
  g.fillStyle = grad;
  g.beginPath();
  g.arc(x, y, rad, 0, Math.PI * 2);
  g.fill();
}

function render() {
  if (!photoCanvas || !tctx) return;
  const p = state.p;
  const flushW = FLUSH_AT_START + (1 - FLUSH_AT_START) * sstep(0.02, FLUSH_END, p);
  const spreadW = sstep(FLUSH_END, SPREAD_END, p);
  const healW = sstep(HEAL_START, 1, p);
  const R = boxW * MAX_BLOOM * (0.22 + 0.78 * Math.max(spreadW, flushW * 0.5));
  const bloomA = 0.88 * (1 - sstep(HEAL_START, OUTER_END, p));
  const coreK = sstep(0.62, 1, p);
  const Rc = R * (0.35 + 0.65 * (1 - coreK));
  const coreA = 0.5 * (1 - sstep(CORE_FADE, 1, p));
  const veilA = VEIL * (1 - 0.4 * spreadW) * (1 - sstep(0.5, VEIL_END, p));
  const col = [
    Math.round(RED[0] + (PURPLE[0] - RED[0]) * spreadW),
    Math.round(RED[1] + (PURPLE[1] - RED[1]) * spreadW),
    Math.round(RED[2] + (PURPLE[2] - RED[2]) * spreadW),
  ];
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, boxW, boxH);
  ctx.drawImage(photoCanvas, 0, 0, boxW, boxH);
  if (veilA > 0.004) {
    ctx.fillStyle = `rgba(58, 34, 52, ${veilA.toFixed(3)})`;
    ctx.fillRect(0, 0, boxW, boxH);
  }
  const ix = IMPACT.x * boxW;
  const iy = IMPACT.y * boxH;
  tctx.setTransform(1, 0, 0, 1, 0, 0);
  tctx.clearRect(0, 0, boxW, boxH);
  if (bloomA > 0.004) {
    blob(tctx, ix, iy, R, bloomA, col);
    blob(tctx, ix + R * 0.2, iy + R * 0.14, R * 0.62, bloomA * 0.75, col);
    blob(tctx, ix - R * 0.16, iy + R * 0.2, R * 0.5, bloomA * 0.6, col);
  }
  // The last traces of the bruise: a yellow-green core that shrinks and mottles away.
  if (coreA > 0.004 && healW > 0) {
    const k = Math.min(1, healW * 1.3);
    const coreCol = [
      Math.round(col[0] + (106 - col[0]) * k),
      Math.round(col[1] + (116 - col[1]) * k),
      Math.round(col[2] + (50 - col[2]) * k),
    ];
    blob(tctx, ix, iy, Rc, coreA, coreCol);
    blob(tctx, ix - Rc * 0.18, iy + Rc * 0.16, Rc * 0.6, coreA * 0.7, coreCol);
  }
  if (holePat) {
    tctx.globalCompositeOperation = 'destination-out';
    tctx.globalAlpha = 0.12 + 0.3 * spreadW;
    tctx.fillStyle = holePat;
    tctx.fillRect(0, 0, boxW, boxH);
    if (healW > 0) {
      tctx.globalCompositeOperation = 'source-atop';
      tctx.globalAlpha = 0.5 * healW;
      tctx.fillStyle = greenPat;
      tctx.fillRect(0, 0, boxW, boxH);
      tctx.globalAlpha = 0.35 * healW;
      tctx.fillStyle = goldPat;
      tctx.fillRect(0, 0, boxW, boxH);
      tctx.globalCompositeOperation = 'destination-out';
      tctx.globalAlpha = Math.min(1, healW * 1.05);
      tctx.fillStyle = holePat;
      tctx.fillRect(0, 0, boxW, boxH);
    }
    tctx.globalAlpha = 1;
    tctx.globalCompositeOperation = 'source-over';
  }
  ctx.drawImage(temp, 0, 0, boxW, boxH);
  // The impact mark, fading as the bruise heals.
  const markA = 1 - sstep(HEAL_START, VEIL_END, p);
  if (markA > 0.02) {
    ctx.save();
    ctx.globalAlpha = markA * 0.8;
    ctx.strokeStyle = '#2a2620';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(ix, iy, 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ix - 20, iy);
    ctx.lineTo(ix - 8, iy);
    ctx.moveTo(ix + 8, iy);
    ctx.lineTo(ix + 20, iy);
    ctx.moveTo(ix, iy - 20);
    ctx.lineTo(ix, iy - 8);
    ctx.moveTo(ix, iy + 8);
    ctx.lineTo(ix, iy + 20);
    ctx.stroke();
    ctx.globalAlpha = markA;
    ctx.font = '600 10px Inter, sans-serif';
    const w = ctx.measureText('IMPACT').width + 14;
    ctx.fillStyle = 'rgba(249, 246, 239, 0.88)';
    ctx.fillRect(ix + 24, iy - 26, w, 18);
    ctx.strokeStyle = 'rgba(35, 33, 27, 0.4)';
    ctx.strokeRect(ix + 24.5, iy - 25.5, w - 1, 17);
    ctx.fillStyle = '#23211b';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('IMPACT', ix + 31, iy - 16.5);
    ctx.restore();
  }
  const occl = Math.min(1, veilA + Math.max(bloomA, coreA) * 0.6);
  elClear.textContent = `${Math.round((1 - occl) * 100)}%`;
  const stageIdx = p < 0.3 ? 0 : p < HEAL_START ? 1 : 2;
  rows.forEach((row, i) => row.classList.toggle('on', i === stageIdx));
  elStage.textContent = ['Stage I — flush', 'Stage II — spread', 'Stage III — heal'][stageIdx];
}

let started = false;
function start() {
  if (started || !sourceImg.naturalWidth) return;
  started = true;
  layout();
  buildPhoto();
  if (noiseImg.complete && noiseImg.naturalWidth) buildNoise();
  render();
  const timeline = gsap.timeline({
    scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  });
  timeline.to(state, { p: 1, ease: 'none', duration: 1, onUpdate: render });
  window.addEventListener('resize', () => {
    layout();
    buildPhoto();
    render();
  });
}

sourceImg = new Image();
sourceImg.addEventListener('load', start);
sourceImg.src = '/assets/abstract-05.jpg';
if (sourceImg.complete && sourceImg.naturalWidth) start();

noiseImg = new Image();
noiseImg.addEventListener('load', () => {
  buildNoise();
  if (started) render();
});
noiseImg.src = '/assets/noise.png';

document.fonts.ready.then(() => {
  if (started) render();
});
