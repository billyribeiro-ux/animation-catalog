/**
 * Luma wipe cloud dissolve: precomputes a smooth multi-octave procedural cloud-noise field on
 * an offscreen mask canvas and composites two curated photographs through a soft threshold
 * wipe driven by ScrollTrigger.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the cloud dissolve lags behind scroll
const FEATHER = 0.16; // softness width of the luma matte transition edge
const CLOUD_SCALE = 4.2; // base frequency of the procedural cloud noise
const OCTAVES = 4; // number of fractional Brownian motion octaves
const MASK_W = 280; // offscreen luma matte resolution (scaled smoothly onto main canvas)
const MASK_H = 168;
// ---------------------------------------------------------------------------------------------

const box = document.querySelector('[data-box]');
const mainCanvas = document.querySelector('[data-canvas]');
const matteCanvas = document.querySelector('[data-matte]');
const pctEl = document.querySelector('[data-pct]');
const labelEl = document.querySelector('[data-label]');
const fillEl = document.querySelector('[data-fill]');

const mainCtx = mainCanvas.getContext('2d');
const matteCtx = matteCanvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Offscreen canvases for the alpha mask and masked Plate B layer.
const maskCanvas = document.createElement('canvas');
maskCanvas.width = MASK_W;
maskCanvas.height = MASK_H;
const maskCtx = maskCanvas.getContext('2d');
const maskImgData = maskCtx.createImageData(MASK_W, MASK_H);

const compCanvas = document.createElement('canvas');
const compCtx = compCanvas.getContext('2d');

// Build procedural value-noise cloud field once at startup.
function hash2(ix, iy) {
  const s = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

const cloudField = new Float32Array(MASK_W * MASK_H);
let minV = 1e9;
let maxV = -1e9;
for (let y = 0; y < MASK_H; y++) {
  for (let x = 0; x < MASK_W; x++) {
    const nx = (x / MASK_W) * CLOUD_SCALE;
    const ny = (y / MASK_H) * CLOUD_SCALE * (MASK_H / MASK_W);
    let sum = 0;
    let amp = 0.55;
    let freq = 1;
    for (let o = 0; o < OCTAVES; o++) {
      sum += valueNoise(nx * freq + o * 13.7, ny * freq + o * 7.3) * amp;
      freq *= 2.05;
      amp *= 0.5;
    }
    // Slight diagonal bias so clouds billow gracefully across the frame.
    const val = sum + (x / MASK_W) * 0.18 + (y / MASK_H) * 0.08;
    cloudField[y * MASK_W + x] = val;
    if (val < minV) minV = val;
    if (val > maxV) maxV = val;
  }
}
const invRange = 1 / Math.max(0.0001, maxV - minV);
for (let i = 0; i < cloudField.length; i++) {
  cloudField[i] = (cloudField[i] - minV) * invRange;
}

let width = 1;
let height = 1;
let loadedCount = 0;

const imgA = new Image();
const imgB = new Image();
const onImgLoad = () => {
  loadedCount++;
  if (loadedCount >= 2) render();
};
imgA.onload = onImgLoad;
imgB.onload = onImgLoad;
imgA.src = '/assets/abstract-01.jpg';
imgB.src = '/assets/abstract-08.jpg';

const state = { progress: 0 };

function drawCover(ctx, img, w, h) {
  const imgAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
  const boxAspect = w / Math.max(1, h);
  let dw = w;
  let dh = h;
  if (boxAspect > imgAspect) {
    dh = w / imgAspect;
  } else {
    dw = h * imgAspect;
  }
  ctx.drawImage(img, (w - dw) * 0.5, (h - dh) * 0.5, dw, dh);
}

function resize() {
  width = Math.max(1, box.clientWidth);
  height = Math.max(1, box.clientHeight);
  const cw = Math.round(width * DPR);
  const ch = Math.round(height * DPR);
  mainCanvas.width = cw;
  mainCanvas.height = ch;
  compCanvas.width = cw;
  compCanvas.height = ch;
  mainCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
  compCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
  render();
}

function render() {
  const p = state.progress;
  // Map threshold from 1 + FEATHER down to -FEATHER so p=0 is pure A and p=1 is pure B.
  const threshold = (1 + FEATHER) * (1 - p) - FEATHER * p;
  const data = maskImgData.data;

  for (let i = 0; i < cloudField.length; i++) {
    const t = Math.max(0, Math.min(1, (cloudField[i] - (threshold - FEATHER)) / (FEATHER * 2)));
    const smooth = t * t * (3 - 2 * t);
    const byte = Math.round(smooth * 255);
    const idx = i * 4;
    data[idx] = byte;
    data[idx + 1] = byte;
    data[idx + 2] = byte;
    data[idx + 3] = byte;
  }
  maskCtx.putImageData(maskImgData, 0, 0);

  // Update small luma matte preview inset.
  matteCtx.fillStyle = '#141311';
  matteCtx.fillRect(0, 0, matteCanvas.width, matteCanvas.height);
  matteCtx.drawImage(maskCanvas, 0, 0, matteCanvas.width, matteCanvas.height);

  if (loadedCount >= 2) {
    mainCtx.clearRect(0, 0, width, height);
    drawCover(mainCtx, imgA, width, height);

    if (p > 0.001) {
      compCtx.clearRect(0, 0, width, height);
      compCtx.globalCompositeOperation = 'source-over';
      drawCover(compCtx, imgB, width, height);
      compCtx.globalCompositeOperation = 'destination-in';
      compCtx.imageSmoothingEnabled = true;
      compCtx.drawImage(maskCanvas, 0, 0, width, height);
      compCtx.globalCompositeOperation = 'source-over';
      mainCtx.drawImage(compCanvas, 0, 0, width, height);
    }
  }

  pctEl.textContent = p.toFixed(2);
  fillEl.style.transform = `scaleX(${p.toFixed(4)})`;
  labelEl.textContent = p < 0.15 ? 'PLATE A' : p > 0.85 ? 'PLATE B' : 'DISSOLVE';
}

resize();
new ResizeObserver(resize).observe(box);

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(state, {
  progress: 1,
  ease: 'none',
  onUpdate: render,
}, 0);
