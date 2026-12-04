/**
 * Bauhaus geometric poster, dealt live on canvas.
 *
 * Each build generates a fresh four-by-four composition of quarter pies, half discs, discs,
 * rings, bars and triangles in primary pigments on cream, then the figures slide into place
 * one after another from outside their cells. The held poster breathes faintly, the figures
 * slide back out in reverse, and a new composition is dealt.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRID = 4; // modules per side
const ENTER = 0.52; // seconds one figure takes to slide in
const STAGGER = 0.07; // seconds between figures starting
const HOLD = 2.0; // seconds the held poster breathes
const EXIT = 0.7; // seconds one figure takes to slide out
const EXIT_STAGGER = 0.07; // seconds between figures leaving
const GAP = 0.35; // beat between the last exit and the next build
const RED = '#d93a2b';
const BLUE = '#2b5aa6';
const YELLOW = '#e9b32a';
const BLACK = '#1c1712';
const WALL = '#eee3cb';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readModules = document.querySelector('[data-read-modules]');
const readSeq = document.querySelector('[data-read-seq]');
const readPhase = document.querySelector('[data-read-phase]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1, height = 1, px = 0, py = 0, ps = 200, cellSize = 50;
let figures = [];
let seq = 0;
let buildStart = 0, holdStart = 0, exitStart = 0, resetAt = 0;
let rand = Math.random;
let lastSeq = '', lastPhase = '';

const MOTIFS = ['pie', 'half', 'disc', 'ring', 'bar', 'tri'];
const MOTIF_WEIGHTS = [0.22, 0.18, 0.16, 0.13, 0.17, 0.14];
const DIRS = [
  [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1],
];

function pick(list, weights) {
  let total = 0;
  for (let i = 0; i < weights.length; i++) total += weights[i];
  let r = rand() * total;
  for (let i = 0; i < list.length; i++) {
    r -= weights[i];
    if (r <= 0) return list[i];
  }
  return list[list.length - 1];
}

function deal(now) {
  let seed = (Math.random() * 0xffffffff) >>> 0;
  rand = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const order = [];
  for (let i = 0; i < GRID * GRID; i++) order.push(i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = (rand() * (i + 1)) | 0;
    const t = order[i];
    order[i] = order[j];
    order[j] = t;
  }
  figures = [];
  for (let i = 0; i < GRID * GRID; i++) {
    if (rand() < 0.13) continue; // leave a few cells empty
    const dir = DIRS[(rand() * DIRS.length) | 0];
    figures.push({
      i: i % GRID,
      j: (i / GRID) | 0,
      motif: pick(MOTIFS, MOTIF_WEIGHTS),
      color: pick([RED, BLUE, BLACK, YELLOW], [0.3, 0.3, 0.24, 0.16]),
      rot: (rand() * 4) | 0,
      dir,
      outDir: DIRS[(rand() * DIRS.length) | 0],
      enterAt: now + 0.1 + order[i] * STAGGER,
      exitDelay: order[i] * EXIT_STAGGER,
    });
  }
  seq++;
  buildStart = now + 0.1;
  holdStart = buildStart + (GRID * GRID - 1) * STAGGER + ENTER;
  exitStart = holdStart + HOLD;
  resetAt = exitStart + (GRID * GRID - 1) * EXIT_STAGGER + EXIT + GAP;
}

const easeOutCubic = (p) => 1 - (1 - p) * (1 - p) * (1 - p);
const easeInCubic = (p) => p * p * p;
const clamp01 = (p) => Math.max(0, Math.min(1, p));

function drawFigure(f, ox, oy, alpha) {
  const cx = px + (f.i + 0.5) * cellSize + ox;
  const cy = py + (f.j + 0.5) * cellSize + oy;
  const h = cellSize * 0.5;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalAlpha *= alpha;
  if (f.motif === 'disc' || f.motif === 'ring') {
    ctx.fillStyle = f.color;
    if (f.motif === 'disc') {
      ctx.beginPath();
      ctx.arc(0, 0, h * 0.86, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = f.color;
      ctx.lineWidth = cellSize * 0.16;
      ctx.beginPath();
      ctx.arc(0, 0, h * 0.6, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else {
    ctx.rotate((f.rot * Math.PI) / 2);
    ctx.fillStyle = f.color;
    if (f.motif === 'pie') {
      ctx.beginPath();
      ctx.moveTo(-h, -h);
      ctx.lineTo(h, -h);
      ctx.arc(-h, -h, cellSize, 0, Math.PI / 2);
      ctx.closePath();
      ctx.fill();
    } else if (f.motif === 'half') {
      ctx.beginPath();
      ctx.moveTo(-h, h);
      ctx.arc(0, h, h, Math.PI, Math.PI * 2, false);
      ctx.closePath();
      ctx.fill();
    } else if (f.motif === 'bar') {
      ctx.beginPath();
      ctx.roundRect(-h * 0.96, -h * 0.26, h * 1.92, h * 0.52, h * 0.26);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(-h, h);
      ctx.lineTo(h, h);
      ctx.lineTo(-h, -h);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

function render(now) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = WALL;
  ctx.fillRect(0, 0, width, height);

  // crop marks framing the poster
  ctx.strokeStyle = 'rgba(28, 23, 18, 0.65)';
  ctx.lineWidth = 2;
  const m = 10, L = 16;
  ctx.beginPath();
  ctx.moveTo(px - m - L, py - m);
  ctx.lineTo(px - m, py - m);
  ctx.lineTo(px - m, py - m - L);
  ctx.moveTo(px + ps + m, py - m - L);
  ctx.lineTo(px + ps + m, py - m);
  ctx.lineTo(px + ps + m + L, py - m);
  ctx.moveTo(px + ps + m + L, py + ps + m);
  ctx.lineTo(px + ps + m, py + ps + m);
  ctx.lineTo(px + ps + m, py + ps + m + L);
  ctx.moveTo(px - m, py + ps + m + L);
  ctx.lineTo(px - m, py + ps + m);
  ctx.lineTo(px - m - L, py + ps + m);
  ctx.stroke();

  // the held poster breathes faintly about its centre
  const breathe = now >= holdStart && now < exitStart ? 1 + 0.013 * Math.sin((now - holdStart) * 2.2) : 1;
  ctx.save();
  ctx.translate(px + ps / 2, py + ps / 2);
  ctx.scale(breathe, breathe);
  ctx.translate(-(px + ps / 2), -(py + ps / 2));

  for (const f of figures) {
    const ep = clamp01((now - f.enterAt) / ENTER);
    if (ep <= 0) continue;
    const xp = clamp01((now - exitStart - f.exitDelay) / EXIT);
    if (xp >= 1) continue;
    const glide = easeOutCubic(ep) - easeInCubic(xp);
    const ox = -f.dir[0] * cellSize * 1.6 * glide;
    const oy = -f.dir[1] * cellSize * 1.6 * glide;
    const alpha = Math.min(1, ep * 4) * (1 - easeInCubic(xp));
    drawFigure(f, ox, oy, alpha);
  }
  ctx.restore();

  const label = now < holdStart ? 'building' : now < exitStart ? 'holding' : 'clearing';
  const sq = String(seq).padStart(4, '0');
  if (sq !== lastSeq) {
    readSeq.textContent = sq;
    lastSeq = sq;
  }
  if (label !== lastPhase) {
    readPhase.textContent = label;
    lastPhase = label;
  }
}

function update(now) {
  if (now >= resetAt) deal(now);
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ps = Math.min(width, height) * 0.66;
  cellSize = ps / GRID;
  px = width * 0.56 - ps / 2;
  py = height * 0.54 - ps / 2;
}

new ResizeObserver(layout).observe(hero);
layout();
deal(performance.now() / 1000);
render(performance.now() / 1000);

let lastMs = performance.now();
function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.34, Math.max(0, (nowMs - lastMs) / 1000));
  lastMs = nowMs;
  update(now);
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
