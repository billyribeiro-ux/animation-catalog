/**
 * Low-poly flat-shade resolve. The photograph is triangulated on a jittered grid and every
 * facet is flat-filled with the colour it samples from the image. As the page scrolls the
 * facets let go, one staggered wave at a time from the centre outward, and resolve into the
 * continuous-tone photograph.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_URL = '/assets/abstract-07.jpg';
const COLS = 24; // triangle-grid columns
const ROWS = 14; // triangle-grid rows
const JITTER = 0.9; // how far interior vertices drift, in cell fractions
const SEED = 11;
const RESOLVE_FROM = 0.24; // progress where the first facet lets go
const RESOLVE_SPAN = 0.62; // progress span from first to last facet
const RESOLVE_LEN = 0.13; // per-facet crossfade length
const EDGE_ALPHA = 0.5; // facet edge line strength
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let seed = SEED;
let W = 1;
let H = 1;
let photo = null;
let facets = [];
let lastProgress = 0;

const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const smooth = (t) => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};

function build() {
  W = Math.max(2, Math.round(stage.clientWidth * DPR));
  H = Math.max(2, Math.round(stage.clientHeight * DPR));
  canvas.width = W;
  canvas.height = H;
  photo = document.createElement('canvas');
  photo.width = W;
  photo.height = H;
  const pctx = photo.getContext('2d');
  const s = Math.max(W / imgEl.width, H / imgEl.height);
  pctx.drawImage(imgEl, (W - imgEl.width * s) / 2, (H - imgEl.height * s) / 2, imgEl.width * s, imgEl.height * s);
  const data = pctx.getImageData(0, 0, W, H).data;

  const v = [];
  for (let r = 0; r <= ROWS; r++) {
    const row = [];
    for (let c = 0; c <= COLS; c++) {
      const edge = r === 0 || r === ROWS || c === 0 || c === COLS;
      const jx = edge ? 0 : (rand() - 0.5) * JITTER;
      const jy = edge ? 0 : (rand() - 0.5) * JITTER;
      row.push([(c + jx) * (W / COLS), (r + jy) * (H / ROWS)]);
    }
    v.push(row);
  }
  const sample = (x, y) => {
    const p = (Math.max(0, Math.min(H - 1, Math.round(y))) * W + Math.max(0, Math.min(W - 1, Math.round(x)))) * 4;
    return [data[p], data[p + 1], data[p + 2]];
  };
  facets = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const A = v[r][c];
      const B = v[r][c + 1];
      const C = v[r + 1][c];
      const D = v[r + 1][c + 1];
      const tris = (r + c) % 2 === 0 ? [[A, B, D], [A, D, C]] : [[A, B, C], [B, D, C]];
      for (const [a, b, d] of tris) {
        const cx = (a[0] + b[0] + d[0]) / 3;
        const cy = (a[1] + b[1] + d[1]) / 3;
        const col = sample(cx, cy);
        const j = (rand() - 0.5) * 14;
        const k = 1.04; // slight overlap so the flat mesh never shows hairline gaps
        facets.push({
          pts: [
            [cx + (a[0] - cx) * k, cy + (a[1] - cy) * k],
            [cx + (b[0] - cx) * k, cy + (b[1] - cy) * k],
            [cx + (d[0] - cx) * k, cy + (d[1] - cy) * k],
          ],
          r: Math.max(0, Math.min(255, col[0] + j)),
          g: Math.max(0, Math.min(255, col[1] + j)),
          b: Math.max(0, Math.min(255, col[2] + j)),
          raw: Math.hypot(cx - W / 2, cy - H / 2) / (Math.hypot(W, H) / 2) + (rand() - 0.5) * 0.24,
        });
      }
    }
  }
  let lo = Infinity;
  let hi = -Infinity;
  for (const f of facets) {
    lo = Math.min(lo, f.raw);
    hi = Math.max(hi, f.raw);
  }
  for (const f of facets) f.order = (f.raw - lo) / (hi - lo || 1);
  draw(lastProgress);
}

function draw(p) {
  lastProgress = p;
  ctx.globalAlpha = 1;
  if (photo) ctx.drawImage(photo, 0, 0);
  let resolved = 0;
  ctx.lineWidth = 1;
  for (const f of facets) {
    const t0 = RESOLVE_FROM + f.order * RESOLVE_SPAN;
    const r = smooth((p - t0) / RESOLVE_LEN);
    if (r >= 1) {
      resolved++;
      continue;
    }
    const fade = 1 - r;
    const flash = Math.sin(Math.PI * r) * 0.3;
    ctx.globalAlpha = fade;
    ctx.fillStyle = `rgb(${Math.round(f.r + (255 - f.r) * flash)},${Math.round(f.g + (255 - f.g) * flash)},${Math.round(f.b + (255 - f.b) * flash)})`;
    ctx.beginPath();
    const [q, w2, e] = f.pts;
    ctx.moveTo(q[0], q[1]);
    ctx.lineTo(w2[0], w2[1]);
    ctx.lineTo(e[0], e[1]);
    ctx.closePath();
    ctx.fill();
    if (EDGE_ALPHA > 0 && fade > 0.05) {
      ctx.globalAlpha = fade * EDGE_ALPHA;
      ctx.strokeStyle = '#101114';
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  const fidelity = facets.length ? resolved / facets.length : 0;
  readout.textContent = `FIDELITY ${String(Math.round(fidelity * 100)).padStart(3, '0')}%`;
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
