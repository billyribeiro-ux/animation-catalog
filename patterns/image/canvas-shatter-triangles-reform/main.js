/**
 * Triangular shatter and reform, scrubbed by scroll.
 *
 * The photograph is cut into a grid of cells and each cell into two triangles whose
 * diagonals alternate direction so no seam lines up. Scroll progress eases a scatter
 * value 0 -> 1 -> 0: every shard leaves its home triangle on a delay set by its distance
 * from the centre, travels outward along a bowed path while rotating, and lands back on
 * the exact triangle it came from — so the plate reassembles without a seam.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRID_COLS = 12;   // shard columns across the stage; rows follow the stage aspect
const MAX_DRIFT = 230;  // furthest a shard travels from home, scaled to a 1280px stage
const MAX_ROT = 0.55;   // furthest a shard rotates at full scatter, radians
const ARC = 0.45;       // sideways bow of each travel path, as a share of its drift
const STAGGER = 0.34;   // how much the outer rings lag the inner ones (0..1)
const SETTLE = 0.3;     // share of the remaining scroll gap the eased progress closes per frame
const BACKDROP = '#101215';
const CHAPTERS = [0.04, 0.5, 0.96]; // scroll positions where each chapter label peaks
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = stage.querySelector('canvas');
const ctx = canvas.getContext('2d');
const chapters = [...document.querySelectorAll('[data-chapter]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const IMAGE = new Image();
IMAGE.src = '/assets/abstract-04.jpg';

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 2;
let height = 2;
let off = null;
let shards = [];
let current = 0;
let resizeTimer = 0;

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

function coverDraw(c2d, w, h) {
  const scale = Math.max(w / IMAGE.naturalWidth, h / IMAGE.naturalHeight);
  c2d.drawImage(
    IMAGE,
    (w - IMAGE.naturalWidth * scale) / 2,
    (h - IMAGE.naturalHeight * scale) / 2,
    IMAGE.naturalWidth * scale,
    IMAGE.naturalHeight * scale
  );
}

function build() {
  width = Math.max(2, stage.clientWidth);
  height = Math.max(2, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  off = document.createElement('canvas');
  off.width = canvas.width;
  off.height = canvas.height;
  const octx = off.getContext('2d');
  octx.setTransform(DPR, 0, 0, DPR, 0, 0);
  coverDraw(octx, width, height);

  const rows = Math.max(4, Math.round((GRID_COLS * height) / width));
  const cw = width / GRID_COLS;
  const chh = height / rows;
  const cx = width / 2;
  const cy = height / 2;
  const halfDiag = Math.hypot(cx, cy);
  const driftScale = MAX_DRIFT * (width / 1280);
  shards = [];
  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < GRID_COLS; i++) {
      const x0 = i * cw;
      const y0 = j * chh;
      const x1 = x0 + cw;
      const y1 = y0 + chh;
      const tris =
        (i + j) % 2 === 0
          ? [
              [[x0, y0], [x1, y0], [x1, y1]],
              [[x0, y0], [x1, y1], [x0, y1]],
            ]
          : [
              [[x0, y0], [x1, y0], [x0, y1]],
              [[x1, y0], [x1, y1], [x0, y1]],
            ];
      for (const tri of tris) {
        const mx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3;
        const my = (tri[0][1] + tri[1][1] + tri[2][1]) / 3;
        const dx = mx - cx;
        const dy = my - cy;
        const dist = Math.hypot(dx, dy) || 1;
        const jitter = (rnd() - 0.5) * 0.7;
        const cosJ = Math.cos(jitter);
        const sinJ = Math.sin(jitter);
        const nx = dx / dist;
        const ny = dy / dist;
        shards.push({
          tri,
          mx,
          my,
          ux: nx * cosJ - ny * sinJ,
          uy: nx * sinJ + ny * cosJ,
          px: -ny,
          py: nx,
          drift: driftScale * (0.45 + 0.55 * rnd()),
          rot: (rnd() * 2 - 1) * MAX_ROT,
          delay: (dist / halfDiag) * STAGGER,
        });
      }
    }
  }
  render();
}

function drawShard(s, ox, oy, rot) {
  ctx.save();
  ctx.translate(s.mx + ox, s.my + oy);
  if (rot) ctx.rotate(rot);
  ctx.beginPath();
  ctx.moveTo(s.tri[0][0] - s.mx, s.tri[0][1] - s.my);
  ctx.lineTo(s.tri[1][0] - s.mx, s.tri[1][1] - s.my);
  ctx.lineTo(s.tri[2][0] - s.mx, s.tri[2][1] - s.my);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(off, -s.mx, -s.my, width, height);
  ctx.restore();
}

function render() {
  const p = clamp01(current);
  // 0 at both ends of the scroll, 1 at the midpoint: shatter out, then fold back in.
  const e = Math.pow(Math.sin(Math.PI * p), 0.85);
  ctx.fillStyle = BACKDROP;
  ctx.fillRect(0, 0, width, height);
  const win = 1 - STAGGER;
  for (const s of shards) {
    const local = clamp01((e - s.delay) / win);
    if (local <= 0) {
      drawShard(s, 0, 0, 0);
      continue;
    }
    const le = easeInOut(local);
    const bow = Math.sin(Math.PI * le);
    const ox = s.ux * s.drift * le + s.px * s.drift * ARC * bow;
    const oy = s.uy * s.drift * le + s.py * s.drift * ARC * bow;
    drawShard(s, ox, oy, s.rot * le);
  }
}

function updateChrome() {
  const p = clamp01(current);
  chapters.forEach((el, i) => {
    el.style.opacity = clamp01(1 - Math.abs(p - CHAPTERS[i]) * 3.4).toFixed(3);
  });
  if (readout) readout.textContent = String(Math.round(p * 100)).padStart(3, '0');
  if (fill) fill.style.transform = `scaleX(${p.toFixed(4)})`;
}

function frame() {
  const doc = document.documentElement;
  const max = Math.max(1, doc.scrollHeight - window.innerHeight);
  const target = clamp01(window.scrollY / max);
  const gap = target - current;
  current = Math.abs(gap) < 0.0004 ? target : current + gap * SETTLE;
  render();
  updateChrome();
  requestAnimationFrame(frame);
}

IMAGE.addEventListener(
  'load',
  () => {
    build();
    updateChrome();
    requestAnimationFrame(frame);
  },
  { once: true }
);

window.addEventListener('resize', () => {
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => {
    if (off) build();
  }, 140);
});
