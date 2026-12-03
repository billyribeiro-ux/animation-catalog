/**
 * Luma Ink Bleed Reveal: precomputes an organic multi-octave luma absorption field from a
 * noise texture and source portrait on an offscreen 2D canvas, blooming the ink mask outward
 * from the center on scroll with a dark capillary ink-wash rim.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const PORTRAIT_SRC = '/assets/sequence/frame-012.jpg';
const NOISE_SRC = '/assets/noise.png';
const PROC_W = 420; // offscreen luma processing width (kept modest for smooth software canvas)
const PROC_H = 280; // offscreen luma processing height
const SCRUB = 0.65; // scroll scrub lag in seconds
const START_BLOOM = 0.16; // initial ink seed radius at scroll 0
const FEATHER = 0.085; // softness of the capillary bleed frontier
const NOISE_WEIGHT = 0.42; // organic irregularity along the ink wash boundary
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-frame]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const bloomEl = document.querySelector('[data-bloom]');
const stateEl = document.querySelector('[data-state]');

const procCanvas = document.createElement('canvas');
procCanvas.width = PROC_W;
procCanvas.height = PROC_H;
const procCtx = procCanvas.getContext('2d');

const paperRgb = [235, 228, 214];
const inkEdgeRgb = [24, 34, 40];

let ready = false;
let srcData = null;
let outImage = null;
let field = null;

const state = { progress: 0 };

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function drawCover(targetCtx, img, w, h) {
  const imgAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
  const dstAspect = w / Math.max(1, h);
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (imgAspect > dstAspect) {
    sw = img.naturalHeight * dstAspect;
    sx = (img.naturalWidth - sw) * 0.5;
  } else {
    sh = img.naturalWidth / dstAspect;
    sy = (img.naturalHeight - sh) * 0.5;
  }
  targetCtx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
}

function buildField(portraitImg, noiseImg) {
  // Sample cover-fitted high-contrast portrait pixels.
  drawCover(procCtx, portraitImg, PROC_W, PROC_H);
  const pImg = procCtx.getImageData(0, 0, PROC_W, PROC_H);
  srcData = pImg.data;
  outImage = procCtx.createImageData(PROC_W, PROC_H);

  // Sample two octaves of the noise texture for fibrous organic ink tendrils.
  const nCanvas = document.createElement('canvas');
  nCanvas.width = PROC_W;
  nCanvas.height = PROC_H;
  const nCtx = nCanvas.getContext('2d');
  nCtx.drawImage(noiseImg, 0, 0, PROC_W, PROC_H);
  const n1 = nCtx.getImageData(0, 0, PROC_W, PROC_H).data;

  const total = PROC_W * PROC_H;
  field = new Float32Array(total);
  const aspect = PROC_W / PROC_H;

  for (let y = 0; y < PROC_H; y++) {
    const ny = (y / (PROC_H - 1)) * 2 - 1;
    for (let x = 0; x < PROC_W; x++) {
      const nx = ((x / (PROC_W - 1)) * 2 - 1) * (aspect * 0.72);
      const idx = y * PROC_W + x;
      const p4 = idx * 4;

      const radial = Math.hypot(nx, ny) * 0.72;
      const coarse = n1[p4] / 255;

      // Second higher-frequency octave via wrapped index offset.
      const sx2 = (x * 2 + 73) % PROC_W;
      const sy2 = (y * 2 + 41) % PROC_H;
      const fine = n1[(sy2 * PROC_W + sx2) * 4] / 255;

      // Subtle paper fiber & portrait contrast bias makes shadows soak slightly faster.
      const luma = (srcData[p4] * 0.299 + srcData[p4 + 1] * 0.587 + srcData[p4 + 2] * 0.114) / 255;
      const organic = coarse * 0.68 + fine * 0.32;

      field[idx] = radial + (organic - 0.5) * NOISE_WEIGHT + (luma - 0.5) * 0.08;
    }
  }
  ready = true;
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const w = Math.max(1, frame.clientWidth);
  const h = Math.max(1, frame.clientHeight);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  render();
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function render() {
  const w = Math.max(1, frame.clientWidth);
  const h = Math.max(1, frame.clientHeight);
  ctx.fillStyle = '#ebe4d6';
  ctx.fillRect(0, 0, w, h);

  const p = Math.max(0, Math.min(1, state.progress));
  const threshold = START_BLOOM + p * 1.16;

  bloomEl.textContent = `${String(Math.round((START_BLOOM + p * (1 - START_BLOOM)) * 100)).padStart(3, '0')}%`;
  stateEl.textContent = p < 0.2 ? 'SEEDING' : p < 0.88 ? 'BLEEDING' : 'UNVEILED';

  if (!ready) return;

  const out = outImage.data;
  const total = PROC_W * PROC_H;
  const edgeWidth = FEATHER * 1.35;

  for (let i = 0; i < total; i++) {
    const p4 = i * 4;
    const d = threshold - field[i];

    if (d <= -FEATHER) {
      out[p4] = paperRgb[0];
      out[p4 + 1] = paperRgb[1];
      out[p4 + 2] = paperRgb[2];
      out[p4 + 3] = 255;
      continue;
    }

    const mask = smoothstep(-FEATHER, FEATHER, d);
    // Dark capillary ink rim sits right along the moving moisture frontier.
    const rim = (1 - smoothstep(0, edgeWidth, Math.abs(d))) * (1 - p * 0.72) * 0.62;

    // Slight high-contrast chiaroscuro grade on the revealed portrait.
    const sr = Math.min(255, Math.max(0, (srcData[p4] - 128) * 1.18 + 132));
    const sg = Math.min(255, Math.max(0, (srcData[p4 + 1] - 128) * 1.18 + 130));
    const sb = Math.min(255, Math.max(0, (srcData[p4 + 2] - 128) * 1.18 + 126));

    let r = paperRgb[0] + (sr - paperRgb[0]) * mask;
    let g = paperRgb[1] + (sg - paperRgb[1]) * mask;
    let b = paperRgb[2] + (sb - paperRgb[2]) * mask;

    if (rim > 0.005) {
      r = r + (inkEdgeRgb[0] - r) * rim;
      g = g + (inkEdgeRgb[1] - g) * rim;
      b = b + (inkEdgeRgb[2] - b) * rim;
    }

    out[p4] = r;
    out[p4 + 1] = g;
    out[p4 + 2] = b;
    out[p4 + 3] = 255;
  }

  procCtx.putImageData(outImage, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(procCanvas, 0, 0, w, h);
}

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate: render,
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1, onUpdate: render }, 0);

Promise.all([loadImage(PORTRAIT_SRC), loadImage(NOISE_SRC)]).then(([portrait, noise]) => {
  buildField(portrait, noise);
  resize();
});

resize();
new ResizeObserver(resize).observe(frame);
