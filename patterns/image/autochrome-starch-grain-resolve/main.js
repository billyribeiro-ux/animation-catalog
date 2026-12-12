/**
 * Autochrome starch-grain resolve.
 *
 * The plate is a grid of dyed starch grains sampled from a painted scene. A scrubbed
 * ScrollTrigger drives the screen alignment from 0 to 1: at first every grain shows only its
 * grey luminance under a milky veil, then the grains catch one by one along a diagonal
 * shimmer — each brightening for a moment as it flips from grey to colour — until the plate
 * rests as a warm pointillist autochrome under a vignette. A gentle twinkle keeps the
 * shimmer stage alive for as long as it is on screen.
 */

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const CELL = 6;          // px between starch grains on the plate
const GRAIN_MIN = 1.8;   // smallest grain, px
const GRAIN_MAX = 3.0;   // largest grain, px
const VEIL = 0.52;       // milky veil strength at alignment 0
const REVEAL_W = 0.17;   // width of the shimmer band each grain passes through
const SWEEP_SHARE = 0.58; // how much of each grain's moment is the diagonal sweep vs chance
const TWINKLE = 2.4;     // speed of the shimmer twinkle, rad/s at the mid band
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const pctEl = document.querySelector('[data-pct]');
const fillEl = document.querySelector('[data-fill]');
const steps = [...document.querySelectorAll('[data-step]')];
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const sstep = (x) => {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
};

// The scene the plate photographed: a poppy meadow at golden hour, painted once.
const SCENE_W = 480;
const SCENE_H = 420;
const scene = document.createElement('canvas');
scene.width = SCENE_W;
scene.height = SCENE_H;
(function paintScene() {
  const g = scene.getContext('2d');
  const w = SCENE_W;
  const h = SCENE_H;
  const sky = g.createLinearGradient(0, 0, 0, h * 0.62);
  sky.addColorStop(0, '#f6e9cd');
  sky.addColorStop(0.6, '#f0d098');
  sky.addColorStop(1, '#e8bc72');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h * 0.62);
  const halo = g.createRadialGradient(w * 0.63, h * 0.24, 4, w * 0.63, h * 0.24, 150);
  halo.addColorStop(0, 'rgba(255, 252, 230, 1)');
  halo.addColorStop(0.4, 'rgba(255, 236, 190, 0.6)');
  halo.addColorStop(1, 'rgba(255, 224, 170, 0)');
  g.fillStyle = halo;
  g.fillRect(0, 0, w, h * 0.62);
  g.fillStyle = '#c4a98e';
  g.beginPath();
  g.moveTo(0, h * 0.42);
  g.quadraticCurveTo(w * 0.25, h * 0.34, w * 0.5, h * 0.43);
  g.quadraticCurveTo(w * 0.75, h * 0.52, w, h * 0.44);
  g.lineTo(w, h * 0.62);
  g.lineTo(0, h * 0.62);
  g.closePath();
  g.fill();
  const mid = g.createLinearGradient(0, h * 0.5, 0, h * 0.8);
  mid.addColorStop(0, '#d4ad5e');
  mid.addColorStop(1, '#a5822f');
  g.fillStyle = mid;
  g.beginPath();
  g.moveTo(0, h * 0.58);
  g.quadraticCurveTo(w * 0.4, h * 0.5, w * 0.8, h * 0.6);
  g.quadraticCurveTo(w, h * 0.65, w, h * 0.7);
  g.lineTo(w, h);
  g.lineTo(0, h);
  g.closePath();
  g.fill();
  const rand = mulberry32(11);
  g.fillStyle = '#5a5a26';
  for (let i = 0; i < 26; i++) {
    const tx = rand() * w;
    const ty = h * (0.52 + rand() * 0.07);
    const tr = 6 + rand() * 13;
    g.beginPath();
    g.arc(tx, ty, tr, 0, TAU);
    g.fill();
  }
  const near = g.createLinearGradient(0, h * 0.72, 0, h);
  near.addColorStop(0, '#6d7d2e');
  near.addColorStop(1, '#42511a');
  g.fillStyle = near;
  g.beginPath();
  g.moveTo(0, h * 0.76);
  g.quadraticCurveTo(w * 0.3, h * 0.7, w * 0.62, h * 0.8);
  g.quadraticCurveTo(w * 0.85, h * 0.86, w, h * 0.82);
  g.lineTo(w, h);
  g.lineTo(0, h);
  g.closePath();
  g.fill();
  for (let i = 0; i < 170; i++) {
    const px = rand() * w;
    const py = h * (0.78 + rand() * 0.2);
    const pr = 2.2 + rand() * 2.4;
    g.fillStyle = rand() < 0.62 ? (rand() < 0.5 ? '#d84f24' : '#e86a38') : '#e8dfc8';
    g.beginPath();
    g.arc(px, py, pr, 0, TAU);
    g.fill();
  }
  g.strokeStyle = 'rgba(226, 211, 168, 0.85)';
  g.lineWidth = 9;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(w * 0.16, h);
  g.quadraticCurveTo(w * 0.4, h * 0.8, w * 0.56, h * 0.72);
  g.stroke();
})();

