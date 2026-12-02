/**
 * Halftone dot screen renderer on a 2D canvas.
 *
 * Samples a source image into a small offscreen buffer and draws three angled subtractive
 * halftone plates (cyan, magenta and key ink) using multiply blending. Each plate batches all
 * dots into one path so thousands of halftone dots render smoothly in software Canvas 2D.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-02.jpg';
const SAMPLE_W = 240; // offscreen sampling width
const SAMPLE_H = 150; // offscreen sampling height
const PITCH = 24; // base screen dot spacing in CSS pixels
const DOT_GAIN = 0.56; // maximum dot radius as a fraction of pitch
const DRIFT_SPEED = 0.7; // cycles per second for registration & wave modulation
const PAPER = '#f5f2ea';
const PLATES = [
  { color: '#1450c8', angle: 15, channel: 0, phase: 0 }, // cyan absorbs red
  { color: '#e0286b', angle: 75, channel: 1, phase: 2.1 }, // magenta absorbs green
  { color: '#1a1920', angle: 45, channel: 3, phase: 4.2 }, // key ink from luminance
];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TWO_PI = Math.PI * 2;

let width = 1;
let height = 1;
let pixels = null;
let ready = false;
let pointerX = 0.6;
let pointerY = 0.45;
const startAt = performance.now();

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function ingestImage(img) {
  const off = document.createElement('canvas');
  off.width = SAMPLE_W;
  off.height = SAMPLE_H;
  const octx = off.getContext('2d');
  const scale = Math.max(SAMPLE_W / img.naturalWidth, SAMPLE_H / img.naturalHeight);
  const drawW = img.naturalWidth * scale;
  const drawH = img.naturalHeight * scale;
  octx.drawImage(img, (SAMPLE_W - drawW) * 0.5, (SAMPLE_H - drawH) * 0.5, drawW, drawH);
  pixels = octx.getImageData(0, 0, SAMPLE_W, SAMPLE_H).data;
  ready = true;
  render(0.35);
}

function drawPlate(plate, t, pitch) {
  const rad = ((plate.angle + Math.sin(t * 0.8 + plate.phase) * 9) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const cx = width * 0.5;
  const cy = height * 0.5;
  const regX = Math.cos(t * DRIFT_SPEED * TWO_PI + plate.phase) * 6;
  const regY = Math.sin(t * DRIFT_SPEED * TWO_PI + plate.phase) * 6;

  const diag = Math.hypot(width, height) * 0.55;
  const steps = Math.ceil(diag / pitch);
  const maxR = pitch * DOT_GAIN;
  const wavePos = ((t * 0.55) % 1.4) - 0.2;

  ctx.beginPath();
  for (let gy = -steps; gy <= steps; gy++) {
    for (let gx = -steps; gx <= steps; gx++) {
      const lx = gx * pitch;
      const ly = gy * pitch;
      const x = cx + lx * cos - ly * sin + regX;
      const y = cy + lx * sin + ly * cos + regY;
      if (x < -pitch || x > width + pitch || y < -pitch || y > height + pitch) continue;

      const u = Math.max(0, Math.min(SAMPLE_W - 1, Math.floor((x / width) * SAMPLE_W)));
      const v = Math.max(0, Math.min(SAMPLE_H - 1, Math.floor((y / height) * SAMPLE_H)));
      const idx = (v * SAMPLE_W + u) * 4;

      let ink;
      if (plate.channel === 3) {
        const luma = (pixels[idx] * 0.299 + pixels[idx + 1] * 0.587 + pixels[idx + 2] * 0.114) / 255;
        ink = Math.max(0, (0.62 - luma) * 1.45);
      } else {
        ink = 1 - pixels[idx + plate.channel] / 255;
      }

      const nx = x / width;
      const ny = y / height;
      const wave = 0.26 * Math.exp(-(((nx - wavePos) / 0.22) ** 2));
      const lens = 0.22 * Math.exp(-(((nx - pointerX) ** 2 + (ny - pointerY) ** 2) / 0.045));
      const density = Math.max(0, Math.min(1, ink * 0.92 + wave + lens - 0.08));
      const radius = Math.sqrt(density) * maxR;
      if (radius < 0.9) continue;

      ctx.moveTo(x + radius, y);
      ctx.arc(x, y, radius, 0, TWO_PI);
    }
  }
  ctx.fillStyle = plate.color;
  ctx.fill();
}

function render(t) {
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, width, height);
  if (!ready) return;

  const pitch = PITCH * (1 + 0.18 * Math.sin(t * DRIFT_SPEED * TWO_PI));
  ctx.globalCompositeOperation = 'multiply';
  for (let i = 0; i < PLATES.length; i++) {
    drawPlate(PLATES[i], t, pitch);
  }
  ctx.globalCompositeOperation = 'source-over';
}

window.addEventListener('pointermove', (event) => {
  pointerX = event.clientX / Math.max(1, window.innerWidth);
  pointerY = event.clientY / Math.max(1, window.innerHeight);
});

new ResizeObserver(layout).observe(hero);
layout();

const img = new Image();
img.onload = () => ingestImage(img);
img.src = IMAGE_SRC;

function frame(now) {
  render((now - startAt) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
