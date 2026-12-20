/**
 * Acrylic pour cell bloom. Scroll scrubs one pour over a photographic print: a ribbon of
 * the photograph's own palette sweeps the plate, lacy pigment cells bloom outward from the
 * pour line, the thin film between the cell walls clears, and the image glints back through
 * the settled coat. Every frame is a pure function of scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-05.jpg';
const SEED = 11; // randomness for the cell layout
const CELL_COUNT = 78; // pigment cells in the network
const CELL_BIRTH = [0.1, 0.55]; // progress window in which cells ignite
const CELL_GROW = 0.34; // progress a cell takes to reach full size
const RIBBON_END = 0.16; // progress when the pour ribbon finishes its sweep
const FILM_PEAK = 0.5; // progress where the wet film veil is thickest
const FILM_MAX = 0.52; // veil alpha at its thickest
const FILM_END = 0.88; // progress when the films finish clearing
const SETTLE = [0.6, 0.92]; // cells relax to a translucent settled coat
const GLINT = [0.8, 0.96]; // wet sheen sweeping the settled paint
// ----------------------------------------------------------------------------------------------

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (t) => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};
const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const mulberry32 = (s) => () => {
  s |= 0;
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const copyEl = document.querySelector('.copy');
const pourEl = document.querySelector('[data-pour]');
const cellsEl = document.querySelector('[data-cells]');
const filmEl = document.querySelector('[data-film]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let plate = { x: 0, y: 0, w: 1, h: 1 };
let lastP = 0;
let ready = false;
let liveCells = 0;

const rand = mulberry32(SEED);
const palette = [];
const cells = [];
let filmColor = 'rgba(122, 94, 64, 1)';
let pourColor = 'rgb(147, 72, 31)';

const img = new Image();
img.src = IMAGE_SRC;

const boost = ([r, g, b], k) => {
  const m = (Math.max(r, g, b) + Math.min(r, g, b)) / 2;
  const f = (c) => Math.round(Math.min(255, Math.max(0, m + (c - m) * k)));
  return [f(r), f(g), f(b)];
};

function buildPalette() {
  const s = document.createElement('canvas');
  s.width = 64;
  s.height = 40;
  const sc = s.getContext('2d');
  sc.drawImage(img, 0, 0, 64, 40);
  const d = sc.getImageData(0, 0, 64, 40).data;
  let ar = 0;
  let ag = 0;
  let ab = 0;
  let best = 0;
  for (let i = 0; i < 26; i++) {
    const k = (Math.floor(rand() * 40) * 64 + Math.floor(rand() * 64)) * 4;
    const c = [d[k], d[k + 1], d[k + 2]];
    palette.push(boost(c, 1.4));
    ar += c[0];
    ag += c[1];
    ab += c[2];
    const sat = Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]);
    if (sat > best) {
      best = sat;
      pourColor = `rgb(${boost(c, 1.5).join(', ')})`;
    }
  }
  filmColor = `rgba(${Math.round(ar / 26)}, ${Math.round(ag / 26)}, ${Math.round(ab / 26)}, 1)`;
}

function buildCells() {
  const ox = -0.06;
  const oy = 0.1;
  for (let i = 0; i < CELL_COUNT; i++) {
    const u = 0.05 + rand() * 0.9;
    const v = 0.07 + rand() * 0.86;
    const dist = Math.hypot(u - ox, v - oy);
    cells.push({
      u,
      v,
      birth: CELL_BIRTH[0] + (CELL_BIRTH[1] - CELL_BIRTH[0]) * clamp(0.72 * (dist / 1.05) + 0.5 * rand(), 0, 1),
      r: 0.055 + rand() * 0.105,
      stretch: 1 + rand() * 1.15,
      ang: Math.atan2(v - oy, u - ox) + (rand() - 0.5) * 0.8,
      w1: rand() * Math.PI * 2,
      w2: rand() * Math.PI * 2,
      color: palette[Math.floor(rand() * palette.length)],
    });
  }
  cells.sort((a, b) => a.birth - b.birth);
}

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const box = copyEl.getBoundingClientRect();
  const left = Math.max(W * 0.47, box.right + 24);
  plate = {
    x: left,
    y: H * 0.09,
    w: Math.max(80, W - left - Math.round(W * 0.035)),
    h: H * 0.82,
  };
}

function drawCover(image, rect, c = ctx) {
  const s = Math.max(rect.w / image.width, rect.h / image.height);
  const dw = image.width * s;
  const dh = image.height * s;
  c.drawImage(image, rect.x + (rect.w - dw) / 2, rect.y + (rect.h - dh) / 2, dw, dh);
}

function filmAlpha(P) {
  if (P <= 0.06) return 0;
  if (P < FILM_PEAK) return FILM_MAX * smooth((P - 0.06) / (FILM_PEAK - 0.06));
  if (P < FILM_END) return FILM_MAX + (0.04 - FILM_MAX) * smooth((P - FILM_PEAK) / (FILM_END - FILM_PEAK));
  return 0.04;
}

const RIB = [
  [-0.06, 0.1],
  [0.36, 0.0],
  [0.52, 0.52],
  [1.08, 0.44],
];

function ribPoint(t) {
  const a = 1 - t;
  const w0 = a * a * a;
  const w1 = 3 * a * a * t;
  const w2 = 3 * a * t * t;
  const w3 = t * t * t;
  return [
    w0 * RIB[0][0] + w1 * RIB[1][0] + w2 * RIB[2][0] + w3 * RIB[3][0],
    w0 * RIB[0][1] + w1 * RIB[1][1] + w2 * RIB[2][1] + w3 * RIB[3][1],
  ];
}

function drawCell(c, R, settle) {
  const cx = plate.x + c.u * plate.w;
  const cy = plate.y + c.v * plate.h;
  const alpha = 0.9 - 0.4 * settle;
  ctx.beginPath();
  const SEG = 26;
  for (let i = 0; i <= SEG; i++) {
    const ph = (i / SEG) * Math.PI * 2;
    const rr = R * (1 + 0.15 * Math.sin(3 * ph + c.w1) + 0.09 * Math.sin(5 * ph + c.w2));
    const lx = Math.cos(ph) * rr * c.stretch;
    const ly = Math.sin(ph) * rr;
    const x = cx + lx * Math.cos(c.ang) - ly * Math.sin(c.ang);
    const y = cy + lx * Math.sin(c.ang) + ly * Math.cos(c.ang);
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = `rgba(${c.color[0]}, ${c.color[1]}, ${c.color[2]}, ${alpha})`;
  ctx.fill();
  ctx.strokeStyle = `rgba(${Math.round(c.color[0] * 0.45)}, ${Math.round(c.color[1] * 0.45)}, ${Math.round(
    c.color[2] * 0.45
  )}, ${0.55 + 0.35 * settle})`;
  ctx.lineWidth = Math.max(1.2, R * 0.05);
  ctx.stroke();
}

function render(p) {
  lastP = clamp(p, 0, 1);
  const P = lastP;
  ctx.fillStyle = '#f4edde';
  ctx.fillRect(0, 0, W, H);

  // the print, on its matte
  ctx.save();
  ctx.shadowColor = 'rgba(43, 32, 20, 0.3)';
  ctx.shadowBlur = Math.round(30 * (H / 720));
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = '#fbf7ec';
  ctx.fillRect(plate.x - 14, plate.y - 14, plate.w + 28, plate.h + 28);
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.rect(plate.x, plate.y, plate.w, plate.h);
  ctx.clip();

  if (ready) {
    drawCover(img, plate);

    // the wet film veil between the cells
    const film = filmAlpha(P);
    if (film > 0.004) {
      ctx.globalAlpha = film;
      ctx.fillStyle = filmColor;
      ctx.fillRect(plate.x, plate.y, plate.w, plate.h);
      ctx.globalAlpha = 1;
    }

    // the pour ribbon, laid once and left under everything
    const headT = 0.34 + 0.66 * smooth(P / RIBBON_END);
    const ribbonA = Math.max(0.25, 0.95 - 0.62 * smooth((P - RIBBON_END) / (SETTLE[1] - RIBBON_END)));
    if (headT > 0.02) {
      ctx.strokeStyle = pourColor;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalAlpha = ribbonA;
      ctx.lineWidth = Math.min(plate.w, plate.h) * (0.06 + 0.03 * headT);
      ctx.beginPath();
      const N = 40;
      for (let i = 0; i <= N; i++) {
        const pt = ribPoint((i / N) * headT);
        const x = plate.x + pt[0] * plate.w;
        const y = plate.y + pt[1] * plate.h;
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // the cell network
    const settle = smooth((P - SETTLE[0]) / (SETTLE[1] - SETTLE[0]));
    const minDim = Math.min(plate.w, plate.h);
    liveCells = 0;
    for (const c of cells) {
      const g = (P - c.birth) / CELL_GROW;
      if (g <= 0) continue;
      const R = c.r * minDim * easeOutCubic(g);
      if (R < 1.5) continue;
      liveCells++;
      drawCell(c, R, settle);
    }

    // a wet sheen sweeping the settled paint, gone before the final frame
    const gl = Math.sin(Math.PI * clamp((P - GLINT[0]) / (GLINT[1] - GLINT[0]), 0, 1)) * 0.42;
    if (gl > 0.02) {
      ctx.save();
      ctx.translate(plate.x + plate.w / 2, plate.y + plate.h / 2);
      ctx.rotate(-0.32);
      const gw = plate.w * 0.18;
      const grad = ctx.createLinearGradient(-gw / 2, 0, gw / 2, 0);
      grad.addColorStop(0, 'rgba(255, 251, 240, 0)');
      grad.addColorStop(0.5, `rgba(255, 251, 240, ${gl})`);
      grad.addColorStop(1, 'rgba(255, 251, 240, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(-gw / 2, -plate.h, gw, plate.h * 2);
      ctx.restore();
    }
  } else {
    liveCells = 0;
  }
  ctx.restore();

  pourEl.textContent = `${Math.round(100 * clamp(P / 0.62, 0, 1))}%`;
  cellsEl.textContent = String(liveCells);
  filmEl.textContent = `${Math.round(100 * filmAlpha(P))}%`;
}

layout();
render(0);

img.onload = () => {
  buildPalette();
  buildCells();
  ready = true;
  render(lastP);
};

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    render(self.progress);
  },
});

window.addEventListener('resize', () => {
  layout();
  render(lastP);
});