const sceneData = scene.getContext('2d').getImageData(0, 0, SCENE_W, SCENE_H).data;

let W = 1;
let H = 1;
const plate = { x: 0, y: 0, w: 0, h: 0 };
let grainN = 0;
let gx, gy, gs, gr, gg, gb, gl, gti, gph, gsp;

function buildGrains() {
  const nx = Math.max(1, Math.ceil(plate.w / CELL));
  const ny = Math.max(1, Math.ceil(plate.h / CELL));
  grainN = nx * ny;
  gx = new Float32Array(grainN);
  gy = new Float32Array(grainN);
  gs = new Float32Array(grainN);
  gr = new Float32Array(grainN);
  gg = new Float32Array(grainN);
  gb = new Float32Array(grainN);
  gl = new Float32Array(grainN);
  gti = new Float32Array(grainN);
  gph = new Float32Array(grainN);
  gsp = new Float32Array(grainN);
  const rand = mulberry32(20261);
  for (let iy = 0; iy < ny; iy++) {
    for (let ix = 0; ix < nx; ix++) {
      const i = iy * nx + ix;
      const fx = Math.min(0.999, Math.max(0, (ix + 0.5 + (rand() - 0.5) * 0.9) / nx));
      const fy = Math.min(0.999, Math.max(0, (iy + 0.5 + (rand() - 0.5) * 0.9) / ny));
      gx[i] = plate.x + fx * plate.w;
      gy[i] = plate.y + fy * plate.h;
      gs[i] = GRAIN_MIN + rand() * (GRAIN_MAX - GRAIN_MIN);
      const sx = Math.min(SCENE_W - 1, Math.floor(fx * SCENE_W));
      const sy = Math.min(SCENE_H - 1, Math.floor(fy * SCENE_H));
      const k = (sy * SCENE_W + sx) * 4;
      // Pastel lift: pull every sampled colour slightly toward warm white, like a plate held to light.
      gr[i] = sceneData[k] * 0.9 + 205 * 0.1;
      gg[i] = sceneData[k + 1] * 0.9 + 198 * 0.1;
      gb[i] = sceneData[k + 2] * 0.9 + 172 * 0.1;
      gl[i] = (0.2126 * gr[i] + 0.7152 * gg[i] + 0.0722 * gb[i]) / 255;
      const diag = 0.58 * fx + 0.42 * (1 - fy);
      const mixv = SWEEP_SHARE * diag + (1 - SWEEP_SHARE) * rand();
      gti[i] = 0.04 + 0.76 * mixv;
      gph[i] = rand() * TAU;
      gsp[i] = TWINKLE * (0.6 + rand() * 1.2);
    }
  }
}

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  plate.x = Math.round(W * 0.485);
  plate.w = Math.round(W * 0.475);
  plate.y = Math.round(H * 0.075);
  plate.h = Math.round(H * 0.85);
  buildGrains();
}

