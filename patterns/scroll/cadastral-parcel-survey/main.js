/**
 * County cadastral parcel survey. A township sheet is drawn on canvas: roads and parcel
 * outlines only at the top of the scroll. One scrubbed timeline floods the plots parcel by
 * parcel in a sweep from the far corner — each takes an ownership tint that bleeds in like
 * wet lithograph ink, a survey pin drops at its centroid, larger plots take a stamped survey
 * date, and a wax seal thumps onto the title block once the last plot has settled.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 6; // township grid, columns of blocks
const ROWS = 4; // township grid, rows of blocks
const MARGIN = { x: 0.032, y: 0.05 }; // sheet margin as a fraction of the viewport
const FLOOD_FROM = 0.06; // scroll progress when the first plot floods
const FLOOD_TO = 0.9; // scroll progress when the last plot floods
const FLOOD_DUR = 0.08; // scroll span one flood takes
const PIN_LAG = 0.05; // scroll span after the flood when the pin lands
const STAMP_LAG = 0.07; // scroll span after the flood when the date stamps down
const SEAL = { from: 0.86, to: 0.96 }; // scroll window the wax seal lands in
const TINTS = ['232, 116, 133', '96, 196, 178', '224, 176, 92', '158, 132, 220', '110, 150, 220'];
const SCRUB = 0.7; // seconds the sheet lags behind the scroll
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const plat = document.querySelector('[data-plat]');
const countEl = document.querySelector('[data-count]');
const totalEl = document.querySelector('[data-total]');
const barEl = document.querySelector('[data-bar]');
const sealEl = document.querySelector('[data-seal]');

let W = 1;
let H = 1;
let s = 1;
let grid = null;
let parcels = [];

const rng = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (t) => t * t * (3 - 2 * t);
const backOut = (t) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * ((t - 1) ** 3) + c1 * ((t - 1) ** 2);
};

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  s = H / 720;

  const mx = MARGIN.x * W;
  const my = MARGIN.y * H;
  const cw = (W - 2 * mx) / COLS;
  const ch = (H - 2 * my) / ROWS;
  grid = { mx, my, cw, ch };

  // The title block occupies the two top-left cells of the same grid.
  plat.style.left = `${mx + 4}px`;
  plat.style.top = `${my + 4}px`;
  plat.style.width = `${cw * 2 - 8}px`;
  plat.style.height = `${ch * 2 - 8}px`;

  // Subdivide every remaining block into two or three parcels.
  const random = rng(21);
  parcels = [];
  const push = (x, y, w, h) =>
    parcels.push({ x, y, w, h, cx: x + w / 2, cy: y + h / 2, t: 0, tint: '', stamp: false, year: 0, rot: 0, label: '' });
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      if (row < 2 && col < 2) continue;
      const x0 = mx + col * cw + 5;
      const y0 = my + row * ch + 5;
      const w = cw - 10;
      const h = ch - 10;
      if (random() < 0.32) {
        const along = (col + row) % 2 === 0;
        const c1 = 0.34 + random() * 0.2;
        const c2 = c1 + 0.3 + random() * 0.08;
        if (along) {
          push(x0, y0, w * c1 - 3, h);
          push(x0 + w * c1 + 3, y0, w * (c2 - c1) - 6, h);
          push(x0 + w * c2 + 3, y0, w * (1 - c2) - 3, h);
        } else {
          push(x0, y0, w, h * c1 - 3);
          push(x0, y0 + h * c1 + 3, w, h * (c2 - c1) - 6);
          push(x0, y0 + h * c2 + 3, w, h * (1 - c2) - 3);
        }
      } else {
        const vertical = random() < 0.5;
        const cut = 0.38 + random() * 0.24;
        if (vertical) {
          push(x0, y0, w * cut - 3, h);
          push(x0 + w * cut + 3, y0, w * (1 - cut) - 3, h);
        } else {
          push(x0, y0, w, h * cut - 3);
          push(x0, y0 + h * cut + 3, w, h * (1 - cut) - 3);
        }
      }
    }
  }

  // Flood order: a sweep from the far bottom-right corner back to the title block.
  parcels.sort((a, b) => b.cx + b.cy - (a.cx + a.cy));
  parcels.forEach((parcel, i) => {
    parcel.t = FLOOD_FROM + (FLOOD_TO - FLOOD_FROM) * (i / (parcels.length - 1));
    parcel.tint = TINTS[i % TINTS.length];
    // Only parcels wide enough to hold the whole chip, so a stamp never crosses a parcel line.
    parcel.stamp = parcel.w >= 124 * s && parcel.h >= 80 * s && i % 2 === 0;
    parcel.year = 1886 + ((i * 5) % 36);
    parcel.rot = ((i % 5) - 2) * 1.8;
    parcel.label = `LOT ${1 + ((i * 3) % 14)} · ${parcel.year}`;
  });
  totalEl.textContent = String(parcels.length).padStart(3, '0');
}

function fillParcel(parcel, scale, color) {
  const w2 = parcel.w * scale;
  const h2 = parcel.h * scale;
  ctx.fillStyle = color;
  ctx.fillRect(parcel.cx - w2 / 2, parcel.cy - h2 / 2, w2, h2);
}

function roadLines() {
  const { mx, my, cw, ch } = grid;
  ctx.beginPath();
  for (let i = 0; i <= COLS; i++) {
    const x = mx + i * cw;
    ctx.moveTo(x, my);
    ctx.lineTo(x, my + ROWS * ch);
  }
  for (let j = 0; j <= ROWS; j++) {
    const y = my + j * ch;
    ctx.moveTo(mx, y);
    ctx.lineTo(mx + COLS * cw, y);
  }
  ctx.stroke();
}

function draw(p) {
  ctx.fillStyle = '#0f1620';
  ctx.fillRect(0, 0, W, H);

  // Neat line frame around the sheet.
  ctx.strokeStyle = 'rgba(206, 220, 236, 0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(18 * s, 18 * s, W - 36 * s, H - 36 * s);

  // Roads on the block boundaries, with a dashed survey centreline.
  ctx.strokeStyle = 'rgba(198, 212, 228, 0.32)';
  ctx.lineWidth = 6 * s;
  roadLines();
  ctx.strokeStyle = 'rgba(230, 240, 250, 0.5)';
  ctx.setLineDash([14 * s, 13 * s]);
  ctx.lineWidth = 1;
  roadLines();
  ctx.setLineDash([]);

  // Parcels: outline always, tint bleeding in, pin dropping, date stamping.
  for (const parcel of parcels) {
    ctx.strokeStyle = 'rgba(150, 170, 192, 0.4)';
    ctx.lineWidth = 1;
    ctx.strokeRect(parcel.x, parcel.y, parcel.w, parcel.h);

    const flood = smooth(clamp01((p - parcel.t) / FLOOD_DUR));
    if (flood > 0) {
      const grow = 1 + 0.05 * (1 - flood);
      fillParcel(parcel, grow + 0.05, `rgba(${parcel.tint}, ${(0.2 * flood).toFixed(3)})`);
      fillParcel(parcel, grow, `rgba(${parcel.tint}, ${(0.5 * flood).toFixed(3)})`);
    }

    const pin = backOut(clamp01((p - parcel.t - PIN_LAG) / 0.06));
    if (pin > 0.01) {
      const r = Math.max(0.5, 4.4 * s * pin);
      ctx.beginPath();
      ctx.arc(parcel.cx, parcel.cy, r, 0, Math.PI * 2);
      ctx.fillStyle = '#e0483a';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(parcel.cx, parcel.cy, Math.max(0.2, r * 0.32), 0, Math.PI * 2);
      ctx.fillStyle = '#f6e8d8';
      ctx.fill();
    }

    const stamp = clamp01((p - parcel.t - STAMP_LAG) / 0.07);
    if (parcel.stamp && stamp > 0) {
      ctx.save();
      ctx.translate(parcel.cx, parcel.cy);
      ctx.rotate((parcel.rot * Math.PI) / 180);
      ctx.globalAlpha = smooth(stamp);
      ctx.font = `600 ${Math.round(10.5 * s)}px "Inter Var", sans-serif`;
      ctx.textBaseline = 'middle';
      const tw = ctx.measureText(parcel.label).width;
      ctx.fillStyle = 'rgba(13, 19, 27, 0.62)';
      ctx.fillRect(-tw / 2 - 7 * s, -10 * s, tw + 14 * s, 20 * s);
      ctx.strokeStyle = 'rgba(216, 228, 242, 0.5)';
      ctx.lineWidth = 1;
      ctx.strokeRect(-tw / 2 - 7 * s, -10 * s, tw + 14 * s, 20 * s);
      ctx.fillStyle = 'rgba(222, 232, 246, 0.92)';
      ctx.fillText(parcel.label, -tw / 2, 1);
      ctx.restore();
      ctx.globalAlpha = 1;
    }
  }

  // Counter agrees with the sheet, rail fills, wax seal thumps down last.
  let tinted = 0;
  for (const parcel of parcels) if (p >= parcel.t + FLOOD_DUR) tinted++;
  countEl.textContent = String(tinted).padStart(3, '0');
  barEl.style.transform = `scaleX(${p})`;
  const sealT = clamp01((p - SEAL.from) / (SEAL.to - SEAL.from));
  if (sealT <= 0) gsap.set(sealEl, { opacity: 0, scale: 1.7, rotation: -8 });
  else gsap.set(sealEl, { opacity: Math.min(1, sealT * 2.6), scale: 1.7 - 0.7 * backOut(sealT), rotation: -8 });
}

const state = { p: 0 };
layout();
draw(0);

gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: { trigger: '[data-run]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  onUpdate: () => draw(state.p),
}).to(state, { p: 1, duration: 1 }, 0);

document.fonts.ready.then(() => draw(state.p));
window.addEventListener('resize', () => {
  layout();
  draw(state.p);
});
