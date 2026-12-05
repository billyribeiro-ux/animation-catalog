/**
 * Droste nested zoom. A canvas draws a matted photograph that contains a smaller copy of
 * the same framed print, which contains another, and so on. Scroll drives a zoom around the
 * recursion's fixed point, so the picture falls exactly one plate-level per unit of depth
 * and the framing is self-similar the whole way down.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const PLATE = '/assets/abstract-02.jpg'; // the artwork every level prints
const LEVELS = 5; // plate-levels the scroll travels end to end
const INNER_SCALE = 0.62; // each nested plate's size relative to its parent
const INNER_CX = 0.545; // nested plate centre, as a fraction of the parent
const INNER_CY = 0.575;
const MATTE = 0.055; // matte margin as a fraction of the plate width
const LABEL_MIN = 170; // plate width in px below which its caption stops being drawn
const MAX_DRAW = 13; // deepest level painted per frame
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const depthEl = document.querySelector('[data-depth]');
const zoomEl = document.querySelector('[data-zoom]');
const fill = document.querySelector('[data-fill]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const img = new Image();
img.src = PLATE;

let W = 1;
let H = 1;
let base = null; // world rect of plate 0, cover-fitted to the viewport
let focus = null; // the recursion's fixed point, the one spot that never moves
let lastP = 0;

function geometry() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const aspect = (img.naturalWidth || 16) / (img.naturalHeight || 10);
  let w;
  let h;
  if (W / H > aspect) {
    w = W;
    h = W / aspect;
  } else {
    h = H;
    w = H * aspect;
  }
  base = { x: (W - w) / 2, y: (H - h) / 2, w, h };
  const cx = base.x + w / 2;
  const cy = base.y + h / 2;
  const inx = cx + (INNER_CX - 0.5) * w;
  const iny = cy + (INNER_CY - 0.5) * h;
  focus = {
    x: (inx - INNER_SCALE * cx) / (1 - INNER_SCALE),
    y: (iny - INNER_SCALE * cy) / (1 - INNER_SCALE),
  };
}

// World rect of the plate at `depth`, seen through a zoom of k around the fixed point.
function plateRect(depth, k) {
  const s = Math.pow(INNER_SCALE, depth) * k;
  return {
    x: focus.x + (base.x - focus.x) * s,
    y: focus.y + (base.y - focus.y) * s,
    w: base.w * s,
    h: base.h * s,
  };
}

function drawPlate(r, depth) {
  ctx.fillStyle = '#e9e0cd';
  ctx.fillRect(r.x, r.y, r.w, r.h);
  const m = r.w * MATTE;
  const mt = m * 1.5; // a heavier mat at the top, like a gallery print
  const ix = r.x + m;
  const iy = r.y + mt;
  const iw = r.w - m * 2;
  const ih = r.h - mt - m;
  ctx.drawImage(img, ix, iy, iw, ih);
  ctx.strokeStyle = 'rgba(31, 24, 16, 0.9)';
  ctx.lineWidth = Math.max(1, r.w * 0.0035);
  ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.lineWidth = Math.max(1, r.w * 0.002);
  ctx.strokeRect(ix, iy, iw, ih);
  if (r.w > LABEL_MIN && m > 14) {
    const size = Math.max(9, Math.min(15, r.w * 0.011));
    ctx.fillStyle = 'rgba(74, 60, 42, 0.85)';
    ctx.font = `500 ${size}px "Inter Var", sans-serif`;
    ctx.fillText(`PLATE ${String(depth + 1).padStart(2, '0')} · THE ARCHIVE CONTAINS ITSELF`, ix, r.y + r.h - m * 0.45);
    ctx.textAlign = 'right';
    ctx.fillText(`${depth + 1} / ∞`, ix + iw, r.y + r.h - m * 0.45);
    ctx.textAlign = 'left';
  }
}

function draw(p) {
  if (!base || !img.complete || !img.naturalWidth) return;
  const k = Math.pow(INNER_SCALE, -(p * LEVELS));
  // Skip the ancestors that have grown far past the viewport; the deepest one that still
  // covers the screen is where painting starts.
  let start = 0;
  for (let d = 0; d < 26; d++) {
    const next = plateRect(d + 1, k);
    if (next.w >= W * 1.02 && next.h >= H * 1.02) start = d + 1;
    else break;
  }
  ctx.fillStyle = '#101013';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i <= MAX_DRAW; i++) {
    const r = plateRect(start + i, k);
    if (r.w < 4 || r.h < 4) break;
    drawPlate(r, start + i);
  }
  depthEl.textContent = (p * LEVELS).toFixed(2);
  zoomEl.textContent = `×${k.toFixed(1)}`;
  fill.style.transform = `scaleX(${p})`;
}

geometry();
draw(0);

img.addEventListener('load', () => {
  geometry();
  draw(lastP);
});
document.fonts.ready.then(() => draw(lastP));

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    lastP = self.progress;
    draw(lastP);
  },
});

window.addEventListener('resize', () => {
  geometry();
  draw(lastP);
});
