/**
 * Halftone dot resolve: separates a photograph into rotated CMYK halftone plates drawn with
 * pre-rendered ink dot stamps under multiply compositing, shrinking the dot pitch and resolving
 * cleanly into the sharp continuous-tone photograph on scroll.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-01.jpg'; // colorful plate for rich CMYK separation
const CANVAS_W = 800; // display buffer width
const CANVAS_H = 500; // display buffer height (16:10)
const SAMPLE_W = 160; // fast CMYK lookup buffer width
const SAMPLE_H = 100; // fast CMYK lookup buffer height
const MAX_PITCH = 24; // coarsest halftone dot spacing in px at scroll 0
const MIN_PITCH = 12; // finest halftone dot spacing before continuous-tone lock
const SCRUB = 0.65; // seconds the resolution lags behind scroll
const PLATES = [
  { key: 'c', color: '#00a4df', angle: 15 * (Math.PI / 180) },
  { key: 'm', color: '#df007a', angle: 75 * (Math.PI / 180) },
  { key: 'y', color: '#f5cf00', angle: 0 },
  { key: 'k', color: '#1a1917', angle: 45 * (Math.PI / 180) },
];
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d', { alpha: false });
const pitchEl = document.querySelector('[data-pitch]');
const toneEl = document.querySelector('[data-tone]');
const labelEl = document.querySelector('[data-stage-label]');

canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

// Pre-render crisp circular ink dot stamps once to avoid thousands of ctx.arc flushes per frame.
function makeStamp(color) {
  const s = document.createElement('canvas');
  s.width = 48;
  s.height = 48;
  const sctx = s.getContext('2d');
  sctx.fillStyle = color;
  sctx.beginPath();
  sctx.arc(24, 24, 22, 0, Math.PI * 2);
  sctx.fill();
  return s;
}

const stamps = PLATES.map((p) => makeStamp(p.color));

let sourceImg = null;
let cmykData = null; // Float32Array of length SAMPLE_W * SAMPLE_H * 4
const state = { progress: 0 };

function extractCMYK(img) {
  const off = document.createElement('canvas');
  off.width = SAMPLE_W;
  off.height = SAMPLE_H;
  const octx = off.getContext('2d');
  octx.drawImage(img, 0, 0, SAMPLE_W, SAMPLE_H);
  const rgba = octx.getImageData(0, 0, SAMPLE_W, SAMPLE_H).data;
  cmykData = new Float32Array(SAMPLE_W * SAMPLE_H * 4);

  for (let i = 0; i < SAMPLE_W * SAMPLE_H; i++) {
    const r = rgba[i * 4] / 255;
    const g = rgba[i * 4 + 1] / 255;
    const b = rgba[i * 4 + 2] / 255;
    const k = 1 - Math.max(r, g, b);
    const denom = 1 - k + 0.0001;
    const c = (1 - r - k) / denom;
    const m = (1 - g - k) / denom;
    const y = (1 - b - k) / denom;
    const base = i * 4;
    cmykData[base] = Math.max(0, Math.min(1, c));
    cmykData[base + 1] = Math.max(0, Math.min(1, m));
    cmykData[base + 2] = Math.max(0, Math.min(1, y));
    cmykData[base + 3] = Math.max(0, Math.min(1, k * 0.85));
  }
}

function render(progress) {
  if (!sourceImg || !cmykData) return;
  const p = Math.max(0, Math.min(1, progress));

  // Paper base.
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#f9f6ee';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Continuous-tone image fades in across the second half and reaches full crispness at p = 1.
  const photoAlpha = Math.max(0, Math.min(1, (p - 0.36) / 0.56));
  const smoothPhoto = photoAlpha * photoAlpha * (3 - 2 * photoAlpha);
  if (smoothPhoto > 0.005) {
    ctx.globalAlpha = smoothPhoto;
    ctx.drawImage(sourceImg, 0, 0, CANVAS_W, CANVAS_H);
  }

  // Halftone dot layer shrinks in pitch and fades cleanly as continuous tone locks in.
  const halftoneAlpha = Math.max(0, Math.min(1, 1 - (p - 0.58) / 0.36));
  const pitch = MAX_PITCH - (MAX_PITCH - MIN_PITCH) * Math.min(1, p * 1.15);

  if (halftoneAlpha > 0.01) {
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = halftoneAlpha;

    const cx = CANVAS_W * 0.5;
    const cy = CANVAS_H * 0.5;
    const diag = Math.hypot(cx, cy);
    const cols = Math.ceil((diag * 2) / pitch);
    const halfCols = Math.ceil(cols * 0.5);
    // Dot radius tightens slightly as pitch shrinks so mid-scroll looks finely screened.
    const maxRadius = pitch * (0.62 - 0.14 * p);

    for (let plateIdx = 0; plateIdx < PLATES.length; plateIdx++) {
      const cosA = Math.cos(PLATES[plateIdx].angle);
      const sinA = Math.sin(PLATES[plateIdx].angle);
      const stamp = stamps[plateIdx];

      for (let gy = -halfCols; gy <= halfCols; gy++) {
        const ly = gy * pitch;
        for (let gx = -halfCols; gx <= halfCols; gx++) {
          const lx = gx * pitch;
          const x = cx + lx * cosA - ly * sinA;
          const y = cy + lx * sinA + ly * cosA;
          if (x < -pitch || x > CANVAS_W + pitch || y < -pitch || y > CANVAS_H + pitch) continue;

          const sx = Math.max(0, Math.min(SAMPLE_W - 1, Math.floor((x / CANVAS_W) * SAMPLE_W)));
          const sy = Math.max(0, Math.min(SAMPLE_H - 1, Math.floor((y / CANVAS_H) * SAMPLE_H)));
          const ink = cmykData[(sy * SAMPLE_W + sx) * 4 + plateIdx];
          if (ink < 0.05) continue;

          const radius = Math.sqrt(ink) * maxRadius;
          if (radius < 0.85) continue;
          const size = radius * 2;
          ctx.drawImage(stamp, x - radius, y - radius, size, size);
        }
      }
    }
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  pitchEl.textContent = p > 0.94 ? 'CONTINUOUS' : `${pitch.toFixed(1)} px`;
  toneEl.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
  labelEl.textContent =
    p < 0.3 ? 'COARSE ROSETTE SCREEN' : p < 0.82 ? 'RESOLVING FINE SCREEN' : 'CONTINUOUS-TONE LOCK';
}

const tl = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
tl.to(
  state,
  {
    progress: 1,
    ease: 'none',
    duration: 1,
    onUpdate() {
      render(state.progress);
    },
  },
  0,
);

const img = new Image();
img.src = IMAGE_SRC;
img.onload = () => {
  sourceImg = img;
  extractCMYK(img);
  render(state.progress);
};
