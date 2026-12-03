/**
 * Cyanotype wash to color: precomputes a monochrome Prussian-blue cyanotype buffer and a
 * warm split-tone intermediate buffer once on load, then smoothly warms and saturates into
 * the full-color studio grade on scroll while shifting the surrounding archival paper tone.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/depth-color.jpg';
const SCRUB = 0.9; // seconds the color wash lags behind scroll
const PRUSSIAN_DARK = [7, 24, 54]; // deepest Prussian blue shadow tone
const PRUSSIAN_MID = [23, 76, 140]; // classic cyanotype midtone blue
const PAPER_HIGHLIGHT = [232, 241, 249]; // sun-bleached cotton highlight tone
const CANVAS_WIDTH = 760; // internal canvas width
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stageEl = document.querySelector('[data-stage]');
const sheetEl = document.querySelector('[data-sheet]');
const kickerEl = document.querySelector('[data-kicker]');
const gradeEl = document.querySelector('[data-grade]');
const chromaEl = document.querySelector('[data-chroma]');
const markerEl = document.querySelector('[data-marker]');
const tempEl = document.querySelector('[data-temp]');

const CANVAS_HEIGHT = Math.round(CANVAS_WIDTH * (10 / 16));
canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

const colorCanvas = document.createElement('canvas');
colorCanvas.width = CANVAS_WIDTH;
colorCanvas.height = CANVAS_HEIGHT;

const cyanoCanvas = document.createElement('canvas');
cyanoCanvas.width = CANVAS_WIDTH;
cyanoCanvas.height = CANVAS_HEIGHT;

const warmMidCanvas = document.createElement('canvas');
warmMidCanvas.width = CANVAS_WIDTH;
warmMidCanvas.height = CANVAS_HEIGHT;

let ready = false;
const state = { progress: 0 };

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function buildBuffers(img) {
  const cctx = colorCanvas.getContext('2d');
  cctx.drawImage(img, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const src = cctx.getImageData(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const s = src.data;

  const yctx = cyanoCanvas.getContext('2d');
  const cyanoImg = yctx.createImageData(CANVAS_WIDTH, CANVAS_HEIGHT);
  const cy = cyanoImg.data;

  const wctx = warmMidCanvas.getContext('2d');
  const warmImg = wctx.createImageData(CANVAS_WIDTH, CANVAS_HEIGHT);
  const wm = warmImg.data;

  for (let i = 0; i < s.length; i += 4) {
    const r = s[i];
    const g = s[i + 1];
    const b = s[i + 2];
    const luma = (r * 0.299 + g * 0.587 + b * 0.114) / 255;

    // 3-stop Prussian-blue cyanotype curve with subtle archival contrast
    const shaped = Math.pow(luma, 0.95);
    let cr;
    let cg;
    let cb;
    if (shaped < 0.52) {
      const t = shaped / 0.52;
      cr = lerp(PRUSSIAN_DARK[0], PRUSSIAN_MID[0], t);
      cg = lerp(PRUSSIAN_DARK[1], PRUSSIAN_MID[1], t);
      cb = lerp(PRUSSIAN_DARK[2], PRUSSIAN_MID[2], t);
    } else {
      const t = (shaped - 0.52) / 0.48;
      cr = lerp(PRUSSIAN_MID[0], PAPER_HIGHLIGHT[0], t);
      cg = lerp(PRUSSIAN_MID[1], PAPER_HIGHLIGHT[1], t);
      cb = lerp(PRUSSIAN_MID[2], PAPER_HIGHLIGHT[2], t);
    }

    // Fine deterministic rag-paper grain for tactile cyanotype authenticity
    const grain = ((((i * 17) ^ (i >> 3)) & 15) - 7.5) * 0.9;
    cy[i] = Math.max(0, Math.min(255, cr + grain));
    cy[i + 1] = Math.max(0, Math.min(255, cg + grain));
    cy[i + 2] = Math.max(0, Math.min(255, cb + grain));
    cy[i + 3] = 255;

    // Warm split-tone midpoint: highlights warm toward amber/peach before shadows release blue
    const warmMix = 0.32 + shaped * 0.44;
    wm[i] = Math.max(0, Math.min(255, lerp(cr, r, warmMix) + 10 * shaped));
    wm[i + 1] = Math.max(0, Math.min(255, lerp(cg, g, warmMix) + 3 * shaped));
    wm[i + 2] = Math.max(0, Math.min(255, lerp(cb, b, warmMix) - 6 * shaped));
    wm[i + 3] = 255;
  }

  yctx.putImageData(cyanoImg, 0, 0);
  wctx.putImageData(warmImg, 0, 0);
  ready = true;
}

function render(raw) {
  const p = Math.max(0, Math.min(1, raw));

  // Shift surrounding archival paper softly from cool blue-white to warm studio cream
  const bgR = Math.round(lerp(234, 243, p));
  const bgG = Math.round(lerp(240, 237, p));
  const bgB = Math.round(lerp(246, 227, p));
  const bg = `rgb(${bgR}, ${bgG}, ${bgB})`;
  stageEl.style.background = bg;
  document.body.style.background = bg;

  const shR = Math.round(lerp(250, 252, p));
  const shG = Math.round(lerp(251, 249, p));
  const shB = Math.round(lerp(253, 243, p));
  sheetEl.style.background = `rgb(${shR}, ${shG}, ${shB})`;

  kickerEl.style.color = p > 0.6 ? '#8f5232' : '#2c5b92';
  markerEl.style.left = `${(p * 100).toFixed(2)}%`;
  chromaEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}% CHROMA`;
  tempEl.textContent = `${Math.round(lerp(3400, 5600, p))}K GRADE`;

  if (p < 0.25) {
    gradeEl.textContent = 'PRUSSIAN CYANOTYPE';
  } else if (p < 0.8) {
    gradeEl.textContent = 'WARMING SPLIT WASH';
  } else {
    gradeEl.textContent = 'FULL STUDIO GRADE';
  }

  if (!ready) return;

  ctx.globalAlpha = 1;
  if (p <= 0.5) {
    const t = p * 2;
    ctx.drawImage(cyanoCanvas, 0, 0);
    ctx.globalAlpha = t;
    ctx.drawImage(warmMidCanvas, 0, 0);
  } else {
    const t = (p - 0.5) * 2;
    ctx.drawImage(warmMidCanvas, 0, 0);
    ctx.globalAlpha = t;
    ctx.drawImage(colorCanvas, 0, 0);
  }
  ctx.globalAlpha = 1;
}

const img = new Image();
img.onload = () => {
  buildBuffers(img);
  render(state.progress);
};
img.src = IMAGE_SRC;

render(0);

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(
  state,
  {
    progress: 1,
    onUpdate: () => render(state.progress),
  },
  0
);
