/**
 * Darkroom print develop. A blank-looking print sits in its tray under a red safelight.
 * Scroll scrubs the bath: canvas filters raise contrast, brightness and saturation from a
 * washed-out low-contrast start to a fully developed print, while a red multiply overlay —
 * the safelight — fades toward zero. The bath timer, safelight and saturation readouts are
 * scrubbed off the same progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-07.jpg';
const DEV_SECONDS = 165; // bath timer at full development
const SAFE_MAX = 0.9; // red safelight overlay strength at scroll 0
// ---------------------------------------------------------------------------------------------

const print = document.querySelector('.print');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const timeOut = document.querySelector('[data-time]');
const safeOut = document.querySelector('[data-safe]');
const satOut = document.querySelector('[data-sat]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;
let image = null;
let progress = 0;

const clamp01 = (t) => Math.min(1, Math.max(0, t));

function layout() {
  width = Math.max(2, print.clientWidth - 20);
  height = Math.max(2, print.clientHeight - 20);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function drawCover() {
  const scale = Math.max(width / image.width, height / image.height);
  const dw = image.width * scale;
  const dh = image.height * scale;
  ctx.drawImage(image, (width - dw) / 2, (height - dh) / 2, dw, dh);
}

function draw(at) {
  if (!image) return;
  // Fresh print: washed out and almost monochrome. Developed: full contrast and colour.
  ctx.fillStyle = '#ece4d6';
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.filter = `contrast(${(0.3 + 0.7 * at).toFixed(3)}) brightness(${(0.52 + 0.48 * at).toFixed(
    3
  )}) saturate(${(0.1 + 0.9 * at).toFixed(3)})`;
  drawCover();
  ctx.restore();
  // Safelight: red multiply over the whole print, lifting as development finishes.
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = `rgba(255, 34, 26, ${(SAFE_MAX * (1 - at)).toFixed(3)})`;
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'source-over';

  const seconds = Math.round(at * DEV_SECONDS);
  timeOut.textContent = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(
    seconds % 60
  ).padStart(2, '0')}`;
  safeOut.textContent = String(Math.round((1 - at) * 100)).padStart(3, '0');
  satOut.textContent = `${String(Math.round((0.1 + 0.9 * at) * 100)).padStart(3, '0')}%`;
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
