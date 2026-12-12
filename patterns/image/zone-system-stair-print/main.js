/**
 * Zone-system stair print. Scroll scrubs a darkroom bench through Ansel Adams'
 * eleven zones: the proof opens flat, splits into posterized zone bands while the
 * ivory stair draws in, then places shadows on Zone III and highlights on Zone
 * VIII as the sweep needle crosses and the print reaches its full scale. The
 * print itself is drawn on canvas as a pure function of scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const ZONE_VALUES = [0.03, 0.09, 0.16, 0.24, 0.33, 0.46, 0.58, 0.7, 0.82, 0.92, 0.99];
const NUMERALS = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const PLACED_CURVE = [ // scene tone (0-1) -> placed print tone; III and VIII anchors
  [0.0, 0.04], [0.14, 0.23], [0.34, 0.37], [0.52, 0.51], [0.72, 0.65], [0.85, 0.8], [1.0, 0.9],
];
const FLAT_BASE = 0.4;    // mid tone of the flat proof
const FLAT_GAIN = 0.26;   // contrast of the flat proof
const BAND_END = 0.55;    // progress where the posterized zone bands peak
const SWEEP_START = 0.34; // the needle leaves Zone I
const SWEEP_END = 0.94;   // the needle rests on Zone VIII
const SHADOW_AT = 0.52;   // shadows placed on Zone III
const HIGHLIGHT_AT = 0.9; // highlights placed on Zone VIII
const SCRUB = 0.6;        // seconds the print lags behind the scroll
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-print]');
const ctx = canvas.getContext('2d');
const stepsHost = document.querySelector('[data-steps]');
const numsHost = document.querySelector('[data-nums]');
const needle = document.querySelector('[data-needle]');
const stampS = document.querySelector('[data-stamp-s]');
const stampH = document.querySelector('[data-stamp-h]');
const statusEl = document.querySelector('[data-status]');
const shadowEl = document.querySelector('[data-shadow]');
const highEl = document.querySelector('[data-high]');
const pctEl = document.querySelector('[data-pct]');
const fillEl = document.querySelector('[data-fill]');

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, v) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const state = { p: 0 };

// Build the stair: eleven ivory-ruled steps, each filled with its own zone value.
const steps = [];
const nums = [];
ZONE_VALUES.forEach((value, index) => {
  const step = document.createElement('div');
  step.className = 'step';
  const tone = document.createElement('i');
  const g = Math.round(value * 255);
  tone.style.background = `rgb(${g},${g},${g})`;
  step.appendChild(tone);
  stepsHost.appendChild(step);
  steps.push(step);
  const num = document.createElement('span');
  num.textContent = NUMERALS[index];
  numsHost.appendChild(num);
  nums.push(num);
});

// The photograph: dunes, reduced once to a luminance field.
const IMG_W = 480;
const IMG_H = 300;
const srcCanvas = document.createElement('canvas');
srcCanvas.width = IMG_W;
srcCanvas.height = IMG_H;
const sctx = srcCanvas.getContext('2d', { willReadFrequently: true });
const outCanvas = document.createElement('canvas');
outCanvas.width = IMG_W;
outCanvas.height = IMG_H;
const octx = outCanvas.getContext('2d');
let lum = null;
let lo = 0;
let hi = 1;
let width = 2;
let height = 2;

function useLuminance(field, l0, l1) {
  lum = field;
  lo = l0;
  hi = Math.max(l1, l0 + 0.22);
  update();
}

const img = new Image();
img.onload = () => {
  const target = IMG_W / IMG_H;
  let sw = img.width;
  let sh = img.width / target;
  let sx = 0;
  let sy = 0;
  if (sh > img.height) {
    sh = img.height;
    sw = img.height * target;
    sx = (img.width - sw) / 2;
  }
  sctx.drawImage(img, sx, sy, sw, sh, 0, 0, IMG_W, IMG_H);
  const data = sctx.getImageData(0, 0, IMG_W, IMG_H).data;
  const field = new Float32Array(IMG_W * IMG_H);
  const sample = [];
  for (let i = 0, px = 0; i < data.length; i += 4, px++) {
    const l = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
    field[px] = l;
    if (px % 7 === 0) sample.push(l);
  }
  sample.sort((a, b) => a - b);
  useLuminance(field, sample[Math.floor(sample.length * 0.02)], sample[Math.floor(sample.length * 0.98)]);
};
img.onerror = () => {
  const field = new Float32Array(IMG_W * IMG_H);
  for (let y = 0; y < IMG_H; y++) {
    for (let x = 0; x < IMG_W; x++) {
      field[y * IMG_W + x] = 0.42 + 0.2 * Math.sin(x * 0.018 + Math.sin(y * 0.045) * 2.2) + 0.16 * Math.sin(y * 0.02 + 1.4);
    }
  }
  useLuminance(field, 0.08, 0.9);
};
img.src = '/assets/abstract-05.jpg';

function layout() {
  const box = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  width = Math.max(2, Math.round(box.width * dpr));
  height = Math.max(2, Math.round(box.height * dpr));
  canvas.width = width;
  canvas.height = height;
}
new ResizeObserver(() => {
  layout();
  update();
}).observe(canvas);
layout();

function placedTone(x) {
  for (let i = 1; i < PLACED_CURVE.length; i++) {
    if (x <= PLACED_CURVE[i][0]) {
      const a = PLACED_CURVE[i - 1];
      const b = PLACED_CURVE[i];
      return a[1] + (b[1] - a[1]) * ((x - a[0]) / (b[0] - a[0]));
    }
  }
  return PLACED_CURVE[PLACED_CURVE.length - 1][1];
}

function draw(p) {
  if (!lum) {
    ctx.fillStyle = '#61605c';
    ctx.fillRect(0, 0, width, height);
    return;
  }
  const mix1 = smooth(0.02, BAND_END, p); // flat -> posterized zone bands
  const mix2 = smooth(BAND_END, 0.99, p); // bands -> placed print
  const out = octx.createImageData(IMG_W, IMG_H);
  const d = out.data;
  for (let i = 0, px = 0; i < d.length; i += 4, px++) {
    const x = clamp01((lum[px] - lo) / (hi - lo));
    const placed = placedTone(x);
    const banded = ZONE_VALUES[Math.min(10, Math.floor(x * 10))]; // reading: full 0..X range
    const flat = clamp01(FLAT_BASE + (lum[px] - 0.5) * FLAT_GAIN);
    let v = flat + (banded - flat) * mix1;
    v += (placed - v) * mix2;
    const g = Math.round(v * 255);
    d[i] = g;
    d[i + 1] = g;
    d[i + 2] = g;
    d[i + 3] = 255;
  }
  octx.putImageData(out, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(outCanvas, 0, 0, width, height);
  const vg = ctx.createRadialGradient(
    width / 2, height / 2, Math.min(width, height) * 0.38,
    width / 2, height / 2, Math.max(width, height) * 0.74
  );
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(8,9,12,0.22)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, width, height);
}

function update() {
  const p = state.p;
  draw(p);
  const q = clamp01((p - SWEEP_START) / (SWEEP_END - SWEEP_START));
  needle.style.left = `${((((1 + q * 7) + 0.5) / 11) * 100).toFixed(2)}%`;
  pctEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
  fillEl.style.transform = `scaleX(${p.toFixed(3)})`;
  shadowEl.classList.toggle('placed', p >= SHADOW_AT);
  highEl.classList.toggle('placed', p >= HIGHLIGHT_AT);
  statusEl.textContent =
    p < 0.03 ? 'FLAT PROOF' : p < 0.42 ? 'READING ZONES' : p < HIGHLIGHT_AT ? 'PLACING · III' : 'PLACED · III / VIII';
}

const tl = gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
});
tl.to(state, { p: 1, ease: 'none', duration: 1, onUpdate: update }, 0);
steps.forEach((step, i) => {
  tl.fromTo(step, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.02, ease: 'power2.out' }, 0.04 + i * 0.028);
  tl.fromTo(nums[i], { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.015 }, 0.05 + i * 0.028);
});
tl.fromTo(needle, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.012 }, SWEEP_START);
tl.fromTo(stampS, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.03, ease: 'back.out(1.8)' }, SHADOW_AT);
tl.fromTo(stampH, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.03, ease: 'back.out(1.8)' }, HIGHLIGHT_AT);
update();
