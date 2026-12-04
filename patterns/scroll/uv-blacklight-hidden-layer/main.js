/**
 * UV blacklight hidden layer. A dark poster hangs nearly black; scroll sweeps an ultraviolet
 * beam across it, and the fluorescent line art hidden in the print glows in additive neon
 * only inside the light band, fading again as the beam passes.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const BAND_WIDTH = 0.36; // beam width, as a share of viewport width
const BEAM_TRAVEL = 1.3; // beam centre travels from -15% to 115% of the width
const WAVE_AMPLITUDE = 0.05; // waveform height, as a share of viewport height
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.poster');
const canvas = document.querySelector('[data-uv]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const uv = document.createElement('canvas');
const uctx = uv.getContext('2d');
const masked = document.createElement('canvas');
const mctx = masked.getContext('2d');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let uvReady = false;
let progress = 0;

// Three-pass neon stroke: wide haze, mid glow, bright core.
function stroke3(build, color, width) {
  uctx.strokeStyle = color;
  uctx.globalAlpha = 0.16;
  uctx.lineWidth = width * 4.5;
  build();
  uctx.stroke();
  uctx.globalAlpha = 0.45;
  uctx.lineWidth = width * 2;
  build();
  uctx.stroke();
  uctx.globalAlpha = 1;
  uctx.lineWidth = width;
  build();
  uctx.stroke();
}

function buildUV() {
  uv.width = Math.round(W * DPR);
  uv.height = Math.round(H * DPR);
  uctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  uctx.clearRect(0, 0, W, H);
  uctx.lineCap = 'round';
  uctx.lineJoin = 'round';

  const R = Math.min(W, H) * 0.16;
  const rx = W * 0.62;
  const ry = H * 0.38;

  // Frequency rings around the call sign.
  stroke3(() => {
    uctx.beginPath();
    uctx.arc(rx, ry, R, 0, Math.PI * 2);
  }, '#7dffce', 2.4);
  stroke3(() => {
    uctx.beginPath();
    uctx.arc(rx, ry, R * 1.42, 0, Math.PI * 2);
  }, '#7dffce', 1.6);
  uctx.setLineDash([4, 10]);
  stroke3(() => {
    uctx.beginPath();
    uctx.arc(rx, ry, R * 1.85, 0, Math.PI * 2);
  }, '#9d7dff', 1.4);
  uctx.setLineDash([]);

  uctx.strokeStyle = '#7dffce';
  uctx.lineWidth = 1.4;
  uctx.globalAlpha = 0.8;
  uctx.beginPath();
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    uctx.moveTo(rx + Math.cos(a) * R * 1.5, ry + Math.sin(a) * R * 1.5);
    uctx.lineTo(rx + Math.cos(a) * R * 1.62, ry + Math.sin(a) * R * 1.62);
  }
  uctx.stroke();
  uctx.globalAlpha = 1;

  // Broadcast waveform.
  const baseY = H * 0.68;
  stroke3(() => {
    uctx.beginPath();
    for (let i = 0; i <= 140; i++) {
      const x = W * 0.06 + (i / 140) * W * 0.88;
      const t = i / 140;
      const y =
        baseY -
        (Math.sin(t * 22) * 0.5 + Math.sin(t * 9.2 + 1.4) * 0.35 + Math.sin(t * 41 + 2) * 0.22) *
          H *
          WAVE_AMPLITUDE;
      if (i) uctx.lineTo(x, y);
      else uctx.moveTo(x, y);
    }
  }, '#7de3ff', 2.2);

  // Hidden call sign.
  uctx.textAlign = 'center';
  uctx.font = `800 ${Math.round(Math.min(W, H) * 0.1)}px 'Mona Sans Var', 'Inter Var', sans-serif`;
  uctx.lineWidth = Math.round(Math.min(W, H) * 0.012);
  uctx.strokeStyle = '#ff7de3';
  uctx.globalAlpha = 0.25;
  uctx.strokeText('94.6 FM', rx, ry + Math.min(W, H) * 0.034);
  uctx.globalAlpha = 1;
  uctx.fillStyle = '#ff7de3';
  uctx.fillText('94.6 FM', rx, ry + Math.min(W, H) * 0.034);

  uctx.font = `500 ${Math.max(10, Math.round(H * 0.016))}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  uctx.fillStyle = '#9d7dff';
  uctx.globalAlpha = 0.9;
  uctx.fillText('HIDDEN FREQUENCIES · BROADCAST AFTER DARK · 88.1 MHZ', W * 0.5, H * 0.9);
  uctx.globalAlpha = 1;

  // Star bursts.
  uctx.strokeStyle = '#7dffce';
  uctx.lineWidth = 1.6;
  for (const [sx, sy, sr] of [
    [0.18, 0.22, 16],
    [0.88, 0.32, 12],
    [0.3, 0.82, 14],
    [0.78, 0.86, 10],
  ]) {
    uctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + 0.3;
      uctx.moveTo(W * sx, H * sy);
      uctx.lineTo(W * sx + Math.cos(a) * sr * (k % 2 ? 0.5 : 1), H * sy + Math.sin(a) * sr * (k % 2 ? 0.5 : 1));
    }
    uctx.stroke();
  }

  // Spiral squiggle.
  stroke3(() => {
    uctx.beginPath();
    for (let k = 0; k <= 120; k++) {
      const a = (k / 120) * Math.PI * 5;
      const r = (k / 120) * Math.min(W, H) * 0.07;
      const x = W * 0.16 + Math.cos(a) * r;
      const y = H * 0.34 + Math.sin(a) * r;
      if (k) uctx.lineTo(x, y);
      else uctx.moveTo(x, y);
    }
  }, '#ffd17d', 1.8);

  uvReady = true;
}

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  masked.width = canvas.width;
  masked.height = canvas.height;
  mctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildUV();
  draw(progress);
}

function draw(p) {
  progress = p;
  ctx.clearRect(0, 0, W, H);
  if (!uvReady) return;
  const bx = (-0.15 + BEAM_TRAVEL * p) * W;
  const bw = W * BAND_WIDTH * 0.5;

  // The violet wash of the lamp itself.
  const wash = ctx.createLinearGradient(bx - bw, 0, bx + bw, 0);
  wash.addColorStop(0, 'rgba(124, 77, 255, 0)');
  wash.addColorStop(0.32, 'rgba(124, 77, 255, 0.14)');
  wash.addColorStop(0.5, 'rgba(158, 108, 255, 0.22)');
  wash.addColorStop(0.68, 'rgba(124, 77, 255, 0.14)');
  wash.addColorStop(1, 'rgba(124, 77, 255, 0)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, W, H);

  // The hidden layer, masked to the band and added to the poster.
  mctx.globalCompositeOperation = 'source-over';
  mctx.clearRect(0, 0, W, H);
  mctx.drawImage(uv, 0, 0, W, H);
  mctx.globalCompositeOperation = 'destination-in';
  const band = mctx.createLinearGradient(bx - bw, 0, bx + bw, 0);
  band.addColorStop(0, 'rgba(255, 255, 255, 0)');
  band.addColorStop(0.22, 'rgba(255, 255, 255, 0.14)');
  band.addColorStop(0.4, 'rgba(255, 255, 255, 0.6)');
  band.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
  band.addColorStop(0.6, 'rgba(255, 255, 255, 0.6)');
  band.addColorStop(0.78, 'rgba(255, 255, 255, 0.14)');
  band.addColorStop(1, 'rgba(255, 255, 255, 0)');
  mctx.fillStyle = band;
  mctx.fillRect(bx - bw, 0, bw * 2, H);
  mctx.globalCompositeOperation = 'source-over';

  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(masked, 0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over';

  readout.textContent = `${String(Math.round(p * 100)).padStart(3, '0')} %`;
  gsap.set(fill, { scaleX: p });
}

document.fonts.ready.then(layout);

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    draw(self.progress);
  },
});

window.addEventListener('resize', layout);
