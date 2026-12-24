/**
 * Preloader tiles become hero. Twelve tiles fill in a diagonal wave while a counter runs to
 * 100; at 100 the same twelve tiles fly into an asymmetric bento grid, grow into the hero's
 * panels, and the images fade in inside them. Every frame is a pure function of the clock,
 * which starts when the fonts are ready — the same zero the gate's captures measure from.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOAD_END = 1.35; // counter reaches 100 and every tile is filled
const FLY0 = 1.5; // first tile leaves the grid
const FLY_DUR = 0.65; // seconds one tile is in flight
const FLY_STAG = 0.028; // stagger between tiles in the wave order
const SLOT_IN = [1.5, 1.7]; // bento slot outlines appear
const CNT_OUT = [1.5, 1.68]; // counter fades away
const LBL_IN = [1.56, 1.76];
const LBL_OUT = [2.28, 2.44];
const HEAD_IN = [2.25, 2.5]; // hero headline fades in on its panel
const IMG_IN = [2.3, 2.56]; // images fade in inside the panels
const CAP_IN = [2.4, 2.62]; // bottom caption arrives
// -----------------------------------------------------------------------------------------------

const W = 1280,
  H = 720;
const GROUND = '#26221b',
  SAND = '#e2cfa4',
  ORANGE = '#e2661e',
  BLACK = '#151009';
const SAND_DIM = 'rgba(226, 207, 164, 0.35)';
const SAND_MID = 'rgba(226, 207, 164, 0.68)';
const TILE = 120,
  PITCH = 136,
  GX0 = 376,
  GY0 = 110;

// Bento slots: a 2x2 hero plus eleven panels on a 5x3 base.
const slots = [
  [90, 120, 430, 342],
  [534, 120, 208, 164], [756, 120, 208, 164], [978, 120, 208, 164],
  [534, 298, 208, 164], [756, 298, 208, 164], [978, 298, 208, 164],
  [90, 476, 208, 164], [312, 476, 208, 164], [534, 476, 208, 164], [756, 476, 208, 164], [978, 476, 208, 164],
];
// Tile i (4x3 loading grid) lands in slot SLOT_FOR[i].
const SLOT_FOR = [0, 1, 2, 3, 7, 4, 5, 6, 8, 9, 10, 11];
// Diagonal wave order across the grid.
const ORDER = [0, 1, 4, 2, 5, 8, 3, 6, 9, 7, 10, 11];
const RANK = ORDER.reduce((m, v, r) => ((m[v] = r), m), []);
const ORANGE_TILES = new Set([1, 7, 8, 10]);
// Panels that carry an image (keyed by slot index).
const IMG_SLOT = {
  1: 'abstract-02.jpg', 2: 'abstract-03.jpg', 3: 'abstract-04.jpg',
  5: 'abstract-05.jpg', 8: 'abstract-07.jpg', 10: 'abstract-08.jpg', 11: 'abstract-01.jpg',
};
// Geometric vector patterns drawn into the four non-photo bento panels once landed.
function drawSunburst(x, y, w, h, ink) {
  const cx = x + w * 0.5;
  const cy = y + h * 0.5;
  const rays = 18;
  const rInner = Math.min(w, h) * 0.14;
  const rOuter = Math.hypot(w, h) * 0.55;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * rInner, cy + Math.sin(a) * rInner);
    ctx.lineTo(cx + Math.cos(a) * rOuter, cy + Math.sin(a) * rOuter);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, rInner * 0.65, 0, Math.PI * 2);
  ctx.fillStyle = ink;
  ctx.fill();
}

function drawSteps(x, y, w, h, ink) {
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  const count = 6;
  const dx = w / count;
  const dy = h / count;
  for (let i = 0; i < count; i++) {
    ctx.beginPath();
    ctx.moveTo(x + i * dx, y + h);
    ctx.lineTo(x + i * dx, y + h - (i + 1) * dy);
    ctx.lineTo(x + w, y + h - (i + 1) * dy);
    ctx.stroke();
  }
}

function drawChevrons(x, y, w, h, ink) {
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  const rows = 5;
  const step = h / (rows + 1);
  for (let i = 1; i <= rows; i++) {
    const yy = y + i * step;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.18, yy + 10);
    ctx.lineTo(x + w * 0.5, yy - 10);
    ctx.lineTo(x + w * 0.82, yy + 10);
    ctx.stroke();
  }
}

function drawPlusGrid(x, y, w, h, ink) {
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  const cols = 4;
  const rows = 3;
  const arm = 7;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = x + ((c + 0.5) / cols) * w;
      const cy = y + ((r + 0.5) / rows) * h;
      ctx.beginPath();
      ctx.moveTo(cx - arm, cy);
      ctx.lineTo(cx + arm, cy);
      ctx.moveTo(cx, cy - arm);
      ctx.lineTo(cx, cy + arm);
      ctx.stroke();
    }
  }
}

// The four panels that carry a drawn pattern instead of a photo (keyed by slot index),
// each with its corner index caption and ink color.
const PATTERNS = {
  4: { label: '06', ink: 'rgba(21, 16, 9, 0.72)', draw: drawSunburst },
  6: { label: '08', ink: 'rgba(21, 16, 9, 0.75)', draw: drawSteps },
  7: { label: '05', ink: 'rgba(21, 16, 9, 0.72)', draw: drawChevrons },
  9: { label: '10', ink: 'rgba(21, 16, 9, 0.75)', draw: drawPlusGrid },
};

const IMGS = {};
Object.values(IMG_SLOT).forEach((n) => {
  const im = new Image();
  im.src = '/assets/' + n;
  IMGS[n] = im;
});

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const eio = (u) => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2);
const win = (t, a, b) => clamp01((t - a) / (b - a));

function fit() {
  const s = Math.min(window.innerWidth / W, window.innerHeight / H);
  stage.style.setProperty('--s', String(s));
}
window.addEventListener('resize', fit);
fit();

document.fonts.load('800 150px "Mona Sans Var"');
document.fonts.load('800 52px "Mona Sans Var"');
document.fonts.load('600 13px "Inter Var"');
document.fonts.load('400 17px "Inter Var"');

let t0 = null;
document.fonts.ready.then(() => {
  t0 = performance.now();
});

function roundRectPath(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(1, w), Math.max(1, h), r);
}

function drawCover(im, x, y, w, h) {
  const iw = im.naturalWidth,
    ih = im.naturalHeight;
  if (!iw || !ih) return;
  const sc = Math.max(w / iw, h / ih);
  ctx.drawImage(im, x + (w - iw * sc) / 2, y + (h - ih * sc) / 2, Math.max(8, iw * sc), Math.max(8, ih * sc));
}

function render(t) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = GROUND;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = SAND_MID;
  ctx.font = '600 13px "Inter Var", sans-serif';
  ctx.letterSpacing = '4px';
  ctx.fillText('PORTFOLIO OF MOTION — ISSUE 13', 64, 90);
  ctx.letterSpacing = '0px';

  const L = clamp01(t / LOAD_END);
  const slotA = win(t, SLOT_IN[0], SLOT_IN[1]);

  // Bento slot outlines, each vanishing as its tile lands.
  slots.forEach((s, si) => {
    const tile = SLOT_FOR.indexOf(si);
    const arr = FLY0 + RANK[tile] * FLY_STAG + FLY_DUR;
    const a = slotA * (1 - win(t, arr - 0.02, arr));
    if (a <= 0.01) return;
    ctx.strokeStyle = `rgba(226, 207, 164, ${0.32 * a})`;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([7, 6]);
    roundRectPath(s[0] + 0.5, s[1] + 0.5, s[2] - 1, s[3] - 1, 10);
    ctx.stroke();
    ctx.setLineDash([]);
  });

  // The twelve tiles: filling, flying, landed.
  for (let i = 0; i < 12; i++) {
    const rank = RANK[i];
    const col = i % 4;
    const row = (i / 4) | 0;
    const g = [GX0 + col * PITCH, GY0 + row * PITCH, TILE, TILE];
    const s = slots[SLOT_FOR[i]];
    const st = FLY0 + rank * FLY_STAG;
    const u = clamp01((t - st) / FLY_DUR);
    let rect;
    let flying = u > 0 && u < 1;
    if (u <= 0) rect = g;
    else if (u >= 1) rect = s;
    else {
      const e = eio(u);
      const gcx = g[0] + 48,
        gcy = g[1] + 48;
      const scx = s[0] + s[2] / 2,
        scy = s[1] + s[3] / 2;
      const cx = gcx + (scx - gcx) * e;
      const cy = gcy + (scy - gcy) * e;
      const w = TILE + (s[2] - TILE) * e;
      const h = TILE + (s[3] - TILE) * e;
      rect = [cx - w / 2, cy - h / 2, w, h];
    }

    const fillStart = rank * 0.068 * LOAD_END;
    const sweep = t >= st ? 1 : clamp01((t - fillStart) / 0.22);
    const colr = ORANGE_TILES.has(i) ? ORANGE : SAND;
    const rad = Math.min(10, rect[2] / 4);

    if (flying) {
      ctx.fillStyle = `rgba(0, 0, 0, ${0.22 * Math.sin(Math.PI * u)})`;
      ctx.beginPath();
      ctx.ellipse(rect[0] + rect[2] / 2, rect[1] + rect[3] + 10, rect[2] * 0.42, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (sweep > 0) {
      const fh = rect[3] * eio(sweep);
      ctx.save();
      roundRectPath(rect[0], rect[1], rect[2], rect[3], rad);
      ctx.clip();
      ctx.fillStyle = colr;
      ctx.fillRect(rect[0], rect[1] + rect[3] - fh, rect[2], fh);
      const imgName = IMG_SLOT[SLOT_FOR[i]];
      const pat = PATTERNS[SLOT_FOR[i]];
      if (imgName) {
        const im = IMGS[imgName];
        const arr = st + FLY_DUR;
        const ia = win(t, IMG_IN[0], IMG_IN[1]) * win(t, arr - 0.05, arr + 0.1);
        if (im && im.complete && ia > 0) {
          ctx.globalAlpha = ia;
          drawCover(im, rect[0], rect[1], rect[2], rect[3]);
          ctx.globalAlpha = 1;
        }
      } else if (pat) {
        const arr = st + FLY_DUR;
        const pa = win(t, IMG_IN[0], IMG_IN[1]) * win(t, arr - 0.05, arr + 0.1);
        if (pa > 0) {
          ctx.globalAlpha = pa;
          pat.draw(rect[0], rect[1], rect[2], rect[3], pat.ink);
          ctx.globalAlpha = 1;
        }
      }
      ctx.restore();
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
      ctx.lineWidth = 1.5;
      roundRectPath(rect[0] + 0.75, rect[1] + 0.75, rect[2] - 1.5, rect[3] - 1.5, rad);
      ctx.stroke();
    } else {
      ctx.strokeStyle = SAND_DIM;
      ctx.lineWidth = 1.5;
      roundRectPath(g[0] + 0.5, g[1] + 0.5, TILE - 1, TILE - 1, 8);
      ctx.stroke();
    }
  }

  // Index chips on the solid pattern panels, once they have landed.
  Object.entries(PATTERNS).forEach(([siKey, pat]) => {
    const si = Number(siKey);
    const tile = SLOT_FOR.indexOf(si);
    const arr = FLY0 + RANK[tile] * FLY_STAG + FLY_DUR;
    const a = win(t, arr, arr + 0.25);
    if (a <= 0) return;
    const s = slots[si];
    ctx.globalAlpha = a;
    roundRectPath(s[0] + 14, s[1] + 14, 44, 24, 6);
    ctx.fillStyle = 'rgba(21, 16, 9, 0.85)';
    ctx.fill();
    ctx.fillStyle = SAND;
    ctx.font = '700 12px "Inter Var", sans-serif';
    ctx.fillText(pat.label, s[0] + 24, s[1] + 31);
    ctx.globalAlpha = 1;
  });

  // Hero headline on its panel.
  const heroA = win(t, HEAD_IN[0], HEAD_IN[1]);
  if (heroA > 0) {
    const s = slots[0];
    ctx.globalAlpha = heroA;
    ctx.fillStyle = BLACK;
    ctx.font = '800 52px "Mona Sans Var", sans-serif';
    ctx.fillText('Field Notes', s[0] + 36, s[1] + 88);
    ctx.fillText('on Motion', s[0] + 36, s[1] + 148);
    ctx.fillStyle = ORANGE;
    ctx.fillRect(s[0] + 38, s[1] + 170, 64, 8);
    ctx.fillStyle = '#3a3226';
    ctx.font = '400 17px "Inter Var", sans-serif';
    ctx.fillText('Twelve tiles leave the loader and take', s[0] + 36, s[1] + 216);
    ctx.fillText('their places in the hero grid.', s[0] + 36, s[1] + 242);
    ctx.globalAlpha = 1;
  }

  // Counter while loading.
  const cntA = 1 - win(t, CNT_OUT[0], CNT_OUT[1]);
  if (cntA > 0) {
    ctx.globalAlpha = cntA;
    ctx.textAlign = 'center';
    ctx.fillStyle = SAND;
    ctx.font = '800 170px "Mona Sans Var", sans-serif';
    ctx.fillText(String(Math.round(L * 100)).padStart(3, '0'), 640, 648);
    ctx.fillStyle = SAND_DIM;
    ctx.font = '600 13px "Inter Var", sans-serif';
    ctx.letterSpacing = '4px';
    ctx.fillText('TWELVE TILES LOADING', 640, 692);
    ctx.letterSpacing = '0px';
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }

  // Building label during the flight.
  const lbA = win(t, LBL_IN[0], LBL_IN[1]) * (1 - win(t, LBL_OUT[0], LBL_OUT[1]));
  if (lbA > 0) {
    ctx.globalAlpha = lbA;
    ctx.textAlign = 'center';
    ctx.fillStyle = SAND;
    ctx.font = '700 16px "Inter Var", sans-serif';
    ctx.letterSpacing = '3px';
    ctx.fillText('BUILDING THE HERO — TWELVE PANELS', 640, 600);
    ctx.letterSpacing = '0px';
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }

  // Bottom caption once settled.
  const capA = win(t, CAP_IN[0], CAP_IN[1]);
  if (capA > 0) {
    ctx.globalAlpha = capA;
    ctx.textAlign = 'center';
    ctx.fillStyle = SAND_DIM;
    ctx.font = '600 12px "Inter Var", sans-serif';
    ctx.letterSpacing = '3px';
    ctx.fillText('TWELVE TILES · ONE HERO — THE SAME TWELVE, RESETTLED', 640, 682);
    ctx.letterSpacing = '0px';
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }
}

const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const SETTLED_T = 3.2;

function frame(now) {
  const t = REDUCED_MOTION ? SETTLED_T : t0 == null ? 0 : Math.max(0, (now - t0) / 1000);
  render(t);
  if (!REDUCED_MOTION) requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
