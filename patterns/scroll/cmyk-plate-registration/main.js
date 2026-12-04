/**
 * CMYK plate registration. The image is separated once, at load, into four ink plates —
 * cyan, magenta, yellow and key — each stored as a grayscale canvas of ink coverage with
 * real subtractive absorption baked into its pixel values. Per frame the four plates are
 * multiplied onto the white sheet, each still offset by its own misregistration vector.
 * Scroll staggers the plates into register (black lands last, as on a real press) until the
 * separation assembles into the full-colour print. Crosshairs mark the sheet corners.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-02.jpg';
const SPREAD = 120; // px each plate travels at scroll 0
const PLATES = [
  // vec: direction of misregistration; window: scroll progress over which the plate lands
  { vec: [-1, -0.42], window: [0.0, 0.5], absorb: [1, 0.18, 0.32] }, // cyan
  { vec: [1, -0.55], window: [0.14, 0.64], absorb: [0.12, 1, 0.28] }, // magenta
  { vec: [0.12, 1], window: [0.28, 0.78], absorb: [0.05, 0.05, 1] }, // yellow
  { vec: [-0.62, 0.8], window: [0.42, 0.94], absorb: [1, 1, 1] }, // key
];
const SET_TOLERANCE = 0.6; // px of combined offset under which a plate counts as set
// ---------------------------------------------------------------------------------------------

const plateBox = document.querySelector('.plate');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const offsets = [...document.querySelectorAll('[data-offset]')];
const rows = [...document.querySelectorAll('[data-row]')];
const statusEl = document.querySelector('[data-status]');
const statusWrap = document.querySelector('[data-status-wrap]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;
let image = null;
let progress = 0;

const work = document.createElement('canvas');
const workCtx = work.getContext('2d', { willReadFrequently: true });

const clamp01 = (t) => Math.min(1, Math.max(0, t));
const smoothstep = (t) => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};

function layout() {
  width = Math.max(2, plateBox.clientWidth);
  height = Math.max(2, plateBox.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  work.width = Math.max(2, Math.round(width / 2));
  work.height = Math.max(2, Math.round(height / 2));
  if (image) separate();
}

// Split the source into four ink-coverage plates. The subtractive absorption of each ink is
// baked into the pixel, so plain multiply compositing of the stacked plates mixes like ink.
function separate() {
  workCtx.imageSmoothingEnabled = true;
  const scale = Math.max(work.width / image.width, work.height / image.height);
  const dw = image.width * scale;
  const dh = image.height * scale;
  workCtx.clearRect(0, 0, work.width, work.height);
  workCtx.drawImage(image, (work.width - dw) / 2, (work.height - dh) / 2, dw, dh);
  const src = workCtx.getImageData(0, 0, work.width, work.height).data;
  const total = work.width * work.height;
  const amounts = new Float32Array(total * 4);
  for (let px = 0; px < total; px++) {
    const r = src[px * 4] / 255;
    const g = src[px * 4 + 1] / 255;
    const b = src[px * 4 + 2] / 255;
    const c = 1 - r;
    const m = 1 - g;
    const y = 1 - b;
    const k = Math.min(c, m, y);
    amounts[px * 4] = c;
    amounts[px * 4 + 1] = m;
    amounts[px * 4 + 2] = y;
    amounts[px * 4 + 3] = k;
  }
  PLATES.forEach((plate, index) => {
    const out = workCtx.createImageData(work.width, work.height);
    const data = out.data;
    for (let px = 0; px < total; px++) {
      const a = amounts[px * 4 + index];
      data[px * 4] = Math.round(255 * (1 - plate.absorb[0] * a));
      data[px * 4 + 1] = Math.round(255 * (1 - plate.absorb[1] * a));
      data[px * 4 + 2] = Math.round(255 * (1 - plate.absorb[2] * a));
      data[px * 4 + 3] = 255;
    }
    workCtx.putImageData(out, 0, 0);
    plate.canvas = document.createElement('canvas');
    plate.canvas.width = work.width;
    plate.canvas.height = work.height;
    plate.canvas.getContext('2d').drawImage(work, 0, 0);
  });
}

function drawMarks() {
  ctx.strokeStyle = 'rgba(23, 26, 30, 0.5)';
  ctx.lineWidth = 1;
  const inset = 26;
  const r = 7;
  const marks = [
    [inset, inset],
    [width - inset, inset],
    [inset, height - inset],
    [width - inset, height - inset],
    [width / 2, height / 2],
  ];
  ctx.beginPath();
  for (const [x, y] of marks) {
    ctx.moveTo(x - r, y + 0.5);
    ctx.lineTo(x + r, y + 0.5);
    ctx.moveTo(x + 0.5, y - r);
    ctx.lineTo(x + 0.5, y + r);
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, 6.28318);
  }
  ctx.stroke();
}

function draw(at) {
  if (!PLATES[0].canvas) return;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = true;
  ctx.globalCompositeOperation = 'multiply';
  let registered = true;
  PLATES.forEach((plate, index) => {
    const [from, to] = plate.window;
    const local = smoothstep((at - from) / (to - from));
    const ox = plate.vec[0] * SPREAD * (1 - local);
    const oy = plate.vec[1] * SPREAD * (1 - local);
    ctx.drawImage(plate.canvas, ox, oy, width, height);
    const mm = Math.hypot(ox, oy) / 4;
    offsets[index].textContent = `${mm.toFixed(2).padStart(5, '0')} mm`;
    const set = Math.abs(ox) + Math.abs(oy) <= SET_TOLERANCE;
    rows[index].classList.toggle('set', set);
    if (!set) registered = false;
  });
  ctx.globalCompositeOperation = 'source-over';
  drawMarks();
  statusEl.textContent = registered ? 'In register' : 'Out of register';
  statusWrap.classList.toggle('set', registered);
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
