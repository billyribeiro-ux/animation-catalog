/**
 * Camera lucida ghost trace.
 *
 * A scroll lays a faint prism ghost of a photograph over drawing paper. Graphite strokes,
 * mined from the photograph's contours with a Sobel scan, are laid down from top to bottom
 * while the ghost slowly fades, until only the finished graphite study remains. Everything
 * on the canvas is a pure function of scroll progress, so every stop settles exactly.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const PHOTO = '/assets/depth-color.jpg';
const GHOST_ALPHA = 0.55; // strength of the prism ghost at the first stop
const GHOST_FADE_START = 0.28; // scroll progress where the ghost begins to fade
const GHOST_FADE_END = 0.72; // scroll progress where the ghost is gone entirely
const TRACE_END = 0.9; // scroll progress where the last graphite stroke lands
const SEED_STROKES = 0.05; // share of strokes already down at progress 0
const STROKE_MAX = 3200; // cap on graphite strokes mined from the photograph
const EDGE_GAP = 3; // px between accepted strokes at analysis scale
const EDGE_FLOOR = 45; // Sobel magnitude a contour needs to be traced
const ANALYSIS_W = 560; // px width of the contour scan
// ---------------------------------------------------------------------------------------------

const paper = document.querySelector('[data-paper]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const traceNum = document.querySelector('[data-trace-num]');
const traceBar = document.querySelector('[data-trace-bar]');
const ghostNum = document.querySelector('[data-ghost-num]');
const ghostBar = document.querySelector('[data-ghost-bar]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let seed = 20261214;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (v) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};

let W = 1;
let H = 1;
let plate = { x: 0, y: 0, w: 1, h: 1 };
let strokes = [];
let ghostCanvas = null;
let progress = 0;

function layout() {
  const box = paper.getBoundingClientRect();
  W = Math.max(2, box.width);
  H = Math.max(2, box.height);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  plate = {
    x: W * 0.075,
    y: H * 0.085,
    w: W * 0.85,
    h: H * 0.715,
  };
}

// The ghost: the photograph, desaturated and lifted toward the paper colour, so it reads as
// a projection rather than a print.
function buildGhost(img) {
  const gh = document.createElement('canvas');
  gh.width = 640;
  gh.height = Math.max(2, Math.round(640 * (plate.h / plate.w)));
  const g = gh.getContext('2d');
  const s = Math.max(gh.width / img.width, gh.height / img.height);
  g.drawImage(img, (gh.width - img.width * s) / 2, (gh.height - img.height * s) / 2, img.width * s, img.height * s);
  g.globalCompositeOperation = 'saturation';
  g.fillStyle = '#808080';
  g.fillRect(0, 0, gh.width, gh.height);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 0.3;
  g.fillStyle = '#f2ecdc';
  g.fillRect(0, 0, gh.width, gh.height);
  g.globalAlpha = 1;
  return gh;
}

function buildStrokes(img) {
  const aw = ANALYSIS_W;
  const ah = Math.max(2, Math.round(aw * (plate.h / plate.w)));
  const off = document.createElement('canvas');
  off.width = aw;
  off.height = ah;
  const o = off.getContext('2d', { willReadFrequently: true });
  const s = Math.max(aw / img.width, ah / img.height);
  o.drawImage(img, (aw - img.width * s) / 2, (ah - img.height * s) / 2, img.width * s, img.height * s);
  const data = o.getImageData(0, 0, aw, ah).data;
  const n = aw * ah;
  const lum = new Float32Array(n);
  for (let i = 0; i < n; i++) lum[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
  const mag = new Float32Array(n);
  const gradX = new Float32Array(n);
  const gradY = new Float32Array(n);
  for (let y = 1; y < ah - 1; y++) {
    for (let x = 1; x < aw - 1; x++) {
      const i = y * aw + x;
      const gx = lum[i - aw + 1] + 2 * lum[i + 1] + lum[i + aw + 1] - lum[i - aw - 1] - 2 * lum[i - 1] - lum[i + aw - 1];
      const gy = lum[i + aw - 1] + 2 * lum[i + aw] + lum[i + aw + 1] - lum[i - aw - 1] - 2 * lum[i - aw] - lum[i - aw + 1];
      gradX[i] = gx;
      gradY[i] = gy;
      mag[i] = Math.hypot(gx, gy);
    }
  }
  const cand = [];
  for (let y = 2; y < ah - 2; y++) {
    for (let x = 2; x < aw - 2; x++) {
      const m = mag[y * aw + x];
      if (m > EDGE_FLOOR) cand.push([m, x, y]);
    }
  }
  cand.sort((a, b) => b[0] - a[0]);
  const maxMag = cand.length ? cand[0][0] : 1;
  const taken = new Uint8Array(n);
  const found = [];
  for (const [m, x, y] of cand) {
    if (found.length >= STROKE_MAX) break;
    let near = false;
    for (let dy = -EDGE_GAP; dy <= EDGE_GAP && !near; dy++) {
      for (let dx = -EDGE_GAP; dx <= EDGE_GAP; dx++) {
        const tx = x + dx;
        const ty = y + dy;
        if (tx >= 0 && ty >= 0 && tx < aw && ty < ah && taken[ty * aw + tx]) {
          near = true;
          break;
        }
      }
    }
    if (near) continue;
    taken[y * aw + x] = 1;
    const i = y * aw + x;
    const g = Math.hypot(gradX[i], gradY[i]) || 1;
    const len = (4 + rnd() * 4) / aw;
    found.push({
      x: x / aw,
      y: y / ah,
      dx: (-gradY[i] / g) * len,
      dy: (gradX[i] / g) * len,
      a: 0.34 + 0.5 * (m / maxMag),
      w: m / maxMag > 0.5 ? 2.2 : 1.4,
      j: (rnd() - 0.5) * 2.4,
    });
  }
  found.sort((a, b) => a.y + a.j * 0.004 - (b.y + b.j * 0.004));
  return found;
}

function draw() {
  const p = clamp01(progress);
  const ghost = GHOST_ALPHA * (1 - smooth((p - GHOST_FADE_START) / (GHOST_FADE_END - GHOST_FADE_START)));
  const frac = Math.min(1, SEED_STROKES + (1 - SEED_STROKES) * smooth(p / TRACE_END));

  ctx.clearRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(112, 96, 70, 0.55)';
  ctx.lineWidth = 1;
  ctx.strokeRect(plate.x + 0.5, plate.y + 0.5, plate.w - 1, plate.h - 1);

  if (ghostCanvas && ghost > 0.004) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(plate.x + 2, plate.y + 2, plate.w - 4, plate.h - 4);
    ctx.clip();
    ctx.globalAlpha = ghost;
    ctx.drawImage(ghostCanvas, plate.x, plate.y, plate.w, plate.h);
    ctx.restore();
  }

  if (strokes.length) {
    const count = Math.round(frac * strokes.length);
    ctx.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const s = strokes[i];
      ctx.strokeStyle = `rgba(54, 52, 58, ${s.a})`;
      ctx.lineWidth = s.w;
      const x = plate.x + s.x * plate.w + s.j;
      const y = plate.y + s.y * plate.h + s.j * 0.6;
      const hx = (s.dx * plate.w) / 2;
      const hy = (s.dy * plate.h) / 2;
      ctx.beginPath();
      ctx.moveTo(x - hx, y - hy);
      ctx.lineTo(x + hx, y + hy);
      ctx.stroke();
    }
  }

  traceNum.textContent = `${String(Math.round(frac * 100)).padStart(3, '0')}%`;
  traceBar.style.transform = `scaleX(${frac.toFixed(3)})`;
  const ghostShare = clamp01(ghost / GHOST_ALPHA);
  ghostNum.textContent = `${String(Math.round(ghostShare * 100)).padStart(3, '0')}%`;
  ghostBar.style.transform = `scaleX(${ghostShare.toFixed(3)})`;
}

layout();
draw();

const img = new Image();
img.onload = () => {
  ghostCanvas = buildGhost(img);
  strokes = buildStrokes(img);
  draw();
};
img.src = PHOTO;

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    progress = self.progress;
    draw();
  },
});

window.addEventListener('resize', () => {
  layout();
  draw();
});
