/**
 * Pixelate dissolve swap: snapshots both views onto compact offscreen buffers, downsamples
 * the outgoing scene into coarse mosaic blocks, crossfades palettes block-by-block at peak
 * coarseness, and resolves sharply back into the incoming view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.25; // total seconds for pixelate-down, palette crossfade and resolve-up
const MAX_BLOCK = 46; // coarsest mosaic block size in CSS pixels at transition midpoint
const BUFFER_WIDTH = 640; // internal canvas width scaled crisply to viewport
const DISSOLVE_SPREAD = 0.24; // staggered threshold spread for per-block palette crossfade
// ---------------------------------------------------------------------------------------------

const scenes = [...document.querySelectorAll('[data-scene]')];
const imgs = [...document.querySelectorAll('[data-img]')];
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d', { alpha: false });
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');
const readout = document.querySelector('[data-readout]');

const SCENE_SPECS = [
  {
    bg0: '#080d1a',
    bg1: '#10203a',
    accent: '#4ce0d2',
    ink: '#eaf4f8',
    kicker: 'SYNTH BANK 01 · COLD HARMONICS',
    title: ['MODULAR', 'SIGNAL'],
    sub: '24-BIT / 96KHZ · FM-04 CORE',
  },
  {
    bg0: '#1b0e08',
    bg1: '#3d190c',
    accent: '#ff7c43',
    ink: '#fbf2e8',
    kicker: 'SYNTH BANK 02 · ANALOG TAPE',
    title: ['GRANULAR', 'FORGE'],
    sub: 'TAPE SATURATION · GR-08 CORE',
  },
];

let activeIndex = 0;
let tween = null;
let bufW = BUFFER_WIDTH;
let bufH = 360;

const snapshots = [document.createElement('canvas'), document.createElement('canvas')];
const lowA = document.createElement('canvas');
const lowB = document.createElement('canvas');
const lowCtxA = lowA.getContext('2d', { willReadFrequently: true });
const lowCtxB = lowB.getContext('2d', { willReadFrequently: true });
const outLow = document.createElement('canvas');
const outLowCtx = outLow.getContext('2d');

function drawCover(targetCtx, img, x, y, w, h) {
  if (!img.complete || !img.naturalWidth) return;
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const boxRatio = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (imgRatio > boxRatio) {
    sw = img.naturalHeight * boxRatio;
    sx = (img.naturalWidth - sw) * 0.5;
  } else {
    sh = img.naturalWidth / boxRatio;
    sy = (img.naturalHeight - sh) * 0.5;
  }
  targetCtx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function buildSnapshots() {
  const aspect = Math.max(0.5, window.innerWidth / Math.max(1, window.innerHeight));
  bufW = BUFFER_WIDTH;
  bufH = Math.round(bufW / aspect);
  canvas.width = bufW;
  canvas.height = bufH;

  SCENE_SPECS.forEach((spec, idx) => {
    const off = snapshots[idx];
    off.width = bufW;
    off.height = bufH;
    const octx = off.getContext('2d');

    const grad = octx.createLinearGradient(0, 0, bufW, bufH);
    grad.addColorStop(0, spec.bg0);
    grad.addColorStop(1, spec.bg1);
    octx.fillStyle = grad;
    octx.fillRect(0, 0, bufW, bufH);

    // Artwork panel on the right matching DOM composition.
    const padX = bufW * 0.06;
    const artW = bufW * 0.43;
    const artH = artW * 0.625;
    const artX = bufW - padX - artW;
    const artY = (bufH - artH) * 0.48;
    drawCover(octx, imgs[idx], artX, artY, artW, artH);
    octx.strokeStyle = 'rgba(255,255,255,0.2)';
    octx.lineWidth = 1;
    octx.strokeRect(artX + 0.5, artY + 0.5, artW - 1, artH - 1);

    // Typographic composition on the left so text also dissolves into blocks.
    octx.fillStyle = spec.accent;
    octx.fillRect(padX, bufH * 0.27, 6, 6);
    octx.font = `600 ${Math.round(bufW * 0.013)}px ui-monospace, Menlo, monospace`;
    octx.fillText(spec.kicker, padX + 14, bufH * 0.27 + 6);

    octx.fillStyle = spec.ink;
    octx.font = `600 ${Math.round(bufW * 0.072)}px "Mona Sans Var", sans-serif`;
    octx.fillText(spec.title[0], padX, bufH * 0.43);
    octx.fillText(spec.title[1], padX, bufH * 0.54);

    octx.fillStyle = 'rgba(255,255,255,0.68)';
    octx.font = `400 ${Math.round(bufW * 0.017)}px "Inter Var", sans-serif`;
    octx.fillText(spec.sub, padX, bufH * 0.65);

    octx.fillStyle = 'rgba(255,255,255,0.16)';
    octx.fillRect(padX, bufH * 0.7, bufW * 0.39, 1);
  });
}

function hash2d(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function renderPixelFrame(fromIdx, toIdx, progress) {
  // Bell curve: fine -> coarse blocks at midpoint -> fine again.
  const coarseness = Math.sin(progress * Math.PI);
  const blockCss = 1 + (MAX_BLOCK - 1) * (coarseness * coarseness);
  const scaleToBuf = bufW / Math.max(1, window.innerWidth);
  const blockPx = Math.max(1, blockCss * scaleToBuf);

  const cols = Math.max(6, Math.round(bufW / blockPx));
  const rows = Math.max(4, Math.round(bufH / blockPx));

  lowA.width = cols;
  lowA.height = rows;
  lowB.width = cols;
  lowB.height = rows;
  outLow.width = cols;
  outLow.height = rows;

  lowCtxA.imageSmoothingEnabled = true;
  lowCtxB.imageSmoothingEnabled = true;
  lowCtxA.drawImage(snapshots[fromIdx], 0, 0, cols, rows);
  lowCtxB.drawImage(snapshots[toIdx], 0, 0, cols, rows);

  const dataA = lowCtxA.getImageData(0, 0, cols, rows).data;
  const dataB = lowCtxB.getImageData(0, 0, cols, rows).data;
  const outImg = outLowCtx.createImageData(cols, rows);
  const out = outImg.data;

  // Crossfade palettes per block centered around transition midpoint.
  const mixCenter = (progress - 0.28) / 0.44;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const i = (y * cols + x) * 4;
      const offset = (hash2d(x, y) - 0.5) * DISSOLVE_SPREAD;
      const t = Math.max(0, Math.min(1, (mixCenter + offset) * 2.2 - 0.6));
      out[i] = dataA[i] + (dataB[i] - dataA[i]) * t;
      out[i + 1] = dataA[i + 1] + (dataB[i + 1] - dataA[i + 1]) * t;
      out[i + 2] = dataA[i + 2] + (dataB[i + 2] - dataA[i + 2]) * t;
      out[i + 3] = 255;
    }
  }
  outLowCtx.putImageData(outImg, 0, 0);

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(outLow, 0, 0, cols, rows, 0, 0, bufW, bufH);

  const resPct = Math.max(4, Math.round((1 / blockCss) * 100));
  readout.textContent = `BLOCK ${String(Math.round(blockCss)).padStart(2, '0')}PX · RES ${resPct}%`;
}

function swapTo(nextIndex) {
  if (tween) tween.kill();
  buildSnapshots();

  const fromIdx = activeIndex;
  const state = { progress: 0 };

  canvas.style.opacity = '1';
  scenes.forEach((s) => s.classList.remove('is-active'));

  tween = gsap.to(state, {
    progress: 1,
    duration: DURATION,
    ease: 'none',
    onUpdate() {
      const p = state.progress;
      renderPixelFrame(fromIdx, nextIndex, p);
      document.body.classList.toggle('is-warm', p > 0.5 ? nextIndex === 1 : fromIdx === 1);
    },
    onComplete() {
      activeIndex = nextIndex;
      scenes.forEach((s, idx) => s.classList.toggle('is-active', idx === activeIndex));
      canvas.style.opacity = '0';
      document.body.classList.toggle('is-warm', activeIndex === 1);
      label.textContent = activeIndex === 0 ? 'Switch to Analog Bank' : 'Back to Digital Bank';
      readout.textContent = 'RES 100%';
      tween = null;
    },
  });
}

Promise.all([
  document.fonts.ready,
  ...imgs.map((img) => (img.complete ? Promise.resolve() : new Promise((res) => { img.onload = res; }))),
]).then(buildSnapshots);

trigger.addEventListener('click', () => {
  swapTo(1 - activeIndex);
});

window.addEventListener('resize', buildSnapshots);
