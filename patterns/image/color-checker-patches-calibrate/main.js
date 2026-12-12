/**
 * ColorChecker calibration sweep. Scroll drives a calibration bar across a
 * 24-patch proofing chart: each column of patches snaps from a drifted,
 * magenta-polluted ink to its true colour as the bar crosses it, and the same
 * cast lifts off the photograph above in step. The polluted photo is baked once
 * as a per-channel remap of the true one, so every frame is a two-draw crossfade
 * that stays a pure function of scroll progress, and the counter and ΔE readout
 * always agree with the picture.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TRUE_PATCHES = [
  '#735244', '#c29682', '#627a9d', '#576c43', '#8580b1', '#67bdaa',
  '#d67e2c', '#505ba6', '#c15a73', '#5e3c6c', '#9dbc40', '#e0a32e',
  '#383d96', '#7091c4', '#64b08c', '#429867', '#f2ea6b', '#ea93bf',
  '#8bc3e4', '#f4f4f6', '#c8c9bf', '#a2a69d', '#61655c', '#1d1e1f',
];
const DIRTY = [
  [0.8, 20],  // photo R multiplier and lift at full cast
  [0.22, 34], // photo G: the cast crushes green hard
  [0.35, 92], // photo B: the cast pushes blue up
];
const PATCH_DIRTY = [
  [0.85, 30], // patch ink R remap
  [0.25, 30], // patch ink G remap
  [0.7, 60],  // patch ink B remap
];
const SWEEP_PAD = 30; // px of travel before and after the chart
const PATCH = 34; // patch size, px
const GAPX = 4; // gap between patches
const PAD = 8; // chart padding inside its black shell
const SCRUB = 0.6; // seconds the sweep lags behind the scroll
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-photo]');
const ctx = canvas.getContext('2d');
const chartHost = document.querySelector('[data-chart]');
const sweepEl = document.querySelector('[data-sweep]');
const countEl = document.querySelector('[data-count]');
const deEl = document.querySelector('[data-de]');
const statusEl = document.querySelector('[data-status]');
const fillEl = document.querySelector('[data-fill]');

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const state = { p: 0 };
const toRgb = (hex) => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];
const remap = (c, curve) => [
  c[0] * curve[0][0] + curve[0][1],
  c[1] * curve[1][0] + curve[1][1],
  c[2] * curve[2][0] + curve[2][1],
];
const TRUE = TRUE_PATCHES.map(toRgb);
const POLLUTED = TRUE.map((c) => remap(c, PATCH_DIRTY));
const css = ([r, g, b]) => `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;

const patchEls = TRUE.map((_, i) => {
  const el = document.createElement('i');
  el.style.background = css(POLLUTED[i]);
  chartHost.appendChild(el);
  return el;
});

const CHART_W = 6 * PATCH + 5 * GAPX;

// The photograph, cover-cropped once into a working canvas, plus its polluted twin.
let photoReady = false;
const trueCanvas = document.createElement('canvas');
trueCanvas.width = 520;
trueCanvas.height = 340;
const tctx = trueCanvas.getContext('2d', { willReadFrequently: true });
const dirtyCanvas = document.createElement('canvas');
dirtyCanvas.width = 520;
dirtyCanvas.height = 340;
const dctx = dirtyCanvas.getContext('2d');
const img = new Image();
img.onload = () => {
  const target = 520 / 340;
  let sw = img.width;
  let sh = img.width / target;
  let sx = 0;
  let sy = 0;
  if (sh > img.height) {
    sh = img.height;
    sw = img.height * target;
    sx = (img.width - sw) / 2;
  }
  tctx.drawImage(img, sx, sy, sw, sh, 0, 0, 520, 340);
  const data = tctx.getImageData(0, 0, 520, 340);
  const d = data.data;
  for (let i = 0; i < d.length; i += 4) {
    d[i] = Math.min(255, d[i] * DIRTY[0][0] + DIRTY[0][1]);
    d[i + 1] = Math.min(255, d[i + 1] * DIRTY[1][0] + DIRTY[1][1]);
    d[i + 2] = Math.min(255, d[i + 2] * DIRTY[2][0] + DIRTY[2][1]);
  }
  dctx.putImageData(data, 0, 0);
  photoReady = true;
  update();
};
img.src = '/assets/depth-color.jpg';

let width = 2;
let height = 2;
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

function update() {
  const p = state.p;
  // The sweep travels just past both ends of the chart; patches snap as it crosses.
  const sweepX = -SWEEP_PAD + p * (CHART_W + 2 * SWEEP_PAD);
  const colSnapped = Math.max(0, Math.min(6, Math.floor((sweepX - PAD - PATCH / 2) / (PATCH + GAPX)) + 1));
  const snapped = colSnapped * 4;
  const cast = 1 - snapped / 24;

  if (photoReady) {
    ctx.drawImage(dirtyCanvas, 0, 0, width, height);
    if (cast < 1) {
      ctx.globalAlpha = 1 - cast;
      ctx.drawImage(trueCanvas, 0, 0, width, height);
      ctx.globalAlpha = 1;
    }
  } else {
    ctx.fillStyle = '#d9d4c6';
    ctx.fillRect(0, 0, width, height);
  }

  for (let i = 0; i < TRUE.length; i++) {
    const t = i % 6 < colSnapped ? 1 : 0;
    const A = POLLUTED[i];
    const B = TRUE[i];
    patchEls[i].style.background = css([
      A[0] + (B[0] - A[0]) * t,
      A[1] + (B[1] - A[1]) * t,
      A[2] + (B[2] - A[2]) * t,
    ]);
  }

  sweepEl.style.left = `${sweepX.toFixed(1)}px`;
  sweepEl.style.opacity = p > 0.96 ? clamp01(1 - (p - 0.96) / 0.035).toFixed(2) : '1';
  countEl.textContent = `${String(snapped).padStart(2, '0')} / 24`;
  deEl.textContent = `ΔE ${(0.4 + 12.4 * cast).toFixed(1)}`;
  deEl.classList.toggle('ok', cast < 0.2);
  countEl.classList.toggle('ok', snapped === 24);
  statusEl.textContent = snapped === 24 ? 'CALIBRATED' : snapped === 0 ? 'POLLUTED' : 'SWEEPING';
  fillEl.style.transform = `scaleX(${p.toFixed(3)})`;
}

const tl = gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
});
tl.to(state, { p: 1, ease: 'none', duration: 1, onUpdate: update }, 0);
update();
