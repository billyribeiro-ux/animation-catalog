/**
 * Halftone raster pass. The photograph's luminance is baked once into a rotated halftone
 * screen (one ink, dot radius from darkness). Scrolling moves a conversion front diagonally
 * across the plate: past the front the picture prints as halftone dots, ahead of it the raw
 * photograph remains, with the screen bar visible as it passes.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL = 22; // px halftone cell
const SCREEN_ANGLE = 15; // degrees of the dot screen
const SWEEP_ANGLE = 34; // degrees of the conversion front's travel
const INK = '#d6401e';
const PAPER = '#f3ecdf';
const IMAGE_URL = '/assets/abstract-01.jpg';
const NOISE_URL = '/assets/noise.png';
// ---------------------------------------------------------------------------------------------

const panel = document.querySelector('.plate');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const pctOut = document.querySelector('[data-pct]');
const track = document.querySelector('.track');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const img = new Image();
img.src = IMAGE_URL;

let W = 1;
let H = 1;
let halftone = null;
let hw = 1;
let hh = 1;
let corners = [];
let target = 0;
let shown = 0;
let lastPct = -1;

const SAMPLE_W = 116;
const SAMPLE_H = 72;
const bright = new Float32Array(SAMPLE_W * SAMPLE_H);

function resize() {
  W = Math.max(2, canvas.clientWidth);
  H = Math.max(2, canvas.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function sampleImage() {
  const s = document.createElement('canvas');
  s.width = SAMPLE_W;
  s.height = SAMPLE_H;
  const sc = s.getContext('2d');
  const k = Math.max(SAMPLE_W / img.width, SAMPLE_H / img.height);
  sc.drawImage(img, (SAMPLE_W - img.width * k) / 2, (SAMPLE_H - img.height * k) / 2, img.width * k, img.height * k);
  const d = sc.getImageData(0, 0, SAMPLE_W, SAMPLE_H).data;
  for (let i = 0; i < bright.length; i++) {
    bright[i] = (0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]) / 255;
  }
}

function bakeHalftone() {
  const a = (SCREEN_ANGLE * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  hw = Math.ceil(Math.abs(W * cos) + Math.abs(H * sin)) + CELL * 2;
  hh = Math.ceil(Math.abs(W * sin) + Math.abs(H * cos)) + CELL * 2;
  halftone = document.createElement('canvas');
  halftone.width = hw;
  halftone.height = hh;
  const hc = halftone.getContext('2d');
  hc.fillStyle = PAPER;
  hc.fillRect(0, 0, hw, hh);
  hc.translate(hw / 2, hh / 2);
  hc.rotate(a);
  hc.fillStyle = INK;
  const spanX = Math.ceil(hw / 2 / CELL) + 1;
  const spanY = Math.ceil(hh / 2 / CELL) + 1;
  for (let gy = -spanY; gy <= spanY; gy++) {
    for (let gx = -spanX; gx <= spanX; gx++) {
      const px = gx * CELL;
      const py = gy * CELL;
      // Map the rotated grid point back into the panel to sample its brightness.
      const lx = px * cos + py * sin + W / 2;
      const ly = -px * sin + py * cos + H / 2;
      const u = Math.max(0, Math.min(1, lx / W));
      const v = Math.max(0, Math.min(1, ly / H));
      const b = bright[Math.min(SAMPLE_H - 1, (v * SAMPLE_H) | 0) * SAMPLE_W + Math.min(SAMPLE_W - 1, (u * SAMPLE_W) | 0)];
      const r = (1 - b) * CELL * 0.5;
      if (r < 0.45) continue;
      hc.beginPath();
      hc.arc(px, py, r, 0, Math.PI * 2);
      hc.fill();
    }
  }
  hc.rotate(-a);
  hc.translate(-hw / 2, -hh / 2);
  hc.globalCompositeOperation = 'multiply';
  hc.globalAlpha = 0.07;
  hc.drawImage(noiseImg, 0, 0, hw, hh);
  hc.globalAlpha = 1;
  hc.globalCompositeOperation = 'source-over';

  // Corner projections of the sweep direction, for the front's travel range.
  const th = (SWEEP_ANGLE * Math.PI) / 180;
  const ct = Math.cos(th);
  const st = Math.sin(th);
  corners = [
    [0, 0],
    [W, 0],
    [0, H],
    [W, H],
  ].map(([x, y]) => x * ct + y * st);
}

const noiseImg = new Image();
noiseImg.src = NOISE_URL;

function render(p) {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  const k = Math.max(W / img.width, H / img.height);
  ctx.drawImage(img, (W - img.width * k) / 2, (H - img.height * k) / 2, img.width * k, img.height * k);

  const th = (SWEEP_ANGLE * Math.PI) / 180;
  const ct = Math.cos(th);
  const st = Math.sin(th);
  const cproj = (W / 2) * ct + (H / 2) * st;
  const fmin = Math.min(...corners) - cproj;
  const fmax = Math.max(...corners) - cproj;
  const f = fmin + (fmax - fmin + 80) * p;
  const big = Math.hypot(W, H);

  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(th);
  ctx.beginPath();
  ctx.rect(-big, -big, f + big, big * 2);
  ctx.clip();
  // The halftone is baked pre-rotated, so draw it in panel space.
  ctx.rotate(-th);
  ctx.translate(-W / 2, -H / 2);
  ctx.drawImage(halftone, (W - hw) / 2, (H - hh) / 2);
  // Back into screen space for the bar that leads the front.
  ctx.translate(W / 2, H / 2);
  ctx.rotate(th);
  const grad = ctx.createLinearGradient(f - 140, 0, f, 0);
  grad.addColorStop(0, 'rgba(214, 64, 30, 0)');
  grad.addColorStop(1, 'rgba(214, 64, 30, 0.45)');
  ctx.fillStyle = grad;
  ctx.fillRect(f - 140, -big, 140, big * 2);
  ctx.fillStyle = 'rgba(34, 28, 20, 0.65)';
  ctx.fillRect(f - 1.5, -big, 3, big * 2);
  ctx.restore();

  const pct = Math.round(p * 100);
  if (pct !== lastPct) {
    lastPct = pct;
    pctOut.textContent = String(pct).padStart(3, '0') + '%';
  }
}

function frame() {
  shown += (target - shown) * 0.14;
  if (Math.abs(target - shown) < 0.0004) shown = target;
  render(shown);
  requestAnimationFrame(frame);
}

function readScroll() {
  const range = Math.max(1, track.offsetHeight - window.innerHeight);
  target = Math.max(0, Math.min(1, window.scrollY / range));
}
window.addEventListener('scroll', readScroll, { passive: true });
window.addEventListener('resize', readScroll);

img.decode().then(() => {
  resize();
  sampleImage();
  return noiseImg.decode().catch(() => {});
}).then(() => {
  bakeHalftone();
  readScroll();
  new ResizeObserver(resize).observe(canvas);
  requestAnimationFrame(frame);
});
