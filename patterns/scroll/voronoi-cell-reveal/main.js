/**
 * Voronoi cell reveal. The viewport is diced into organic Voronoi cells around scattered
 * seed points. Scroll unlocks the cells one by one and each grows from its seed until the
 * mosaic assembles into the full photograph, then the last seams melt into a single print.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const CELLS = 96; // approximate number of Voronoi cells across the viewport
const CELL_SPAN = 0.16; // share of the scroll range one cell takes to finish growing
const JITTER = 0.9; // 0 = a strict grid of seeds, 1 = fully scattered seeds
const SEED = 20260204; // PRNG seed, same mosaic on every visit
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const image = new Image();
image.src = '/assets/abstract-01.jpg';

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let cells = [];
let cover = { x: 0, y: 0, w: 0, h: 0 };
let progress = 0;

// Deterministic PRNG so the mosaic is identical on every visit.
let state = SEED;
const random = () => {
  state = (state * 16807) % 2147483647;
  return state / 2147483647;
};
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (t) => t * t * (3 - 2 * t);

// Clip a convex polygon to the half-plane closer to site a than to site b (their bisector).
function clipBisector(poly, ax, ay, bx, by) {
  const mx = (ax + bx) / 2;
  const my = (ay + by) / 2;
  const nx = bx - ax;
  const ny = by - ay;
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const dp = (p[0] - mx) * nx + (p[1] - my) * ny;
    const dq = (q[0] - mx) * nx + (q[1] - my) * ny;
    if (dp <= 0) out.push(p);
    if ((dp < 0 && dq > 0) || (dp > 0 && dq < 0)) {
      const t = dp / (dp - dq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }
  return out;
}

function build() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  state = SEED;
  const cols = Math.max(2, Math.round(Math.sqrt((CELLS * W) / H)));
  const rows = Math.max(2, Math.round(CELLS / cols));
  const points = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      points.push([
        ((c + 0.5 + (random() - 0.5) * JITTER) / cols) * W,
        ((r + 0.5 + (random() - 0.5) * JITTER) / rows) * H,
      ]);
    }
  }

  cells = points.map((a, i) => {
    let poly = [
      [-4, -4],
      [W + 4, -4],
      [W + 4, H + 4],
      [-4, H + 4],
    ];
    for (let j = 0; j < points.length && poly.length > 2; j++) {
      if (j !== i) poly = clipBisector(poly, a[0], a[1], points[j][0], points[j][1]);
    }
    return { a, poly, rank: 0 };
  });

  // Reveal order: a noisy spiral unwinding from the centre of the frame.
  const cx = W / 2;
  const cy = H / 2;
  cells
    .map((cell, i) => ({
      i,
      key:
        Math.hypot(cell.a[0] - cx, cell.a[1] - cy) / Math.max(W, H) +
        0.2 * Math.atan2(cell.a[1] - cy, cell.a[0] - cx) +
        (i % 7) * 0.011,
    }))
    .sort((p, q) => p.key - q.key)
    .forEach((p, rank) => {
      cells[p.i].rank = rank;
    });

  const scale = Math.max(W / image.naturalWidth, H / image.naturalHeight);
  cover.w = image.naturalWidth * scale;
  cover.h = image.naturalHeight * scale;
  cover.x = (W - cover.w) / 2;
  cover.y = (H - cover.h) / 2;

  draw(progress);
}

function draw(p) {
  progress = p;
  ctx.fillStyle = '#0b0c0f';
  ctx.fillRect(0, 0, W, H);
  if (!image.complete || !image.naturalWidth) return;

  // Faint wireframe of the whole mosaic, so the structure reads before any cell unlocks.
  ctx.strokeStyle = 'rgba(244, 241, 234, 0.08)';
  ctx.lineWidth = 1;
  for (const cell of cells) {
    const path = new Path2D();
    cell.poly.forEach(([x, y], k) => (k ? path.lineTo(x, y) : path.moveTo(x, y)));
    path.closePath();
    ctx.stroke(path);
  }

  const total = cells.length;
  let unlocked = 0;
  for (const cell of cells) {
    const start = (cell.rank / Math.max(1, total - 1)) * (1 - CELL_SPAN);
    const t = smooth(clamp01((p - start) / CELL_SPAN));
    const path = new Path2D();
    cell.poly.forEach(([x, y], k) => (k ? path.lineTo(x, y) : path.moveTo(x, y)));
    path.closePath();
    if (t <= 0.001) {
      // Not yet unlocked: show its seed point waiting.
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = '#ffb38a';
      ctx.beginPath();
      ctx.arc(cell.a[0], cell.a[1], 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      continue;
    }
    unlocked += 1;
    ctx.save();
    ctx.clip(path);
    if (t < 1) {
      ctx.translate(cell.a[0], cell.a[1]);
      ctx.scale(t, t);
      ctx.translate(-cell.a[0], -cell.a[1]);
    }
    ctx.drawImage(image, cover.x, cover.y, cover.w, cover.h);
    ctx.restore();
    if (t < 1) {
      ctx.globalAlpha = (1 - t) * 0.65;
      ctx.strokeStyle = '#ffb38a';
      ctx.lineWidth = 1.2;
      ctx.stroke(path);
      ctx.globalAlpha = 1;
    }
  }

  // Melt the last hairline seams into one continuous photograph.
  const settle = clamp01((p - 0.965) / 0.035);
  if (settle > 0) {
    ctx.globalAlpha = settle;
    ctx.drawImage(image, cover.x, cover.y, cover.w, cover.h);
    ctx.globalAlpha = 1;
  }

  readout.textContent = `${String(Math.min(total, unlocked)).padStart(3, '0')} / ${total}`;
  gsap.set(fill, { scaleX: p });
}

// Build only once the artwork is really decodable; decode() can race the load.
if (image.complete && image.naturalWidth) build();
else image.addEventListener('load', build);

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    draw(self.progress);
  },
});

window.addEventListener('resize', build);
