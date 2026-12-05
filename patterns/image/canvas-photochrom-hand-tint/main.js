/**
 * Photochrom hand-tint. The photograph is read as six luminance plates; as the page
 * scrolls, each litho ink plate is laid over the greyscale print in sequence, drifting a
 * few pixels off-register before snapping into place, like a hand-coloured postcard
 * coming to life.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_URL = '/assets/abstract-05.jpg';
const INKS = [
  { at: 0.9, rgb: [203, 233, 219] }, // sky aquatint
  { at: 0.72, rgb: [238, 219, 176] }, // sand cream
  { at: 0.56, rgb: [224, 165, 142] }, // dune blush
  { at: 0.42, rgb: [209, 146, 84] }, // ochre
  { at: 0.27, rgb: [148, 87, 56] }, // sienna
  { at: 0.13, rgb: [74, 49, 38] }, // umber
];
const SOFT = 0.09; // width of each ink's luminance band
const FIRST_AT = 0.04; // scroll progress where the first plate starts laying
const PITCH = 0.115; // scroll distance between plate starts
const LAY_LEN = 0.26; // scroll distance one plate takes to lay
const MISREGISTER = 9; // px a plate drifts while it is being laid
// ---------------------------------------------------------------------------------------------

const box = document.querySelector('[data-box]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chips = [...document.querySelectorAll('[data-ink]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let grayLayer = null;
let inkLayers = [];
let lastProgress = 0;

const smooth = (t) => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};
const revealOf = (i, p) => smooth((p - (FIRST_AT + i * PITCH)) / LAY_LEN);

function coverDraw(target, img) {
  const s = Math.max(target.width / img.width, target.height / img.height);
  const w = img.width * s;
  const h = img.height * s;
  target.getContext('2d').drawImage(img, (target.width - w) / 2, (target.height - h) / 2, w, h);
}

function layerFrom(data, fn) {
  const layer = document.createElement('canvas');
  layer.width = W;
  layer.height = H;
  const lctx = layer.getContext('2d');
  const out = lctx.createImageData(W, H);
  const o = out.data;
  for (let p = 0; p < data.length; p += 4) {
    const lum = 0.2126 * data[p] + 0.7152 * data[p + 1] + 0.0722 * data[p + 2];
    const rgb = fn(lum);
    o[p] = Math.max(0, Math.min(255, rgb[0]));
    o[p + 1] = Math.max(0, Math.min(255, rgb[1]));
    o[p + 2] = Math.max(0, Math.min(255, rgb[2]));
    o[p + 3] = 255;
  }
  lctx.putImageData(out, 0, 0);
  return layer;
}

function build() {
  W = Math.max(2, Math.round(box.clientWidth * DPR));
  H = Math.max(2, Math.round(box.clientHeight * DPR));
  canvas.width = W;
  canvas.height = H;
  const src = document.createElement('canvas');
  src.width = W;
  src.height = H;
  coverDraw(src, imgEl);
  const data = src.getContext('2d').getImageData(0, 0, W, H).data;
  grayLayer = layerFrom(data, (lum) => [lum, lum, lum]);
  inkLayers = INKS.map((ink) => {
    const tintLum = (0.2126 * ink.rgb[0] + 0.7152 * ink.rgb[1] + 0.0722 * ink.rgb[2]) / 255;
    const ratio = ink.rgb.map((c) => c / 255 / tintLum);
    return layerFrom(data, (lum) => {
      const w = Math.exp(-(((lum / 255 - ink.at) / SOFT) ** 2));
      return [
        255 * (1 + (ratio[0] - 1) * w),
        255 * (1 + (ratio[1] - 1) * w),
        255 * (1 + (ratio[2] - 1) * w),
      ];
    });
  });
  draw(lastProgress);
}

function draw(p) {
  lastProgress = p;
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#f6efdf';
  ctx.fillRect(0, 0, W, H);
  if (!grayLayer) return;
  ctx.globalCompositeOperation = 'multiply';
  ctx.drawImage(grayLayer, 0, 0);
  inkLayers.forEach((layer, i) => {
    const r = revealOf(i, p);
    if (r <= 0.002) return;
    const off = (1 - r) * MISREGISTER * DPR;
    ctx.globalAlpha = r;
    ctx.drawImage(layer, (i % 2 ? 1 : -1) * off, ((i % 3) - 1) * off * 0.55);
  });
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  let laid = 0;
  INKS.forEach((ink, i) => {
    const r = revealOf(i, p);
    if (r > 0.55) laid++;
    chips[i].style.opacity = (0.22 + 0.78 * r).toFixed(3);
    chips[i].style.transform = `translateY(${((1 - r) * 8).toFixed(2)}px)`;
  });
  readout.textContent = `${String(laid).padStart(2, '0')} / ${String(INKS.length).padStart(2, '0')} inks`;
  fill.style.transform = `scaleX(${p.toFixed(4)})`;
}

const imgEl = new Image();
imgEl.onload = () => build();
imgEl.src = IMAGE_URL;

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    draw(self.progress);
  },
});

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (imgEl.complete) build();
  }, 180);
});
