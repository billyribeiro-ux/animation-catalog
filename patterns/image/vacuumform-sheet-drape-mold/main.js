/**
 * Vacuum forming. A scroll-scrubbed cycle: the clamped sheet starts hot and sagging
 * under its own weight, the vacuum draws it down onto a mould built from the
 * photograph's relief — highest crests first, valleys bridged, edges pillow — and it
 * cools into a crisp shell with gloss on the crests. Every drawn value comes from the
 * one scrubbed progress, so the readouts and the drawing always agree.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 430; // scroll track height, in viewport heights
const SAG_MAX = 0.115; // depth of the hot sag bubble, fraction of viewport height
const SHEET_OFFSET = 5; // px the formed shell stands above the mould surface
const STRIPS = 84; // shading strips across the mould face
const OUTER_DROP = 0.7; // how far the edge skirt hangs, fraction of viewport height
const PILLOW = 30; // pillow bulge depth at the clamped edges, px
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const tempEl = document.querySelector('[data-temp]');
const vacEl = document.querySelector('[data-vac]');
const stageEl = document.querySelector('[data-stage]');
const stepEls = [...document.querySelectorAll('[data-steps] li')];

const proxy = { p: 0 };
let W = 1;
let H = 1;
let clampR = {};
let mould = {};
let plinthTop = 0;
let floorY = 0;
let MAXGAP = 1;

const img = new Image();
img.src = '/assets/abstract-05.jpg';
img.onload = () => {
  draw(proxy.p);
};

// The mould's relief: rolling crests, like the dunes in the photograph.
const CRESTS = [
  [0.2, 0.09, 0.15],
  [0.45, 0.12, 0.17],
  [0.72, 0.07, 0.14],
  [0.92, 0.05, 0.1],
];
function crestH(u) {
  let h = 0.155;
  for (const [c, a, w] of CRESTS) h += a * Math.exp(-(((u - c) / w) ** 2));
  return h;
}

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ss = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => [
  Math.round(lerp(a[0], b[0], t)),
  Math.round(lerp(a[1], b[1], t)),
  Math.round(lerp(a[2], b[2], t)),
  lerp(a[3], b[3], t),
];
const rgba = (c) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${c[3].toFixed(3)})`;

const FILL_HOT = [232, 146, 52, 0.3];
const FILL_COLD = [198, 209, 217, 0.34];
const STROKE_HOT = [214, 118, 32, 0.95];
const STROKE_COLD = [86, 106, 122, 0.95];
const GRID_HOT = [214, 118, 32, 0.3];
const GRID_COLD = [86, 106, 122, 0.3];

function measure() {
  W = Math.max(320, window.innerWidth);
  H = Math.max(320, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  floorY = 0.915 * H;
  plinthTop = floorY - 0.075 * H;
  clampR = { x0: 0.44 * W, x1: 0.89 * W, y: 0.3 * H, h: 0.034 * H };
  mould = { x0: 0.47 * W, x1: 0.86 * W };
  clampBottom = clampR.y + clampR.h;
  MAXGAP = 1;
  for (let x = mould.x0; x <= mould.x1; x += 8) {
    MAXGAP = Math.max(MAXGAP, mouldTopY(x) - sagY(x));
  }
}

let clampBottom = 0;
const mw = () => mould.x1 - mould.x0;

function sagY(x) {
  const uC = (x - clampR.x0) / (clampR.x1 - clampR.x0);
  const dome = Math.sin(Math.PI * clamp01(uC));
  return clampBottom + 4 + SAG_MAX * H * dome;
}

function mouldTopY(x) {
  const u = clamp01((x - mould.x0) / mw());
  return plinthTop - crestH(u) * H;
}

function sheetY(x, p) {
  let y;
  if (x >= mould.x0 && x <= mould.x1) {
    const gap = mouldTopY(x) - sagY(x);
    const k = 0.04 + 0.82 * clamp01(gap / MAXGAP);
    const c = ss(k - 0.09, k + 0.09, p);
    y = lerp(sagY(x), mouldTopY(x) - SHEET_OFFSET, c);
  } else {
    const c = ss(0.15, 0.55, p);
    y = lerp(sagY(x), OUTER_DROP * H, c);
  }
  // The sheet seals at the clamp frame and pillows beyond the mould edges.
  const anchorL = mould.x0 - 0.02 * W;
  const anchorR = mould.x1 + 0.02 * W;
  const bulge =
    PILLOW *
    ss(0.3, 0.85, p) *
    (Math.exp(-(((x - anchorL) / 34) ** 2)) + Math.exp(-(((x - anchorR) / 34) ** 2)));
  return y + bulge;
}

function mouldPath() {
  ctx.beginPath();
  ctx.moveTo(mould.x0, plinthTop);
  for (let x = mould.x0; x <= mould.x1; x += 4) {
    ctx.lineTo(x, plinthTop - crestH((x - mould.x0) / mw()) * H);
  }
  ctx.lineTo(mould.x1, plinthTop);
  ctx.closePath();
}

function drawStation(p) {
  // Floor and plinth shadow.
  ctx.strokeStyle = 'rgba(46, 38, 26, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0.4 * W, floorY);
  ctx.lineTo(0.965 * W, floorY);
  ctx.stroke();
  ctx.fillStyle = 'rgba(46, 38, 26, 0.1)';
  ctx.beginPath();
  ctx.ellipse((mould.x0 + mould.x1) / 2, floorY + 7, mw() / 2 + 46, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cage posts behind the mould.
  ctx.fillStyle = 'rgba(51, 43, 32, 0.8)';
  ctx.fillRect(clampR.x0 + 6, clampBottom, 5, plinthTop - clampBottom);
  ctx.fillRect(clampR.x1 - 11, clampBottom, 5, plinthTop - clampBottom);

  // Plinth.
  ctx.fillStyle = '#dcd5c1';
  ctx.fillRect(mould.x0 - 14, plinthTop, mw() + 28, floorY - plinthTop);
  ctx.strokeStyle = 'rgba(46, 38, 26, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(mould.x0 - 14, plinthTop, mw() + 28, floorY - plinthTop);

  // The mould: the photograph wrapped over the relief silhouette.
  const shellOn = ss(0.86, 1, p);
  ctx.save();
  mouldPath();
  ctx.clip();
  if (img.complete && img.naturalWidth > 0) {
    ctx.drawImage(img, mould.x0, plinthTop - 0.31 * H, mw(), 0.31 * H + 2);
  } else {
    const fg = ctx.createLinearGradient(0, plinthTop - 0.31 * H, 0, plinthTop);
    fg.addColorStop(0, '#cdbd92');
    fg.addColorStop(1, '#6b543a');
    ctx.fillStyle = fg;
    ctx.fillRect(mould.x0, plinthTop - 0.32 * H, mw(), 0.32 * H);
  }
  const sw = mw() / STRIPS;
  for (let i = 1; i < STRIPS; i++) {
    const u0 = (i - 0.5) / STRIPS;
    const u1 = (i + 0.5) / STRIPS;
    const slope = (crestH(u1) - crestH(u0)) * H;
    const x = mould.x0 + i * sw;
    if (slope < -0.5) {
      ctx.fillStyle = `rgba(30, 24, 16, ${Math.min(0.32, -slope * 0.02).toFixed(3)})`;
      ctx.fillRect(x, plinthTop - crestH(u1) * H, sw + 0.8, crestH(u1) * H);
    }
  }
  if (shellOn > 0.02) {
    ctx.fillStyle = `rgba(186, 203, 214, ${(0.16 * shellOn).toFixed(3)})`;
    ctx.fillRect(mould.x0, plinthTop - 0.32 * H, mw(), 0.32 * H);
  }
  ctx.restore();

  // Clamp frame with gripping fingers.
  ctx.fillStyle = '#332b20';
  ctx.beginPath();
  ctx.roundRect(clampR.x0, clampR.y, clampR.x1 - clampR.x0, clampR.h, 6);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(clampR.x0, clampR.y, clampR.x1 - clampR.x0, clampR.h, 6);
  ctx.clip();
  ctx.strokeStyle = 'rgba(240, 232, 215, 0.14)';
  ctx.lineWidth = 1.5;
  for (let x = clampR.x0 - 20; x < clampR.x1; x += 14) {
    ctx.beginPath();
    ctx.moveTo(x, clampR.y + clampR.h + 4);
    ctx.lineTo(x + clampR.h, clampR.y - 4);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(70, 58, 42, 0.95)';
  for (let i = 0; i < 8; i++) {
    const x = clampR.x0 + 28 + i * ((clampR.x1 - clampR.x0 - 56) / 7) - 13;
    ctx.beginPath();
    ctx.roundRect(x, clampR.y + clampR.h, 26, 8, 2);
    ctx.fill();
  }
  ctx.font = '500 10px Inter, sans-serif';
  ctx.letterSpacing = '2px';
  ctx.fillStyle = 'rgba(96, 84, 62, 0.9)';
  ctx.textAlign = 'left';
  ctx.fillText('CLAMP FRAME', clampR.x0, clampR.y - 10);
  ctx.letterSpacing = '0px';
}

function drawSheet(p) {
  const q = ss(0.25, 0.8, p);
  const pts = [];
  for (let x = clampR.x0; x <= clampR.x1; x += 4) pts.push([x, sheetY(x, p)]);

  // Membrane fill down to the clamp line.
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (const [x, y] of pts) ctx.lineTo(x, y);
  ctx.lineTo(clampR.x1, clampBottom + 2);
  ctx.lineTo(clampR.x0, clampBottom + 2);
  ctx.closePath();
  ctx.fillStyle = rgba(mix(FILL_HOT, FILL_COLD, q));
  ctx.fill();

  // Warp and weft grid, stretching with the draw.
  ctx.strokeStyle = rgba(mix(GRID_HOT, GRID_COLD, q));
  ctx.lineWidth = 1.2;
  for (let j = 1; j <= 5; j++) {
    const x = clampR.x0 + ((clampR.x1 - clampR.x0) * j) / 6;
    ctx.beginPath();
    ctx.moveTo(x, clampBottom + 3);
    ctx.lineTo(x, sheetY(x, p) - 2);
    ctx.stroke();
  }
  for (const f of [0.4, 0.75]) {
    ctx.beginPath();
    let first = true;
    for (let x = clampR.x0; x <= clampR.x1; x += 8) {
      const y = clampBottom + 4 + (sheetY(x, p) - clampBottom - 4) * f;
      if (first) {
        ctx.moveTo(x, y);
        first = false;
      } else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Sheet thickness edge.
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = rgba(mix(STROKE_HOT, STROKE_COLD, q));
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1] + 6);
  for (const [x, y] of pts) ctx.lineTo(x, y + 6);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // The sheet's own edge, glowing while hot.
  ctx.strokeStyle = rgba(mix(STROKE_HOT, STROKE_COLD, q));
  ctx.lineWidth = 3;
  if (q < 1) {
    ctx.shadowColor = 'rgba(230, 130, 40, 0.75)';
    ctx.shadowBlur = 16 * (1 - q);
  }
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (const [x, y] of pts) ctx.lineTo(x, y);
  ctx.stroke();
  ctx.shadowBlur = 0;
}

function drawEffects(p) {
  // Vacuum arrows on the plinth face, only while the sheet is being drawn down.
  const aA = Math.sin(Math.PI * clamp01((p - 0.12) / 0.72));
  if (aA > 0.02) {
    ctx.strokeStyle = `rgba(46, 38, 26, ${(0.85 * aA).toFixed(3)})`;
    ctx.lineWidth = 2;
    for (const f of [0.25, 0.5, 0.75]) {
      const x = mould.x0 + mw() * f;
      const y0 = plinthTop + 36;
      ctx.beginPath();
      ctx.moveTo(x, y0);
      ctx.lineTo(x, y0 - 16);
      ctx.moveTo(x - 7, y0 - 9);
      ctx.lineTo(x, y0 - 17);
      ctx.lineTo(x + 7, y0 - 9);
      ctx.stroke();
    }
  }

  // Heat shimmer above the hot sag.
  const sA = (1 - ss(0.12, 0.4, p)) * 0.55;
  if (sA > 0.02) {
    ctx.lineWidth = 2;
    for (let k = 0; k < 3; k++) {
      const xk = W * (0.585 + 0.065 * k);
      const yBase = sagY(xk) - 10;
      ctx.strokeStyle = `rgba(139, 99, 38, ${(sA * (0.55 - 0.12 * k)).toFixed(3)})`;
      ctx.beginPath();
      for (let yy = 0; yy <= 60; yy += 6) {
        const x = xk + Math.sin(yy * 0.14 + k * 2.1) * 5;
        if (yy === 0) ctx.moveTo(x, yBase - yy);
        else ctx.lineTo(x, yBase - yy);
      }
      ctx.stroke();
    }
  }

  // Gloss on the cooled shell, following the crests.
  const shellOn = ss(0.86, 1, p);
  if (shellOn > 0.02) {
    ctx.strokeStyle = `rgba(255, 255, 255, ${(0.8 * shellOn).toFixed(3)})`;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    for (const [cu, ca] of CRESTS) {
      const x = mould.x0 + cu * mw();
      const y = plinthTop - (crestH(cu) + 0.006) * H - SHEET_OFFSET;
      const slope = ((crestH(cu + 0.03) - crestH(cu - 0.03)) / (0.06 * mw())) * H;
      const len = 16 + ca * 160;
      ctx.beginPath();
      ctx.moveTo(x - len / 2, y - (slope * len) / 2);
      ctx.lineTo(x + len / 2, y + (slope * len) / 2);
      ctx.stroke();
    }
    ctx.save();
    mouldPath();
    ctx.clip();
    ctx.fillStyle = `rgba(255, 255, 255, ${(0.1 * shellOn).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(mould.x0, plinthTop - 0.31 * H);
    ctx.lineTo(mould.x0 + mw() * 0.42, plinthTop - 0.31 * H);
    ctx.lineTo(mould.x0 + mw() * 0.18, plinthTop);
    ctx.lineTo(mould.x0, plinthTop);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

let lastDom = '';
function updateDom(p) {
  const temp = Math.round(p < 0.5 ? lerp(218, 152, p / 0.5) : lerp(152, 46, (p - 0.5) / 0.5));
  const vac = Math.round(-84 * ss(0.12, 0.6, p));
  const stage = p < 0.28 ? 'Sag' : p < 0.8 ? 'Draw' : 'Set';
  const idx = stage === 'Sag' ? 0 : stage === 'Draw' ? 1 : 2;
  const key = `${temp}|${vac}|${idx}`;
  if (key === lastDom) return;
  lastDom = key;
  tempEl.textContent = `${temp}°C`;
  vacEl.textContent = `${vac} kPa`;
  stageEl.textContent = stage;
  stepEls.forEach((li, i) => li.classList.toggle('on', i === idx));
}

function draw(p) {
  ctx.fillStyle = '#f1ecdf';
  ctx.fillRect(0, 0, W, H);
  drawStation(p);
  drawSheet(p);
  drawEffects(p);
}

const tl = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: true },
  onUpdate() {
    draw(proxy.p);
    updateDom(proxy.p);
  },
});
tl.to(proxy, { p: 1, ease: 'none' }, 0);

window.addEventListener('resize', () => {
  measure();
  draw(proxy.p);
  updateDom(proxy.p);
});

measure();
draw(proxy.p);
updateDom(proxy.p);
