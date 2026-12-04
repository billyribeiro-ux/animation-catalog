/**
 * Dither threshold reveal. The plate is rendered as an ordered 8×8 Bayer dither on an
 * offscreen canvas at half resolution, then scaled up with smoothing disabled so the dots
 * stay chunky. Scroll drives the threshold downward: ink prints wherever luminance exceeds
 * threshold × bayer cell, so a high threshold yields scattered dots in the highlights and a
 * threshold of 1 yields the complete tonal dither. The final stretch crossfades the smooth
 * full-colour image over the dither.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-05.jpg';
const T_START = 2.6; // threshold at scroll 0: only scattered highlight dots print
const T_END = 1.0; // threshold at the end of the sweep: full tonal dither
const SWEEP_END = 0.78; // progress where the threshold sweep completes
const FADE_START = 0.8; // progress where the smooth image starts dissolving in
const FADE_END = 0.97; // progress where the image is fully smooth
const INK = [232, 226, 210]; // warm paper-white dots on the dark ground
const BG = [16, 17, 19];
// ---------------------------------------------------------------------------------------------

// Classic dispersed 8×8 Bayer matrix, values 0–63 (compared as value / 64).
const BAYER = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60,
  28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47,
  7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21,
];

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const thresholdOut = document.querySelector('[data-threshold]');
const coverageOut = document.querySelector('[data-coverage]');
const dotsOut = document.querySelector('[data-dots]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;
let image = null;
let progress = 0;

const work = document.createElement('canvas');
const workCtx = work.getContext('2d', { willReadFrequently: true });
const cover = document.createElement('canvas');
const coverCtx = cover.getContext('2d');
let lum = null; // Float32Array of working-resolution luminance
let out = null; // reused ImageData the dither is written into

const clamp01 = (t) => Math.min(1, Math.max(0, t));
const smoothstep = (t) => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};

function layout() {
  width = Math.max(2, hero.clientWidth);
  height = Math.max(2, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const cols = Math.max(2, Math.round(width / 2));
  const rows = Math.max(2, Math.round(height / 2));
  work.width = cols;
  work.height = rows;
  out = workCtx.createImageData(cols, rows);
  if (image) prepare();
}

// Sample the source once: luminance at working resolution, plus a full-resolution cover copy
// for the final crossfade.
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
  cover.width = canvas.width;
  cover.height = canvas.height;
  coverCtx.imageSmoothingEnabled = true;
  const scaleFull = Math.max(cover.width / image.width, cover.height / image.height);
  const dwFull = image.width * scaleFull;
  const dhFull = image.height * scaleFull;
  coverCtx.drawImage(image, (cover.width - dwFull) / 2, (cover.height - dhFull) / 2, dwFull, dhFull);
}

function draw(at) {
  if (!lum) return;
  const threshold = T_START + (T_END - T_START) * clamp01(at / SWEEP_END);
  const cols = work.width;
  const rows = work.height;
  const data = out.data;
  let ink = 0;
  let index = 0;
  let px = 0;
  for (let y = 0; y < rows; y++) {
    const row = (y & 7) * 8;
    for (let x = 0; x < cols; x++, px += 4) {
      const on = lum[index++] > (BAYER[row + (x & 7)] / 64) * threshold;
      if (on) {
        ink++;
        data[px] = INK[0];
        data[px + 1] = INK[1];
        data[px + 2] = INK[2];
      } else {
        data[px] = BG[0];
        data[px + 1] = BG[1];
        data[px + 2] = BG[2];
      }
      data[px + 3] = 255;
    }
  }
  workCtx.putImageData(out, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(work, 0, 0, cols, rows, 0, 0, width, height);

  const fade = smoothstep((at - FADE_START) / (FADE_END - FADE_START));
  if (fade > 0) {
    ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = fade;
    ctx.drawImage(cover, 0, 0, width, height);
    ctx.globalAlpha = 1;
  }

  thresholdOut.textContent = threshold.toFixed(2);
  coverageOut.textContent = ((ink / (cols * rows)) * 100).toFixed(1).padStart(4, '0');
  dotsOut.textContent = `${Math.round(width / cols)} px / dot`;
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
