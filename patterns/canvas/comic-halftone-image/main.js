/**
 * Comic halftone image. Separates a source image into CMYK channels and stamps rotated
 * halftone dot screens with multiply compositing and subtle print-registration drift.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-01.jpg';
const SAMPLE_W = 240; // offscreen sample width
const SAMPLE_H = 150; // offscreen sample height
const DOT_SPACING = 13; // screen pitch in CSS pixels
const MAX_RADIUS = 6.6; // maximum dot radius in CSS pixels
const PAPER_COLOR = '#f5edd9';
const DRIFT_PX = 6; // animated CMYK plate registration drift
const CHANNELS = [
  { key: 'c', color: '#00a6e0', angle: (15 * Math.PI) / 180, phase: 0 },
  { key: 'm', color: '#e5246b', angle: (75 * Math.PI) / 180, phase: 1.8 },
  { key: 'y', color: '#f5c400', angle: 0, phase: 3.4 },
  { key: 'k', color: '#141210', angle: (45 * Math.PI) / 180, phase: 5.1 },
];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
// The screens are inked at half resolution and scaled up: the dots stay smooth and each
// fill costs a quarter of what it does at full size.
const INK_SCALE = 0.5;
const screen = document.createElement('canvas');
const ink = screen.getContext('2d');

let width = 1;
let height = 1;
let pixels = null;

function sampleImage(img) {
  const off = document.createElement('canvas');
  off.width = SAMPLE_W;
  off.height = SAMPLE_H;
  const octx = off.getContext('2d');
  octx.drawImage(img, 0, 0, SAMPLE_W, SAMPLE_H);
  pixels = octx.getImageData(0, 0, SAMPLE_W, SAMPLE_H).data;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  screen.width = Math.max(1, Math.round(width * DPR * INK_SCALE));
  screen.height = Math.max(1, Math.round(height * DPR * INK_SCALE));
  ink.setTransform(DPR * INK_SCALE, 0, 0, DPR * INK_SCALE, 0, 0);
}

function getCMYK(u, v) {
  const x = Math.max(0, Math.min(SAMPLE_W - 1, Math.floor(u * SAMPLE_W)));
  const y = Math.max(0, Math.min(SAMPLE_H - 1, Math.floor(v * SAMPLE_H)));
  const idx = (y * SAMPLE_W + x) * 4;
  const r = pixels[idx] / 255;
  const g = pixels[idx + 1] / 255;
  const b = pixels[idx + 2] / 255;
  const k = 1 - Math.max(r, g, b);
  const denom = 1 - k || 1;
  return {
    c: (1 - r - k) / denom,
    m: (1 - g - k) / denom,
    y: (1 - b - k) / denom,
    k: k * 0.85,
  };
}

function draw(now) {
  ink.globalCompositeOperation = 'source-over';
  ink.fillStyle = PAPER_COLOR;
  ink.fillRect(0, 0, width, height);
  if (!pixels) return;

  const imgAspect = SAMPLE_W / SAMPLE_H;
  const viewAspect = width / height;
  let drawW = width;
  let drawH = height;
  let ox = 0;
  let oy = 0;
  if (viewAspect > imgAspect) {
    drawH = width / imgAspect;
    oy = (height - drawH) * 0.5;
  } else {
    drawW = height * imgAspect;
    ox = (width - drawW) * 0.5;
  }

  const cx = width * 0.5;
  const cy = height * 0.5;
  const diag = Math.hypot(width, height) * 0.55;
  const waveScale = 0.86 + 0.22 * Math.sin(now * 1.4);

  ink.globalCompositeOperation = 'multiply';
  for (let cIndex = 0; cIndex < CHANNELS.length; cIndex++) {
    const ch = CHANNELS[cIndex];
    const cos = Math.cos(ch.angle);
    const sin = Math.sin(ch.angle);
    const driftX = Math.cos(now * 1.1 + ch.phase) * DRIFT_PX;
    const driftY = Math.sin(now * 0.9 + ch.phase) * DRIFT_PX;

    ink.fillStyle = ch.color;
    ink.beginPath();
    for (let gy = -diag; gy <= diag; gy += DOT_SPACING) {
      for (let gx = -diag; gx <= diag; gx += DOT_SPACING) {
        const px = cx + gx * cos - gy * sin + driftX;
        const py = cy + gx * sin + gy * cos + driftY;
        if (px < -DOT_SPACING || px > width + DOT_SPACING || py < -DOT_SPACING || py > height + DOT_SPACING) {
          continue;
        }
        const u = (px - ox) / drawW;
        const v = (py - oy) / drawH;
        if (u < 0 || u > 1 || v < 0 || v > 1) continue;
        const val = getCMYK(u, v)[ch.key];
        const r = Math.sqrt(Math.max(0, val)) * MAX_RADIUS * waveScale;
        if (r > 0.65) {
          ink.moveTo(px + r, py);
          ink.arc(px, py, r, 0, Math.PI * 2);
        }
      }
    }
    ink.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(screen, 0, 0, width, height);
}

const img = new Image();
img.src = IMAGE_SRC;
img.onload = () => sampleImage(img);
if (img.complete && img.naturalWidth > 0) sampleImage(img);

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  draw(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
