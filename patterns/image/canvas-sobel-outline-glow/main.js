/**
 * Sobel outline glow. The photograph's gradient magnitude is computed once with a 3x3 Sobel
 * operator and baked into a crisp edge layer plus a blurred, tinted bloom layer. Scroll
 * sweeps a beam across the frame; left of the beam the darkened photo is replaced by its
 * glowing edges.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const GAIN = 2.3; // sobel magnitude multiplier before clamp
const DARK = 0.76; // how much light the un-scanned photo loses
const BLOOM = 0.7; // opacity of the blurred glow layer
const SCAN_W = 110; // px width of the soft beam
const EW = 960; // edge processing width
const EH = 600; // edge processing height
const IMAGE_URL = '/assets/abstract-05.jpg';
// ---------------------------------------------------------------------------------------------

const pin = document.querySelector('.pin');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const pctOut = document.querySelector('[data-pct]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const img = new Image();
img.src = IMAGE_URL;

let W = 1;
let H = 1;
let dark = null;
let edge = null;
let glow = null;
let beam = null;
let lastPct = -1;

const cover = (source, c, w, h) => {
  const k = Math.max(w / source.width, h / source.height);
  c.drawImage(source, (w - source.width * k) / 2, (h - source.height * k) / 2, source.width * k, source.height * k);
};

function bakeBeam() {
  beam = document.createElement('canvas');
  beam.width = 128;
  beam.height = 8;
  const b = beam.getContext('2d');
  const g = b.createLinearGradient(0, 0, 128, 0);
  g.addColorStop(0, 'rgba(126, 231, 222, 0)');
  g.addColorStop(0.62, 'rgba(126, 231, 222, 0.26)');
  g.addColorStop(0.94, 'rgba(255, 255, 255, 0.9)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  b.fillStyle = g;
  b.fillRect(0, 0, 128, 8);
}

function buildEdges() {
  const s = document.createElement('canvas');
  s.width = EW;
  s.height = EH;
  const sc = s.getContext('2d');
  cover(img, sc, EW, EH);
  const d = sc.getImageData(0, 0, EW, EH).data;
  const lum = new Float32Array(EW * EH);
  for (let i = 0; i < lum.length; i++) {
    lum[i] = 0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2];
  }
  edge = document.createElement('canvas');
  edge.width = EW;
  edge.height = EH;
  const ec = edge.getContext('2d');
  const out = ec.createImageData(EW, EH);
  const o = out.data;
  for (let y = 1; y < EH - 1; y++) {
    const row = y * EW;
    for (let x = 1; x < EW - 1; x++) {
      const i = row + x;
      const gx = -lum[i - EW - 1] - 2 * lum[i - 1] - lum[i + EW - 1] + lum[i - EW + 1] + 2 * lum[i + 1] + lum[i + EW + 1];
      const gy = -lum[i - EW - 1] - 2 * lum[i - EW] - lum[i - EW + 1] + lum[i + EW - 1] + 2 * lum[i + EW] + lum[i + EW + 1];
      let m = Math.min(1, (Math.sqrt(gx * gx + gy * gy) * GAIN) / 1020);
      m = Math.pow(m, 1.15);
      const j = i * 4;
      o[j] = Math.round(255 * m);
      o[j + 1] = Math.round(236 * m);
      o[j + 2] = Math.round(212 * m);
      o[j + 3] = 255;
    }
  }
  ec.putImageData(out, 0, 0);

  glow = document.createElement('canvas');
  glow.width = EW;
  glow.height = EH;
  const gc = glow.getContext('2d');
  gc.filter = 'blur(4px)';
  gc.drawImage(edge, 0, 0);
  gc.filter = 'blur(10px)';
  gc.globalAlpha = 0.7;
  gc.drawImage(edge, 0, 0);
  gc.filter = 'none';
  gc.globalAlpha = 1;
  gc.globalCompositeOperation = 'source-atop';
  gc.fillStyle = 'rgba(96, 226, 214, 0.4)';
  gc.fillRect(0, 0, EW, EH);
  gc.globalCompositeOperation = 'source-over';

  dark = document.createElement('canvas');
  dark.width = 960;
  dark.height = 600;
  const dc = dark.getContext('2d');
  cover(img, dc, 960, 600);
  dc.fillStyle = 'rgba(4, 7, 11, ' + DARK + ')';
  dc.fillRect(0, 0, 960, 600);
}

function resize() {
  W = Math.max(2, pin.clientWidth);
  H = Math.max(2, pin.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function render(p) {
  const barX = -SCAN_W + p * (W + 2 * SCAN_W);
  ctx.fillStyle = '#05070a';
  ctx.fillRect(0, 0, W, H);
  ctx.drawImage(dark, 0, 0, W, H);

  const lit = Math.max(0, Math.min(W, barX));
  if (lit > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, lit, H);
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = BLOOM;
    ctx.drawImage(glow, 0, 0, W, H);
    ctx.globalAlpha = 1;
    ctx.drawImage(edge, 0, 0, W, H);
    ctx.restore();
    ctx.globalCompositeOperation = 'source-over';
  }

  const bw = SCAN_W * 2;
  ctx.drawImage(beam, barX - bw + 2, 0, bw, H);
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = 'rgba(230, 255, 252, 0.85)';
  ctx.fillRect(barX - 1, 0, 2, H);
  ctx.globalCompositeOperation = 'source-over';

  const pct = Math.round(p * 100);
  if (pct !== lastPct) {
    lastPct = pct;
    pctOut.textContent = String(pct).padStart(3, '0') + '%';
  }
}

const drive = { p: 0 };
gsap
  .timeline({
    scrollTrigger: { trigger: '.track', start: 'top top', end: 'bottom bottom', scrub: 0.5 },
  })
  .to(drive, { p: 1, ease: 'none', duration: 1 }, 0);

function frame() {
  render(drive.p);
  requestAnimationFrame(frame);
}

img.decode().then(() => {
  buildEdges();
  bakeBeam();
  resize();
  new ResizeObserver(resize).observe(pin);
  requestAnimationFrame(frame);
});
