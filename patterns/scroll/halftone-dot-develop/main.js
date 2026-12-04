/**
 * Halftone dot develop. The plate is screened like newsprint: a grid of dots rotated to a
 * −12° screen angle, one dot per cell, its radius proportional to the darkness of the image
 * under that cell. Scroll scrubs the whole screen from pinprick dots to full-size dots, so
 * the plate develops from near-blank paper into a readable tonal print. Luminance is sampled
 * once into a half-resolution buffer; per frame the work is a single path of arcs and one
 * fill.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-01.jpg';
const PITCH = 10; // CSS px between dot centres
const ANGLE = -12; // screen angle in degrees
const DOT_MAX = 0.55; // radius of a 100% ink dot as a fraction of the pitch
const START_SIZE = 0.16; // dot scale at scroll 0
const INK = '#1d2340';
const PAPER = '#f3eee2';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const coverageOut = document.querySelector('[data-coverage]');
const cellsOut = document.querySelector('[data-cells]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;
let image = null;
let progress = 0;

const work = document.createElement('canvas');
const workCtx = work.getContext('2d', { willReadFrequently: true });
let lum = null; // Float32Array luminance at half resolution
const dots = []; // { x, y, lum } per screen cell

const smoothstep = (t) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

function layout() {
  width = Math.max(2, hero.clientWidth);
  height = Math.max(2, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  work.width = Math.max(2, Math.round(width / 2));
  work.height = Math.max(2, Math.round(height / 2));
  if (image) prepare();
}

// Sample luminance once, then place the rotated dot grid over the viewport.
function prepare() {
  workCtx.imageSmoothingEnabled = true;
  const scale = Math.max(work.width / image.width, work.height / image.height);
  const dw = image.width * scale;
  const dh = image.height * scale;
  workCtx.clearRect(0, 0, work.width, work.height);
  workCtx.drawImage(image, (work.width - dw) / 2, (work.height - dh) / 2, dw, dh);
  const data = workCtx.getImageData(0, 0, work.width, work.height).data;
  lum = new Float32Array(work.width * work.height);
  for (let i = 0, px = 0; i < lum.length; i++, px += 4) {
    lum[i] = (0.2126 * data[px] + 0.7152 * data[px + 1] + 0.0722 * data[px + 2]) / 255;
  }
  buildGrid();
}

function sampleLum(x, y) {
  const cx = Math.min(work.width - 1, Math.max(0, Math.round((x * work.width) / width)));
  const cy = Math.min(work.height - 1, Math.max(0, Math.round((y * work.height) / height)));
  return lum[cy * work.width + cx];
}

function buildGrid() {
  dots.length = 0;
  const angle = (ANGLE * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const centerX = width / 2;
  const centerY = height / 2;
  const extent = Math.ceil(Math.hypot(width, height) / (2 * PITCH)) + 2;
  for (let gy = -extent; gy <= extent; gy++) {
    for (let gx = -extent; gx <= extent; gx++) {
      const x = centerX + (gx * PITCH * cos - gy * PITCH * sin);
      const y = centerY + (gx * PITCH * sin + gy * PITCH * cos);
      if (x < -PITCH || x > width + PITCH || y < -PITCH || y > height + PITCH) continue;
      dots.push({ x, y, lum: sampleLum(x, y) });
    }
  }
  cellsOut.textContent = String(dots.length);
}

function draw(at) {
  if (!lum) return;
  const scale = START_SIZE + (1 - START_SIZE) * smoothstep(at);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = INK;
  ctx.beginPath();
  let area = 0;
  for (let i = 0; i < dots.length; i++) {
    const dot = dots[i];
    const r = (1 - dot.lum) * PITCH * DOT_MAX * scale;
    if (r <= 0.2) continue;
    ctx.moveTo(dot.x + r, dot.y);
    ctx.arc(dot.x, dot.y, r, 0, 6.28318);
    area += r * r;
  }
  ctx.fill();
  coverageOut.textContent = (((area * Math.PI) / (width * height)) * 100)
    .toFixed(1)
    .padStart(4, '0');
}

function update(to) {
  progress = to;
  draw(progress);
}

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    update(self.progress);
  },
});

window.addEventListener('resize', () => {
  layout();
  draw(progress);
});

const img = new Image();
img.src = IMAGE_SRC;
img
  .decode()
  .then(() => {
    image = img;
    layout();
    draw(progress);
  })
  .catch(() => {});
