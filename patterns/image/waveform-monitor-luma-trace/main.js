/**
 * Broadcast waveform monitor beside a photograph.
 *
 * Every sampled pixel of the plate is plotted as a phosphor dot whose height is its luma, so
 * the trace reads like a mountain range of the image's tonality. Scroll lifts gamma: the plate
 * grades from crushed to rich while the black forest of trace redraws into a full-scale
 * mountain. The trace is a pure function of gamma, so it redraws cleanly at every stop.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the grade lags behind the scroll
const GAMMA_MIN = 0.42; // gamma at the top of the page (crushed)
const GAMMA_MAX = 1.6; // gamma at the end of the scroll (rich)
const SAMPLE_W = 96; // trace sampling grid width
const SAMPLE_H = 60; // trace sampling grid height
const DOT_ALPHA = 0.055; // per-dot phosphor brightness
// ---------------------------------------------------------------------------------------------

const plate = document.querySelector('[data-plate]');
const scope = document.querySelector('[data-scope]');
const gammaOut = document.querySelector('[data-gamma]');
const highsOut = document.querySelector('[data-highs]');
const statusOut = document.querySelector('[data-status]');
const ctx = scope.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let sw = 1;
let sh = 1;
function sizeScope() {
  sw = Math.max(1, scope.clientWidth);
  sh = Math.max(1, scope.clientHeight);
  scope.width = Math.round(sw * DPR);
  scope.height = Math.round(sh * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
sizeScope();
window.addEventListener('resize', () => {
  sizeScope();
  draw(state.gamma);
});

// Sample the plate once into a luma field.
let luma = null;
const sample = document.createElement('canvas');
sample.width = SAMPLE_W;
sample.height = SAMPLE_H;
const image = new Image();
image.onload = () => {
  const sctx = sample.getContext('2d', { willReadFrequently: true });
  const ar = image.width / image.height;
  let dw = SAMPLE_W;
  let dh = SAMPLE_W / ar;
  if (dh < SAMPLE_H) {
    dh = SAMPLE_H;
    dw = SAMPLE_H * ar;
  }
  sctx.drawImage(image, (SAMPLE_W - dw) / 2, (SAMPLE_H - dh) / 2, dw, dh);
  const data = sctx.getImageData(0, 0, SAMPLE_W, SAMPLE_H).data;
  luma = new Float32Array(SAMPLE_W * SAMPLE_H);
  for (let i = 0, p = 0; i < luma.length; i++, p += 4) {
    luma[i] = (0.2126 * data[p] + 0.7152 * data[p + 1] + 0.0722 * data[p + 2]) / 255;
  }
  draw(state.gamma);
};
image.src = '/assets/abstract-05.jpg';

function draw(gamma) {
  const w = sw;
  const h = sh;
  ctx.clearRect(0, 0, w, h);
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#081711');
  bg.addColorStop(1, '#050f0b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const padX = 14;
  const padTop = 16;
  const padBot = 26;
  const top = padTop;
  const bot = h - padBot;
  const span = bot - top;
  const plotW = w - padX * 2 - 22;
  ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
  for (let ire = 0; ire <= 100; ire += 25) {
    const y = Math.round(bot - (ire / 100) * span) + 0.5;
    ctx.strokeStyle = ire % 50 === 0 ? 'rgba(120, 255, 170, 0.2)' : 'rgba(120, 255, 170, 0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX, y);
    ctx.lineTo(padX + plotW, y);
    ctx.stroke();
    ctx.fillStyle = 'rgba(125, 223, 164, 0.75)';
    ctx.fillText(String(ire), padX + plotW + 6, y + 3);
  }
  ctx.fillStyle = 'rgba(125, 223, 164, 0.55)';
  ctx.fillText('IRE', padX, top - 4);

  if (!luma) return;
  const inv = 1 / gamma;
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = `rgba(96, 255, 148, ${DOT_ALPHA})`;
  for (let sy = 0; sy < SAMPLE_H; sy++) {
    for (let sx = 0; sx < SAMPLE_W; sx++) {
      const v = Math.pow(luma[sy * SAMPLE_W + sx], inv);
      const px = padX + (sx / (SAMPLE_W - 1)) * plotW;
      const py = bot - v * span;
      ctx.fillRect(px - 1, py - 1, 2, 2);
    }
  }
  ctx.globalCompositeOperation = 'source-over';
}

// Gamma lives on a plain object so the scrubbed tween can drive it; everything else is a
// pure function of it.
const state = { gamma: GAMMA_MIN };
function apply() {
  const p = (state.gamma - GAMMA_MIN) / (GAMMA_MAX - GAMMA_MIN);
  plate.style.filter =
    `contrast(${(1.52 - 0.5 * p).toFixed(3)}) brightness(${(0.62 + 0.46 * p).toFixed(3)}) ` +
    `saturate(${(0.82 + 0.33 * p).toFixed(3)})`;
  gammaOut.textContent = state.gamma.toFixed(2);
  statusOut.textContent = p < 0.34 ? 'CRUSHED' : p < 0.72 ? 'LIFTING' : 'FULL SCALE';
  if (luma) {
    const inv = 1 / state.gamma;
    let high = 0;
    for (let i = 0; i < luma.length; i++) {
      const v = Math.pow(luma[i], inv);
      if (v > high) high = v;
    }
    highsOut.textContent = `${String(Math.round(high * 100)).padStart(3, '0')} IRE`;
  }
  draw(state.gamma);
}
apply();

const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
timeline.to(state, { gamma: GAMMA_MAX, onUpdate: apply }, 0);
