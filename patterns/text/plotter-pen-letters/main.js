/**
 * Pen plotter lettering. A single-line alphabet is compiled into pen strokes; the carriage
 * rides the top rail, the arm carries the pen down to the bed, and every stroke is drawn
 * at pen speed while a red registration cross opens each pass. Ink accumulates on a
 * persistent layer; after a hold the sheet fades and the plotter starts over.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PEN_DOWN = 540; // px/s while a stroke is drawn
const PEN_UP = 1200;  // px/s between strokes
const COLS = 7;
const REG = 7;        // half-size of the registration cross, px
const HOLD_S = 1.6;
const FADE_S = 0.9;
const WARMUP_S = 2.0;
const INK = '#2b3550';
const REG_INK = '#c2401f';
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
// ---------------------------------------------------------------------------------------------

// Single-stroke letterforms, normalised: x in 0..0.72 of the cell, y 0 (top) .. 1 (bottom).
const GLYPHS = {
  A: [[[0, 1], [0.36, 0], [0.72, 1]], [[0.13, 0.65], [0.59, 0.65]]],
  B: [[[0, 0], [0, 1]], [[0, 0], [0.42, 0], [0.58, 0.1], [0.58, 0.4], [0.42, 0.5], [0, 0.5]], [[0.42, 0.5], [0.62, 0.62], [0.62, 0.88], [0.42, 1], [0, 1]]],
  C: [[[0.6, 0.12], [0.44, 0], [0.18, 0], [0.02, 0.16], [0.02, 0.84], [0.18, 1], [0.44, 1], [0.6, 0.88]]],
  D: [[[0, 0], [0, 1], [0.38, 1], [0.58, 0.84], [0.58, 0.16], [0.38, 0], [0, 0]]],
  E: [[[0.6, 0], [0, 0], [0, 1], [0.6, 1]], [[0, 0.5], [0.42, 0.5]]],
  F: [[[0.6, 0], [0, 0], [0, 1]], [[0, 0.5], [0.4, 0.5]]],
  G: [[[0.6, 0.12], [0.44, 0], [0.18, 0], [0.02, 0.16], [0.02, 0.84], [0.18, 1], [0.44, 1], [0.6, 0.88], [0.6, 0.56], [0.36, 0.56]]],
  H: [[[0, 0], [0, 1]], [[0.62, 0], [0.62, 1]], [[0, 0.5], [0.62, 0.5]]],
  I: [[[0.04, 0], [0.48, 0]], [[0.26, 0], [0.26, 1]], [[0.04, 1], [0.48, 1]]],
  J: [[[0.46, 0], [0.46, 0.8], [0.32, 1], [0.1, 1], [0.02, 0.84]]],
  K: [[[0, 0], [0, 1]], [[0.58, 0], [0.04, 0.52], [0.58, 1]]],
  L: [[[0, 0], [0, 1], [0.54, 1]]],
  M: [[[0, 1], [0, 0], [0.32, 0.55], [0.64, 0], [0.64, 1]]],
  N: [[[0, 1], [0, 0], [0.62, 1], [0.62, 0]]],
  O: [[[0.22, 0], [0.44, 0], [0.6, 0.16], [0.6, 0.84], [0.44, 1], [0.22, 1], [0.04, 0.84], [0.04, 0.16], [0.22, 0]]],
  P: [[[0, 1], [0, 0], [0.42, 0], [0.58, 0.12], [0.58, 0.38], [0.42, 0.5], [0, 0.5]]],
  Q: [[[0.22, 0], [0.44, 0], [0.6, 0.16], [0.6, 0.84], [0.44, 1], [0.22, 1], [0.04, 0.84], [0.04, 0.16], [0.22, 0]], [[0.4, 0.62], [0.62, 1]]],
  R: [[[0, 1], [0, 0], [0.42, 0], [0.58, 0.12], [0.58, 0.38], [0.42, 0.5], [0, 0.5]], [[0.22, 0.5], [0.6, 1]]],
  S: [[[0.58, 0.14], [0.44, 0], [0.2, 0], [0.04, 0.12], [0.04, 0.34], [0.2, 0.48], [0.42, 0.52], [0.58, 0.66], [0.58, 0.88], [0.42, 1], [0.18, 1], [0.04, 0.86]]],
  T: [[[0, 0], [0.62, 0]], [[0.31, 0], [0.31, 1]]],
  U: [[[0, 0], [0, 0.82], [0.16, 1], [0.46, 1], [0.62, 0.82], [0.62, 0]]],
  V: [[[0, 0], [0.31, 1], [0.62, 0]]],
  W: [[[0, 0], [0.16, 1], [0.32, 0.38], [0.48, 1], [0.64, 0]]],
  X: [[[0, 0], [0.6, 1]], [[0.6, 0], [0, 1]]],
  Y: [[[0, 0], [0.31, 0.52], [0.62, 0]], [[0.31, 0.52], [0.31, 1]]],
  Z: [[[0, 0], [0.62, 0], [0, 1], [0.62, 1]]],
};

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const bed = document.createElement('canvas');
const inkCanvas = document.createElement('canvas');
const bctx = bed.getContext('2d');
const ictx = inkCanvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
let W = 2;
let H = 2;
const paper = { x: 0, y: 0, w: 0, h: 0 };
let railY = 0;
let CELLW = 10;
let CELLH = 13;
let bx = 0;
let by = 0;
let segs = [];
let segI = 0;
let segT = 0;
let penX = 0;
let penY = 0;
let phase = 'draw';
let holdT = 0;
let fadeT = 0;
let inkAlpha = 1;
let letterNow = 0;
const home = { x: 0, y: 0 };

function buildSegs() {
  segs = [];
  let px = home.x;
  let py = home.y;
  const line = (x1, y1, x2, y2, pen, letter, reg) => {
    const len = Math.hypot(x2 - x1, y2 - y1) || 0.001;
    segs.push({ x1, y1, x2, y2, len, pen, letter, reg: !!reg });
  };
  const move = (x, y, letter) => {
    line(px, py, x, y, false, letter);
    px = x;
    py = y;
  };
  const draw = (x, y, letter, reg) => {
    line(px, py, x, y, true, letter, reg);
    px = x;
    py = y;
  };
  LETTERS.split('').forEach((ch, i) => {
    const ox = bx + (i % COLS) * CELLW * 1.3;
    const oy = by + Math.floor(i / COLS) * CELLH * 1.4;
    const rx = ox - 12;
    const ry = oy - 14;
    move(rx - REG, ry, i);
    draw(rx + REG, ry, i, true);
    move(rx, ry - REG, i);
    draw(rx, ry + REG, i, true);
    for (const poly of GLYPHS[ch]) {
      move(ox + poly[0][0] * CELLW, oy + poly[0][1] * CELLH, i);
      for (let k = 1; k < poly.length; k++) draw(ox + poly[k][0] * CELLW, oy + poly[k][1] * CELLH, i);
    }
  });
}

function drawBed() {
  const g = bctx;
  g.clearRect(0, 0, W, H);
  g.fillStyle = '#23262b';
  g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(0, 0, 0, 0.35)';
  g.fillRect(paper.x + 10, paper.y + 14, paper.w, paper.h);
  g.fillStyle = '#f5f3ec';
  g.fillRect(paper.x, paper.y, paper.w, paper.h);
  g.strokeStyle = 'rgba(0, 0, 0, 0.08)';
  g.strokeRect(paper.x + 0.5, paper.y + 0.5, paper.w - 1, paper.h - 1);
  g.strokeStyle = 'rgba(43, 53, 80, 0.06)';
  g.lineWidth = 1;
  g.beginPath();
  for (let x = paper.x + 26; x < paper.x + paper.w; x += 26) {
    g.moveTo(x, paper.y);
    g.lineTo(x, paper.y + paper.h);
  }
  for (let y = paper.y + 26; y < paper.y + paper.h; y += 26) {
    g.moveTo(paper.x, y);
    g.lineTo(paper.x + paper.w, y);
  }
  g.stroke();
  g.strokeStyle = 'rgba(43, 53, 80, 0.15)';
  g.strokeRect(paper.x + 24.5, paper.y + 24.5, paper.w - 49, paper.h - 49);
  g.font = '500 11px ' + MONO;
  g.fillStyle = '#6a7180';
  g.fillText('SINGLE-LINE ALPHABET — 26 PASSES', paper.x + 40, paper.y + 46);
  g.textAlign = 'right';
  g.fillText('AXIOM A4 · 0.4 MM', paper.x + paper.w - 40, paper.y + 46);
  g.textAlign = 'left';
}

function layout() {
  W = Math.max(2, hero.clientWidth);
  H = Math.max(2, hero.clientHeight);
  for (const c of [canvas, bed, inkCanvas]) {
    c.width = Math.round(W * DPR);
    c.height = Math.round(H * DPR);
  }
  for (const c of [ctx, bctx, ictx]) c.setTransform(DPR, 0, 0, DPR, 0, 0);
  paper.x = W * 0.4;
  paper.y = H * 0.15;
  paper.w = Math.min(W * 0.55, 940);
  paper.h = H * 0.74;
  railY = paper.y - 26;
  home.x = paper.x + 24;
  home.y = paper.y + 24;
  const m = 76;
  const unitW = (paper.w - 2 * m) / (COLS + (COLS - 1) * 0.3);
  const unitH = (paper.h - 2 * m) / (4 * 1.32 + 3 * 0.4 * 1.32);
  CELLW = Math.min(unitW, unitH / 1.32);
  CELLH = CELLW * 1.32;
  const blockW = COLS * CELLW + (COLS - 1) * CELLW * 0.3;
  const blockH = 4 * CELLH + 3 * CELLH * 0.4;
  bx = paper.x + (paper.w - blockW) / 2;
  by = paper.y + (paper.h - blockH) / 2;
  buildSegs();
  drawBed();
  // restart the job on the new bed
  segI = 0;
  segT = 0;
  inkAlpha = 1;
  phase = 'draw';
  penX = home.x;
  penY = home.y;
  ictx.clearRect(0, 0, W, H);
}

new ResizeObserver(layout).observe(hero);
layout();

function advance(dt) {
  let remaining = dt;
  let guard = 4000;
  while (remaining > 1e-6 && segI < segs.length && guard-- > 0) {
    const s = segs[segI];
    const speed = s.pen ? PEN_DOWN : PEN_UP;
    const need = (s.len - segT) / speed;
    const t = Math.min(need, remaining);
    const k0 = segT / s.len;
    segT += t * speed;
    const k1 = segT / s.len;
    if (s.pen && k1 > k0) {
      ictx.strokeStyle = s.reg ? REG_INK : INK;
      ictx.lineWidth = 1.6;
      ictx.lineCap = 'round';
      ictx.beginPath();
      ictx.moveTo(s.x1 + (s.x2 - s.x1) * k0, s.y1 + (s.y2 - s.y1) * k0);
      ictx.lineTo(s.x1 + (s.x2 - s.x1) * k1, s.y1 + (s.y2 - s.y1) * k1);
      ictx.stroke();
    }
    penX = s.x1 + (s.x2 - s.x1) * k1;
    penY = s.y1 + (s.y2 - s.y1) * k1;
    letterNow = s.letter;
    remaining -= t;
    if (segT >= s.len - 1e-6) {
      segI++;
      segT = 0;
    }
  }
  if (segI >= segs.length && phase === 'draw') {
    phase = 'hold';
    holdT = 0;
  }
}

function tick(dt) {
  if (phase === 'draw') {
    advance(dt);
  } else if (phase === 'hold') {
    holdT += dt;
    const d = Math.hypot(home.x - penX, home.y - penY);
    const stepLen = PEN_UP * dt;
    if (d > stepLen) {
      penX += ((home.x - penX) / d) * stepLen;
      penY += ((home.y - penY) / d) * stepLen;
    } else {
      penX = home.x;
      penY = home.y;
    }
    if (holdT > HOLD_S) {
      phase = 'fade';
      fadeT = 0;
    }
  } else {
    fadeT += dt;
    inkAlpha = Math.max(0, 1 - fadeT / FADE_S);
    if (fadeT >= FADE_S) {
      ictx.clearRect(0, 0, W, H);
      inkAlpha = 1;
      segI = 0;
      segT = 0;
      letterNow = 0;
      penX = home.x;
      penY = home.y;
      phase = 'draw';
    }
  }
}

for (let i = 0; i < Math.round(WARMUP_S * 60); i++) tick(1 / 60);

let lastT = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - lastT) / 1000);
  lastT = now;
  tick(dt);
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(bed, 0, 0, W, H);
  ctx.globalAlpha = inkAlpha;
  ctx.drawImage(inkCanvas, 0, 0, W, H);
  ctx.globalAlpha = 1;
  // status line
  ctx.font = '500 11px ' + MONO;
  ctx.fillStyle = '#6a7180';
  const seg = segs[segI];
  const label =
    phase === 'draw'
      ? 'PASS ' + String(letterNow + 1).padStart(2, '0') + '/26 — PEN ' + (seg && seg.pen ? 'DOWN' : 'UP')
      : phase === 'hold'
        ? 'JOB COMPLETE — LIFTING PEN'
        : 'CLEARING BED';
  ctx.fillText(label, paper.x + 40, paper.y + paper.h - 22);
  // rail
  ctx.fillStyle = '#3a3e46';
  ctx.beginPath();
  ctx.roundRect(paper.x - 70, railY, paper.w + 140, 8, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(paper.x - 70, railY, paper.w + 140, 1.5);
  // carriage on the rail
  const cxx = Math.max(paper.x - 40, Math.min(paper.x + paper.w + 40, penX));
  ctx.fillStyle = '#cfd4dc';
  ctx.strokeStyle = '#878d96';
  ctx.beginPath();
  ctx.roundRect(cxx - 17, railY - 16, 34, 24, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#878d96';
  ctx.beginPath();
  ctx.arc(cxx - 9, railY - 4, 1.6, 0, Math.PI * 2);
  ctx.arc(cxx + 9, railY - 4, 1.6, 0, Math.PI * 2);
  ctx.fill();
  // arm and pen
  ctx.strokeStyle = '#34383f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cxx, railY + 8);
  ctx.lineTo(penX, penY - 8);
  ctx.stroke();
  const penDown = phase === 'draw' && seg && seg.pen;
  ctx.strokeStyle = '#20242b';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(penX, penY - 24);
  ctx.lineTo(penX, penY - 2);
  ctx.stroke();
  if (penDown) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.10)';
    ctx.beginPath();
    ctx.ellipse(penX + 2, penY + 4, 8, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(penX - 2.5, penY - 2);
  ctx.lineTo(penX + 2.5, penY - 2);
  ctx.lineTo(penX, penY + 3);
  ctx.fill();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
