/**
 * Mezzotint burnish. The plate opens as a burr ground — solid velvet black — and the scroll
 * drives a burnisher across it: broad highlights lift first, fine midtones follow, until the
 * standing figure reads in copper light. Every frame is a pure function of scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 460; // scroll track height, in viewport heights
const PLATE = { x: 0.545, y: 0.115, w: 0.395, h: 0.77 }; // plate box, fractions of the viewport
const INSET = 0.055; // print margin inside the plate, share of the plate box
const HI_END = 0.55; // progress by which the broad highlights are fully burnished
const MID_START = 0.3; // progress when the fine midtones begin to rise
const MID_END = 0.98; // progress when the midtones are complete
const STAGES = [
  'I — Burr ground · solid ink',
  'II — Half-burnished · broad strokes lift',
  'III — Burnished proof · copper light',
];
// ---------------------------------------------------------------------------------------------

const stageEl = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');
const fillEl = document.querySelector('[data-fill]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

let W = 2;
let H = 2;
let DPR = 1;
let progress = 0;
let stageIdx = -1;
let dirty = true;
let raf = 0;
let mid = null;
let hi = null;
let grain = null;
let reveal = null;
const GEO = { ix: 0, iy: 0, inW: 2, inH: 2 };

const clamp01 = (v) => Math.max(0, Math.min(1, v));

function mulberry(seed) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(w));
  c.height = Math.max(2, Math.round(h));
  return c;
}

function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}

// One burnisher stamp: a soft, stretchable blob of colour with a feathered edge.
function stamp(c, x, y, r, rgb, a, sx = 1, sy = 1, rot = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(sx, sy);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, `rgba(${rgb},${a})`);
  g.addColorStop(0.6, `rgba(${rgb},${a * 0.55})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function figurePath(c, cx, groundY, u) {
  c.beginPath();
  c.moveTo(cx - u * 0.09, groundY);
  c.bezierCurveTo(cx - u * 0.115, groundY - u * 0.3, cx - u * 0.085, groundY - u * 0.55, cx - u * 0.058, groundY - u * 0.74);
  c.quadraticCurveTo(cx - u * 0.055, groundY - u * 0.8, cx - u * 0.022, groundY - u * 0.825);
  c.lineTo(cx + u * 0.022, groundY - u * 0.825);
  c.quadraticCurveTo(cx + u * 0.055, groundY - u * 0.8, cx + u * 0.058, groundY - u * 0.74);
  c.bezierCurveTo(cx + u * 0.085, groundY - u * 0.55, cx + u * 0.115, groundY - u * 0.3, cx + u * 0.09, groundY);
  c.closePath();
}

function drawFigure(c, cx, groundY, u, fill) {
  figurePath(c, cx, groundY, u);
  c.fillStyle = fill;
  c.fill();
  c.beginPath();
  c.arc(cx, groundY - u * 0.895, u * 0.062, 0, Math.PI * 2);
  c.fill();
}

function buildLayers() {
  const ix = PLATE.x * W + PLATE.w * W * INSET;
  const iy = PLATE.y * H + PLATE.h * H * INSET;
  const inW = PLATE.w * W * (1 - INSET * 2);
  const inH = PLATE.h * H * (1 - INSET * 2);
  GEO.ix = ix;
  GEO.iy = iy;
  GEO.inW = inW;
  GEO.inH = inH;

  // MID — the full tonal print at midtone strength: sky, water, shore.
  mid = makeCanvas(inW, inH);
  const m = mid.getContext('2d');
  let g = m.createLinearGradient(0, 0, 0, inH * 0.62);
  g.addColorStop(0, '#33200f');
  g.addColorStop(0.65, '#6a411e');
  g.addColorStop(1, '#7c5124');
  m.fillStyle = g;
  m.fillRect(0, 0, inW, inH * 0.62);
  g = m.createLinearGradient(0, inH * 0.62, 0, inH);
  g.addColorStop(0, '#5d3a1a');
  g.addColorStop(1, '#1d1006');
  m.fillStyle = g;
  m.fillRect(0, inH * 0.62, inW, inH * 0.38);
  m.fillStyle = '#170d05';
  m.fillRect(0, inH * 0.84, inW, inH * 0.16);
  // halo glow at mid strength
  stamp(m, inW * 0.6, inH * 0.42, inH * 0.27, '158,96,44', 0.5);
  stamp(m, inW * 0.6, inH * 0.42, inH * 0.13, '200,130,64', 0.45);
  // broad sky scrapes: the burnisher's first passes
  const rnd = mulberry(11);
  for (let i = 0; i < 7; i++) {
    const y = inH * (0.08 + 0.072 * i);
    const x = inW * (0.14 + rnd() * 0.42);
    stamp(m, x, y, inH * 0.032, '182,120,60', 0.38, 4.6 + rnd() * 2.4, 1, -0.05);
  }
  // water streaks under the halo
  for (let i = 0; i < 8; i++) {
    const y = inH * (0.645 + 0.042 * i);
    stamp(m, inW * (0.22 + (0.5 * ((i * 53) % 80)) / 100), y, inH * 0.024, '128,80,38', 0.4, 6.5, 1, 0);
  }

  // HI — the broad highlights: halo, scrape flashes, reflection, backlit figure.
  hi = makeCanvas(inW, inH);
  const h2 = hi.getContext('2d');
  stamp(h2, inW * 0.6, inH * 0.42, inH * 0.26, '246,226,186', 0.95);
  stamp(h2, inW * 0.6, inH * 0.42, inH * 0.105, '252,244,226', 0.98);
  for (let i = 0; i < 3; i++) {
    stamp(h2, inW * (0.2 + 0.24 * i), inH * (0.14 + 0.1 * i), inH * 0.02, '240,212,164', 0.42, 5.5, 1, -0.05);
  }
  for (let i = 0; i < 6; i++) {
    const jx = i % 2 ? inW * 0.03 : -inW * 0.02;
    stamp(h2, inW * 0.6 + jx, inH * (0.665 + 0.048 * i), inH * 0.016, '244,210,152', 0.5, 6, 1, 0);
  }
  // the figure: solid dark over the halo, then a copper rim scraped along its right edge
  const figX = inW * 0.4;
  const figGround = inH * 0.92;
  const figH = inH * 0.36;
  drawFigure(h2, figX, figGround, figH, '#140b06');
  h2.save();
  h2.beginPath();
  h2.rect(figX, figGround - figH - 12, inW - figX, figH + 24);
  h2.clip();
  figurePath(h2, figX, figGround, figH);
  h2.strokeStyle = 'rgba(246,218,168,0.9)';
  h2.lineWidth = Math.max(1.5, figH * 0.016);
  h2.stroke();
  h2.beginPath();
  h2.arc(figX, figGround - figH * 0.895, figH * 0.062, -1.25, 1.25);
  h2.stroke();
  h2.restore();

  // burr tooth grain
  grain = makeCanvas(inW, inH);
  const gc = grain.getContext('2d');
  const rg = mulberry(7);
  for (let i = 0; i < 5200; i++) {
    const x = rg() * inW;
    const y = rg() * inH;
    const a = 0.03 + rg() * 0.05;
    gc.fillStyle = rg() < 0.5 ? `rgba(255,236,200,${a * 0.45})` : `rgba(0,0,0,${a})`;
    gc.fillRect(x, y, 1.3, 1.3);
  }

  reveal = makeCanvas(inW, inH);
}

function drawBurnisher(p) {
  const { ix, iy, inW, inH } = GEO;
  const tipX = ix + inW * (0.06 + 0.88 * p);
  const tipY = iy + inH * (0.92 - 0.84 * p);
  const s = inH * 0.15;
  // contact shadow
  ctx.save();
  ctx.translate(tipX + s * 0.06, tipY + s * 0.05);
  ctx.rotate(-0.61);
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.55, s * 0.1, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fill();
  ctx.restore();
  // the fresh scrape trail behind the tip
  const trail = 0.34 * Math.sin(Math.PI * clamp01(p));
  if (trail > 0.02) {
    stamp(ctx, tipX - inW * 0.055, tipY + inH * 0.055, inH * 0.035, '238,212,168', trail, 4.5, 0.8, -0.09);
  }
  // the tool: chisel tip, steel shaft, wooden handle
  ctx.save();
  ctx.translate(tipX, tipY);
  ctx.rotate(-0.61);
  const sg = ctx.createLinearGradient(0, -4, 0, 4);
  sg.addColorStop(0, '#d9dde3');
  sg.addColorStop(0.5, '#9aa1aa');
  sg.addColorStop(1, '#565d66');
  ctx.beginPath();
  ctx.roundRect(s * 0.06, -3.2, s * 0.98, 6.4, 3);
  ctx.fillStyle = sg;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(s * 0.1, -5);
  ctx.lineTo(s * 0.1, 5);
  ctx.closePath();
  ctx.fillStyle = '#eef1f5';
  ctx.fill();
  const hg = ctx.createLinearGradient(0, -8, 0, 8);
  hg.addColorStop(0, '#a5713f');
  hg.addColorStop(1, '#6f4620');
  ctx.beginPath();
  ctx.roundRect(s * 0.98, -7.5, s * 0.62, 15, 7);
  ctx.fillStyle = hg;
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(s * 0.98 + s * 0.62 - 4, -6.5, 8, 13, 4);
  ctx.fillStyle = '#5a3616';
  ctx.fill();
  ctx.restore();
}

function draw(p) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  let g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#ece4d2');
  g.addColorStop(1, '#dcd0b8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // bench top
  ctx.fillStyle = '#c8ba9b';
  ctx.fillRect(0, H * 0.9, W, H * 0.1);
  ctx.fillStyle = 'rgba(96,74,42,0.28)';
  ctx.fillRect(0, H * 0.9, W, 2);

  const px = PLATE.x * W;
  const py = PLATE.y * H;
  const pw = PLATE.w * W;
  const ph = PLATE.h * H;
  // plate shadow
  ctx.save();
  ctx.translate(px + pw * 0.5, py + ph + ph * 0.02);
  ctx.scale(1, 0.12);
  ctx.beginPath();
  ctx.arc(0, 0, pw * 0.52, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(70,52,28,0.35)';
  ctx.fill();
  ctx.restore();
  // copper plate body and bevel
  rr(ctx, px, py, pw, ph, 10);
  ctx.fillStyle = '#281a10';
  ctx.fill();
  const bevel = ctx.createLinearGradient(px, py, px + pw, py + ph);
  bevel.addColorStop(0, '#c99f68');
  bevel.addColorStop(0.5, '#6b4a29');
  bevel.addColorStop(1, '#2e2013');
  rr(ctx, px + 1.5, py + 1.5, pw - 3, ph - 3, 9);
  ctx.strokeStyle = bevel;
  ctx.lineWidth = 3;
  ctx.stroke();

  const { ix, iy, inW, inH } = GEO;
  // velvet burr ground with a faint sheen
  ctx.fillStyle = '#0d0805';
  ctx.fillRect(ix, iy, inW, inH);
  const sheen = ctx.createLinearGradient(ix, iy, ix + inW, iy + inH);
  sheen.addColorStop(0, 'rgba(255,240,214,0.075)');
  sheen.addColorStop(0.5, 'rgba(255,240,214,0.02)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = sheen;
  ctx.fillRect(ix, iy, inW, inH);
  rr(ctx, ix - 4, iy - 4, inW + 8, inH + 8, 6);
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // the burnish reveal: broad highlights first, midtones after
  const midA = clamp01((p - MID_START) / (MID_END - MID_START));
  const hiA = clamp01(p / HI_END);
  if (midA > 0.001 || hiA > 0.001) {
    const rc = reveal.getContext('2d');
    rc.setTransform(1, 0, 0, 1, 0, 0);
    rc.clearRect(0, 0, inW, inH);
    if (midA > 0.001) {
      rc.globalAlpha = midA;
      rc.drawImage(mid, 0, 0);
    }
    if (hiA > 0.001) {
      rc.globalAlpha = hiA;
      rc.drawImage(hi, 0, 0);
    }
    rc.globalAlpha = 1;
    ctx.drawImage(reveal, ix, iy, inW, inH);
  }
  // burr tooth grain over the print
  ctx.drawImage(grain, ix, iy, inW, inH);

  // holder clips
  ctx.fillStyle = '#7a6142';
  ctx.fillRect(px + pw * 0.42, py - 7, pw * 0.16, 9);
  ctx.fillRect(px + pw * 0.42, py + ph - 2, pw * 0.16, 9);

  // etched caption in the plate margin
  ctx.fillStyle = 'rgba(226,198,150,0.6)';
  ctx.font = `500 ${Math.max(9, Math.round(ph * 0.017))}px ui-monospace, Menlo, monospace`;
  ctx.textAlign = 'center';
  ctx.fillText('PLATE IV — THE STANDING FIGURE', px + pw / 2, py + ph - ph * 0.022);
  ctx.textAlign = 'left';

  drawBurnisher(p);

  // page vignette
  const vg = ctx.createRadialGradient(W * 0.36, H * 0.42, H * 0.3, W * 0.5, H * 0.5, H * 0.95);
  vg.addColorStop(0, 'rgba(60,40,20,0)');
  vg.addColorStop(1, 'rgba(60,40,20,0.16)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
}

function requestDraw() {
  dirty = true;
  if (!raf) raf = requestAnimationFrame(frame);
}

function frame() {
  raf = 0;
  if (!dirty) return;
  dirty = false;
  draw(progress);
}

function layout() {
  W = Math.max(2, window.innerWidth);
  H = Math.max(2, window.innerHeight);
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  buildLayers();
  requestDraw();
}

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    progress = clamp01(self.progress);
    const idx = progress < 0.38 ? 0 : progress < 0.72 ? 1 : 2;
    if (idx !== stageIdx) {
      stageIdx = idx;
      stageEl.textContent = STAGES[idx];
    }
    readout.textContent = String(Math.round(progress * 100)).padStart(3, '0');
    fillEl.style.transform = `scaleX(${progress})`;
    requestDraw();
  },
});

layout();
draw(progress);
window.addEventListener('resize', layout);
document.fonts.ready.then(requestDraw);
