/**
 * Pop-art posterization under a scroll scrub.
 *
 * The photograph is quantized per channel through a 256-entry LUT that is rebuilt as scroll
 * scrubs a single `steps` value from 26 down to 3. A saturation push runs before quantizing
 * so the surviving bands land as loud pop flats rather than muted grey steps.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE = '/assets/abstract-01.jpg';
const STEPS_FROM = 26; // tonal steps per channel at the top of the scroll
const STEPS_TO = 3; // tonal steps per channel at the end — full pop
const SATURATION = 1.28; // saturation push applied before quantizing
const SCRUB = 0.5; // seconds the posterization lags behind the scroll
const MAX_WIDTH = 900;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stepsText = document.querySelector('[data-steps]');
const fill = document.querySelector('[data-fill]');

const photo = new Image();
photo.src = IMAGE;

let width = 2;
let height = 2;
let base = null;
let out = null;
const lut = new Uint8ClampedArray(256);
const state = { steps: STEPS_FROM };

function layout() {
  const rect = stage.getBoundingClientRect();
  if (rect.width < 40 || rect.height < 40) return;
  const scale = Math.min(Math.min(window.devicePixelRatio || 1, 1.5), MAX_WIDTH / rect.width);
  width = Math.max(2, Math.round(rect.width * scale));
  height = Math.max(2, Math.round(rect.height * scale));
  canvas.width = width;
  canvas.height = height;
  if (!photo.complete || !photo.naturalWidth) return;
  const cover = Math.max(width / photo.naturalWidth, height / photo.naturalHeight);
  const dw = photo.naturalWidth * cover;
  const dh = photo.naturalHeight * cover;
  const hold = document.createElement('canvas');
  hold.width = width;
  hold.height = height;
  const hctx = hold.getContext('2d');
  hctx.drawImage(photo, (width - dw) / 2, (height - dh) / 2, dw, dh);
  base = hctx.getImageData(0, 0, width, height);
  out = ctx.createImageData(width, height);
  render();
}

function quantize(levels) {
  const n = Math.max(2, Math.round(levels));
  for (let v = 0; v < 256; v++) {
    const band = Math.min(n - 1, Math.floor((v / 256) * n));
    lut[v] = Math.round((band * 255) / (n - 1));
  }
  return n;
}

function render() {
  if (!base || !out) return;
  const n = quantize(state.steps);
  const src = base.data;
  const dst = out.data;
  for (let i = 0; i < src.length; i += 4) {
    const r = src[i];
    const g = src[i + 1];
    const b = src[i + 2];
    const l = (r * 54 + g * 183 + b * 19) >> 8;
    dst[i] = lut[Math.min(255, Math.max(0, Math.round((r - l) * SATURATION + l)))];
    dst[i + 1] = lut[Math.min(255, Math.max(0, Math.round((g - l) * SATURATION + l)))];
    dst[i + 2] = lut[Math.min(255, Math.max(0, Math.round((b - l) * SATURATION + l)))];
    dst[i + 3] = 255;
  }
  ctx.putImageData(out, 0, 0);
  stepsText.textContent = String(n).padStart(2, '0');
}

gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
    },
  },
}).to(state, { steps: STEPS_TO, duration: 1, onUpdate: render }, 0);

photo.addEventListener('load', layout);
new ResizeObserver(layout).observe(stage);
layout();