function draw(P, t) {
  ctx.fillStyle = '#f3efe4';
  ctx.fillRect(0, 0, W, H);

  // Drop shadow and plate backing, lifting from grey card to dense warm glass.
  ctx.fillStyle = 'rgba(74, 62, 38, 0.14)';
  ctx.beginPath();
  ctx.roundRect(plate.x + 5, plate.y + 7, plate.w, plate.h, 8);
  ctx.fill();
  const backMix = sstep((P - 0.22) / 0.55);
  const br = 128 + (40 - 128) * backMix;
  const bgc = 123 + (32 - 123) * backMix;
  const bb = 112 + (22 - 112) * backMix;
  ctx.fillStyle = `rgb(${br | 0},${bgc | 0},${bb | 0})`;
  ctx.beginPath();
  ctx.roundRect(plate.x, plate.y, plate.w, plate.h, 8);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(plate.x, plate.y, plate.w, plate.h, 8);
  ctx.clip();

  const veil = VEIL * (1 - sstep((P - 0.1) / 0.5)) + 0.045;
  for (let i = 0; i < grainN; i++) {
    const u = (P - gti[i]) / REVEAL_W;
    let rev = u < 0 ? 0 : u > 1 ? 1 : u;
    rev = rev * rev * (3 - 2 * rev);
    const mid = Math.exp(-2.4 * u * u);
    const tw = 0.5 + 0.5 * Math.sin(t * gsp[i] + gph[i]);
    const v = 0.72 + 0.34 * rev + mid * (0.55 * tw + 0.25) + tw * 0.14 * mid;
    const grey = 30 + gl[i] * 215;
    const cr = Math.min(255, (grey + (gr[i] - grey) * rev) * v);
    const cg = Math.min(255, (grey + (gg[i] - grey) * rev) * v);
    const cb = Math.min(255, (grey + (gb[i] - grey) * rev) * v);
    ctx.fillStyle = `rgb(${cr | 0},${cg | 0},${cb | 0})`;
    const hs = gs[i] / 2;
    ctx.fillRect(gx[i] - hs, gy[i] - hs, gs[i], gs[i]);
  }

  ctx.fillStyle = `rgba(214, 208, 195, ${veil})`;
  ctx.fillRect(plate.x, plate.y, plate.w, plate.h);

  const streak = ctx.createLinearGradient(plate.x + plate.w * 0.08, plate.y, plate.x + plate.w * 0.5, plate.y + plate.h);
  streak.addColorStop(0, 'rgba(255, 255, 255, 0.07)');
  streak.addColorStop(0.5, 'rgba(255, 255, 255, 0.02)');
  streak.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = streak;
  ctx.fillRect(plate.x, plate.y, plate.w, plate.h);

  const vig = ctx.createRadialGradient(
    plate.x + plate.w / 2, plate.y + plate.h / 2, Math.min(plate.w, plate.h) * 0.4,
    plate.x + plate.w / 2, plate.y + plate.h / 2, Math.hypot(plate.w, plate.h) * 0.6
  );
  vig.addColorStop(0, 'rgba(30, 22, 12, 0)');
  vig.addColorStop(1, `rgba(30, 22, 12, ${0.28 + 0.44 * P})`);
  ctx.fillStyle = vig;
  ctx.fillRect(plate.x, plate.y, plate.w, plate.h);
  ctx.restore();

  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#b3ab97';
  ctx.beginPath();
  ctx.roundRect(plate.x + 0.75, plate.y + 0.75, plate.w - 1.5, plate.h - 1.5, 7);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(90, 80, 60, 0.35)';
  ctx.beginPath();
  ctx.roundRect(plate.x + 9, plate.y + 9, plate.w - 18, plate.h - 18, 4);
  ctx.stroke();

  ctx.font = `500 11px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#8d8570';
  ctx.fillText('PLATE No. 3 · POTATO-STARCH SCREEN, DYED AND PRESSED', plate.x, plate.y - 14);
}

const state = { p: 0 };

gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: 0.5,
    onUpdate(self) {
      const p = self.progress;
      const idx = p < 0.3 ? 0 : p < 0.68 ? 1 : 2;
      steps.forEach((li, i) => li.classList.toggle('active', i === idx));
    },
  },
}).to(state, { p: 1, ease: 'none', duration: 1 }, 0);

function frame(nowMs) {
  const t = nowMs / 1000;
  const p = state.p;
  draw(p, t);
  pctEl.textContent = String(Math.round(p * 100)).padStart(3, '0');
  fillEl.style.transform = `scaleX(${p})`;
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(stage);
layout();
draw(0, 0);
requestAnimationFrame(frame);
