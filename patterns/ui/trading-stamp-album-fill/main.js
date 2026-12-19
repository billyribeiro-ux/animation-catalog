/**
 * Trading-stamp album fill. The whole desk scene is a pure function of a looping clock:
 * stamps peel off a gummed sheet on the left page, arc across the gutter and press into
 * the album grid row by row with a gum sheen; when the page is full it turns to a fresh
 * grid and a new sheet restocks, then the loop fades and starts again.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 7.45; // seconds of the whole loop
const FILL_START = 0.95; // when the first stamp peels off the sheet
const PACE = 0.17; // seconds between two stamps of page 1
const FLIGHT = 0.45; // seconds a stamp spends in the air (page 1)
const TURN_AT = 3.38; // when the full page starts turning
const TURN_DUR = 1.2; // seconds the turn takes
const RESTOCK = 4.75; // when sheet two fades in on the turned page
const FILL2_START = 5.2; // when page 2 starts filling
const PACE2 = 0.13; // seconds between two stamps of page 2
const FLIGHT2 = 0.42; // seconds a stamp spends in the air (page 2)
const FADE_AT = 7.15; // when the loop fade-out begins
const COLS = 3; // grid columns (and sheet columns)
const ROWS = 4; // grid rows (and sheet rows)
// ---------------------------------------------------------------------------------------------

const INK = '#1e6b3e';
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const readout = document.querySelector('[data-readout]');
const ctx = canvas.getContext('2d');

const NN = (v) => String(v).padStart(2, '0');
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const N = COLS * ROWS;
const land = (i, second) => (second ? FILL2_START + FLIGHT2 : FILL_START + FLIGHT) + i * (second ? PACE2 : PACE);
const start = (i, second) => land(i, second) - (second ? FLIGHT2 : FLIGHT);
const countLanded = (t, second) => {
  let n = 0;
  for (let i = 0; i < N; i++) if (land(i, second) <= t) n++;
  return n;
};

let W = 1;
let H = 1;
let S = 1;
const G = {};

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  S = Math.max(0.7, Math.min(1.3, Math.min(W / 1280, H / 720)));

  const left = W * 0.395;
  const right = W - 30;
  const bwMax = right - left;
  let bw = Math.min(bwMax, H * 0.8 * 1.36);
  let bh = bw / 1.36;
  if (bh > H * 0.8) {
    bh = H * 0.8;
    bw = bh * 1.36;
  }
  G.bx = left + (bwMax - bw) / 2;
  G.by = (H - bh) / 2;
  G.bw = bw;
  G.bh = bh;
  G.gutter = G.bx + bw / 2;
  const inset = 13 * S;
  G.pageX = G.bx + inset;
  G.pageY = G.by + inset;
  G.pageW = bw / 2 - inset - 2;
  G.pageH = bh - inset * 2;

  const gap = 16 * S;
  const gridW = G.pageW * 0.84;
  const gridH = G.pageH * 0.68;
  G.gap = gap;
  G.cellW = (gridW - (COLS - 1) * gap) / COLS;
  G.cellH = (gridH - (ROWS - 1) * gap) / ROWS;
  G.gx = G.gutter + (G.pageW - gridW) / 2;
  G.gy = G.pageY + G.pageH * 0.17;

  let sw = G.cellW - 12 * S;
  let sh = sw / 1.263;
  if (sh > G.cellH - 10 * S) {
    sh = G.cellH - 10 * S;
    sw = sh * 1.263;
  }
  G.stampW = sw;
  G.stampH = sh;

  G.sheetW = G.pageW * 0.8;
  G.sheetPad = 14 * S;
  G.sgap = 9 * S;
  G.sW = (G.sheetW - G.sheetPad * 2 - (COLS - 1) * G.sgap) / COLS;
  G.sH = G.sW / 1.263;
  G.sheetHeader = 24 * S;
  G.sheetH = G.sheetHeader + ROWS * G.sH + (ROWS - 1) * G.sgap + G.sheetPad * 2;
  G.sheetX = G.pageX + (G.pageW - G.sheetW) / 2;
  G.sheetY = G.pageY + (G.pageH - G.sheetH) / 2 + 4 * S;
}

const cellCenter = (i) => ({
  x: G.gx + (i % COLS) * (G.cellW + G.gap) + G.cellW / 2,
  y: G.gy + ((i / COLS) | 0) * (G.cellH + G.gap) + G.cellH / 2,
});
const sheetCenter = (i) => ({
  x: G.sheetX + G.sheetPad + (i % COLS) * (G.sW + G.sgap) + G.sW / 2,
  y: G.sheetY + G.sheetHeader + ((i / COLS) | 0) * (G.sH + G.sgap) + G.sH / 2,
});

// --- Sprites: one stamp design, with gum-sheen variants ---------------------------------------
let SPR = null;
let t0 = null;

function buildSprites() {
  const d = 2;
  const w = 96 * d;
  const h = 76 * d;
  const base = document.createElement('canvas');
  base.width = w;
  base.height = h;
  const c = base.getContext('2d');

  // stamp body, then punch the perforation holes
  c.fillStyle = '#f8f4e7';
  c.beginPath();
  c.roundRect(3 * d, 3 * d, w - 6 * d, h - 6 * d, 3 * d);
  c.fill();
  c.globalCompositeOperation = 'destination-out';
  const r = 2.6 * d;
  const stepP = 9.5 * d;
  const punch = (x, y) => {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  };
  for (let x = stepP / 2; x < w; x += stepP) {
    punch(x, 3 * d);
    punch(x, h - 3 * d);
  }
  for (let y = stepP / 2; y < h; y += stepP) {
    punch(3 * d, y);
    punch(w - 3 * d, y);
  }
  c.globalCompositeOperation = 'source-over';

  // green ink design: double frame, shield crest, value
  c.strokeStyle = INK;
  c.lineWidth = 1.4 * d;
  c.strokeRect(10 * d, 10 * d, w - 20 * d, h - 20 * d);
  c.lineWidth = 0.7 * d;
  c.strokeRect(13.5 * d, 13.5 * d, w - 27 * d, h - 27 * d);

  const sw2 = 44 * d;
  const sh2 = 58 * d;
  const sx = w / 2 - sw2 / 2;
  const sy = h / 2 - sh2 / 2 + 3 * d;
  c.fillStyle = '#e4efe0';
  c.strokeStyle = INK;
  c.lineWidth = 1.3 * d;
  c.beginPath();
  c.moveTo(sx, sy);
  c.lineTo(sx + sw2, sy);
  c.lineTo(sx + sw2, sy + sh2 * 0.55);
  c.quadraticCurveTo(sx + sw2, sy + sh2 * 0.82, sx + sw2 / 2, sy + sh2);
  c.quadraticCurveTo(sx, sy + sh2 * 0.82, sx, sy + sh2 * 0.55);
  c.closePath();
  c.fill();
  c.stroke();
  c.beginPath();
  c.moveTo(sx + 6 * d, sy + sh2 * 0.4);
  c.lineTo(sx + sw2 / 2, sy + sh2 * 0.26);
  c.lineTo(sx + sw2 - 6 * d, sy + sh2 * 0.4);
  c.stroke();
  c.fillStyle = '#175c34';
  c.font = `700 ${Math.round(14 * d)}px 'Inter Var'`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('10', w / 2, sy + sh2 * 0.64);
  c.font = `600 ${Math.round(5.5 * d)}px 'Inter Var'`;
  c.fillStyle = INK;
  c.fillText('T R U S T', w / 2, 17.5 * d);

  // sheen variants: a gloss band sweeping across the gum
  const sheens = [];
  for (let k = 0; k < 10; k++) {
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const cc = cv.getContext('2d');
    cc.drawImage(base, 0, 0);
    const bx0 = (-0.3 + (k / 9) * 1.6) * w;
    const grad = cc.createLinearGradient(bx0 - 14 * d, 0, bx0 + 14 * d, h * 0.45);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.6)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    cc.save();
    cc.beginPath();
    cc.roundRect(3 * d, 3 * d, w - 6 * d, h - 6 * d, 3 * d);
    cc.clip();
    cc.fillStyle = grad;
    cc.fillRect(0, 0, w, h);
    cc.restore();
    sheens.push(cv);
  }
  SPR = { base, sheens };
  if (t0 === null) t0 = performance.now();
}

// --- Scene pieces -----------------------------------------------------------------------------

function drawBookBase() {
  // desk shadow under the book
  ctx.save();
  ctx.translate(G.bx + G.bw / 2, G.by + G.bh + 10 * S);
  ctx.scale(1, 0.16);
  const shg = ctx.createRadialGradient(0, 0, G.bw * 0.18, 0, 0, G.bw * 0.6);
  shg.addColorStop(0, 'rgba(4,12,8,0.5)');
  shg.addColorStop(1, 'rgba(4,12,8,0)');
  ctx.fillStyle = shg;
  ctx.beginPath();
  ctx.arc(0, 0, G.bw * 0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // cover and pages
  ctx.fillStyle = '#1d4a33';
  ctx.beginPath();
  ctx.roundRect(G.bx, G.by, G.bw, G.bh, 14 * S);
  ctx.fill();
  ctx.strokeStyle = '#0d2a1b';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#f2ecd9';
  ctx.beginPath();
  ctx.roundRect(G.pageX, G.pageY, G.pageW, G.pageH, [8 * S, 3 * S, 3 * S, 8 * S]);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(G.gutter + 2, G.pageY, G.pageW - 2, G.pageH, [3 * S, 8 * S, 8 * S, 3 * S]);
  ctx.fill();

  // page-stack lines on the outer edges
  ctx.strokeStyle = 'rgba(96,86,56,0.5)';
  ctx.lineWidth = 1;
  for (let k = 1; k <= 3; k++) {
    ctx.beginPath();
    ctx.moveTo(G.pageX - 2.6 * k * S, G.pageY + 8 * S);
    ctx.lineTo(G.pageX - 2.6 * k * S, G.pageY + G.pageH - 8 * S);
    ctx.moveTo(G.gutter + G.pageW + 2.6 * k * S, G.pageY + 8 * S);
    ctx.lineTo(G.gutter + G.pageW + 2.6 * k * S, G.pageY + G.pageH - 8 * S);
    ctx.stroke();
  }

  // gutter shading
  const gg = ctx.createLinearGradient(G.gutter - 46 * S, 0, G.gutter + 46 * S, 0);
  gg.addColorStop(0, 'rgba(60,50,20,0)');
  gg.addColorStop(0.5, 'rgba(60,50,20,0.2)');
  gg.addColorStop(1, 'rgba(60,50,20,0)');
  ctx.fillStyle = gg;
  ctx.fillRect(G.gutter - 46 * S, G.pageY, 92 * S, G.pageH);
}

function drawGridPage(label, placedCount, highlight) {
  // printed grid cells
  ctx.strokeStyle = 'rgba(140,136,110,0.75)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < N; i++) {
    const p = cellCenter(i);
    ctx.beginPath();
    ctx.roundRect(p.x - G.cellW / 2, p.y - G.cellH / 2, G.cellW, G.cellH, 4 * S);
    ctx.stroke();
  }
  if (highlight != null) {
    const p = cellCenter(highlight);
    ctx.fillStyle = 'rgba(30,107,62,0.13)';
    ctx.strokeStyle = 'rgba(30,107,62,0.4)';
    ctx.beginPath();
    ctx.roundRect(p.x - G.cellW / 2 + 1, p.y - G.cellH / 2 + 1, G.cellW - 2, G.cellH - 2, 4 * S);
    ctx.fill();
    ctx.stroke();
  }
  for (let i = 0; i < placedCount; i++) {
    const p = cellCenter(i);
    ctx.drawImage(SPR.base, p.x - G.stampW / 2, p.y - G.stampH / 2, G.stampW, G.stampH);
  }
  ctx.fillStyle = '#9b9781';
  ctx.font = `600 ${Math.max(8, Math.round(9.5 * S))}px 'Inter Var'`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TRADING STAMPS · AFFIX IN ROWS', G.gutter + G.pageW / 2, G.gy - 20 * S);
  ctx.fillText(label, G.gutter + G.pageW / 2, G.pageY + G.pageH - 16 * S);
}

function drawLeftBackFace() {
  ctx.fillStyle = '#efe8d2';
  ctx.beginPath();
  ctx.roundRect(G.pageX, G.pageY, G.pageW - 2, G.pageH, [8 * S, 3 * S, 3 * S, 8 * S]);
  ctx.fill();
  const bg = ctx.createLinearGradient(G.pageX, 0, G.pageX + G.pageW, 0);
  bg.addColorStop(0, 'rgba(70,58,24,0)');
  bg.addColorStop(1, 'rgba(70,58,24,0.3)');
  ctx.fillStyle = bg;
  ctx.fillRect(G.pageX, G.pageY, G.pageW - 2, G.pageH);
}

function drawSheet(second, alpha, t, rise) {
  if (alpha <= 0.01) return;
  const peeled = (i) => start(i, second) <= t;
  const cx = G.sheetX + G.sheetW / 2;
  const cy = G.sheetY + G.sheetH / 2 + rise;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);
  ctx.rotate(-0.021);
  ctx.translate(-cx, -cy);

  ctx.fillStyle = '#fbf8ee';
  ctx.strokeStyle = '#d9d3bd';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(G.sheetX, G.sheetY, G.sheetW, G.sheetH, 6 * S);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#8a8468';
  ctx.font = `600 ${Math.max(8, Math.round(9 * S))}px 'Inter Var'`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('SHEET No. 4 · GUMMED · VALUE 10', G.sheetX + G.sheetPad, G.sheetY + G.sheetHeader * 0.6);
  ctx.strokeStyle = 'rgba(138,132,104,0.45)';
  ctx.beginPath();
  ctx.moveTo(G.sheetX + G.sheetPad, G.sheetY + G.sheetHeader - 4 * S);
  ctx.lineTo(G.sheetX + G.sheetW - G.sheetPad, G.sheetY + G.sheetHeader - 4 * S);
  ctx.stroke();

  for (let i = 0; i < N; i++) {
    const p = sheetCenter(i);
    if (!peeled(i)) {
      ctx.drawImage(SPR.base, p.x - G.sW / 2, p.y - G.sH / 2, G.sW, G.sH);
    } else {
      ctx.strokeStyle = 'rgba(120,114,88,0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(p.x - G.sW / 2 + 2, p.y - G.sH / 2 + 2, G.sW - 4, G.sH - 4, 4 * S);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.roundRect(p.x - G.sW / 2 + 5, p.y - G.sH / 2 + 5, G.sW - 10, G.sH - 10, 3 * S);
      ctx.fill();
    }
  }
  ctx.restore();
}

function flying(t) {
  const scan = (second) => {
    for (let i = 0; i < N; i++) {
      const s = start(i, second);
      const l = land(i, second);
      if (s <= t && t < l) return { i, p: (t - s) / (l - s), second };
    }
    return null;
  };
  if (t >= TURN_AT + TURN_DUR) return scan(true);
  return scan(false);
}

function drawFlying(fly, t) {
  const from = sheetCenter(fly.i);
  const to = cellCenter(fly.i);
  const lift = 90 * S + Math.hypot(to.x - from.x, to.y - from.y) * 0.16;
  const mx = (from.x + to.x) / 2;
  const my = Math.min(from.y, to.y) - lift;
  const q = (a, b, c) => (1 - fly.p) * (1 - fly.p) * a + 2 * (1 - fly.p) * fly.p * b + fly.p * fly.p * c;
  const x = q(from.x, mx, to.x);
  const y = q(from.y, my, to.y);
  const rot = -0.3 * (1 - fly.p) + 0.1 * Math.sin(fly.p * Math.PI);
  const sc = 1 + 0.07 * Math.sin(fly.p * Math.PI);

  if (fly.p > 0.55) {
    ctx.fillStyle = `rgba(15,26,16,${((fly.p - 0.55) / 0.45) * 0.2})`;
    ctx.beginPath();
    ctx.ellipse(to.x, to.y + G.stampH * 0.3, G.stampW * 0.55, G.stampH * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const landedFor = t - land(fly.i, fly.second);
  let spr = SPR.base;
  if (fly.p < 1) spr = SPR.sheens[Math.min(9, (fly.p * 10) | 0)];
  else if (landedFor < 0.35) spr = SPR.sheens[Math.min(9, ((landedFor / 0.35) * 10) | 0)];

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(sc, sc);
  ctx.drawImage(spr, -G.stampW / 2, -G.stampH / 2, G.stampW, G.stampH);
  ctx.restore();
}

// --- Frame ------------------------------------------------------------------------------------

let lastRO = '';

function render(t) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#10251b';
  ctx.fillRect(0, 0, W, H);
  if (!SPR) return;

  const turnP = clamp01((t - TURN_AT) / TURN_DUR);
  const turning = t >= TURN_AT && t < TURN_AT + TURN_DUR;
  const page2 = t >= TURN_AT + TURN_DUR;
  const theta = Math.PI * (turnP * turnP * (3 - 2 * turnP));
  const placed1 = t < TURN_AT ? countLanded(t, false) : N;
  const placed2 = page2 ? countLanded(t, true) : 0;
  const fly = flying(t);

  drawBookBase();

  // left page
  if (page2) {
    drawLeftBackFace();
    const a = clamp01((t - RESTOCK) / 0.35);
    drawSheet(true, a, t, (1 - a) * 14 * S);
  } else {
    drawSheet(false, 1, t, 0);
  }

  // right page
  if (page2) {
    drawGridPage('PAGE 2', placed2, fly ? fly.i : null);
  } else if (turning) {
    drawGridPage('PAGE 2', 0, null);
  } else {
    drawGridPage('PAGE 1', placed1, fly ? fly.i : null);
  }

  // the turning page
  if (turning) {
    const cosT = Math.cos(theta);
    const xfe = G.gutter + G.pageW * cosT;
    const dir = cosT >= 0 ? 1 : -1;
    const shA = 0.3 * Math.sin(theta);
    if (shA > 0.01 && Math.abs(cosT) > 0.05) {
      const sg = ctx.createLinearGradient(xfe, 0, xfe + dir * 110 * S, 0);
      sg.addColorStop(0, `rgba(30,24,8,${shA})`);
      sg.addColorStop(1, 'rgba(30,24,8,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(Math.min(xfe, xfe + dir * 110 * S), G.pageY, 110 * S, G.pageH);
    }
    ctx.save();
    ctx.translate(G.gutter, G.pageY);
    ctx.scale(cosT === 0 ? 0.0001 : cosT, 1);
    ctx.translate(-G.gutter, -G.pageY);
    if (cosT >= 0) {
      drawGridPage('PAGE 1', N, null);
    } else {
      ctx.fillStyle = '#efe8d2';
      ctx.beginPath();
      ctx.roundRect(G.gutter + 2, G.pageY, G.pageW - 2, G.pageH, [3 * S, 8 * S, 8 * S, 3 * S]);
      ctx.fill();
      const bg = ctx.createLinearGradient(G.gutter, 0, G.gutter + G.pageW, 0);
      bg.addColorStop(0, 'rgba(70,58,24,0.3)');
      bg.addColorStop(0.35, 'rgba(70,58,24,0.04)');
      bg.addColorStop(1, 'rgba(70,58,24,0)');
      ctx.fillStyle = bg;
      ctx.fillRect(G.gutter + 2, G.pageY, G.pageW - 2, G.pageH);
    }
    const shade = 0.44 * Math.pow(1 - Math.abs(cosT), 1.25);
    if (shade > 0.01) {
      ctx.fillStyle = `rgba(30,24,8,${shade})`;
      ctx.fillRect(G.gutter + 2, G.pageY, G.pageW - 2, G.pageH);
    }
    const glintA = 0.45 * Math.sin(Math.max(0.01, Math.min(Math.PI, theta)));
    const ge0 = cosT >= 0 ? G.gutter + G.pageW - 26 * S : G.gutter;
    const gl = ctx.createLinearGradient(ge0, 0, ge0 + 26 * S, 0);
    gl.addColorStop(0, 'rgba(255,252,240,0)');
    gl.addColorStop(1, `rgba(255,252,240,${glintA})`);
    ctx.fillStyle = gl;
    ctx.fillRect(ge0, G.pageY, 26 * S, G.pageH);
    ctx.restore();
  }

  if (fly) drawFlying(fly, t);

  // loop fade-out
  const fade = clamp01((t - FADE_AT) / 0.27);
  if (fade > 0) {
    ctx.fillStyle = `rgba(10,24,17,${fade})`;
    ctx.fillRect(0, 0, W, H);
  }

  let ro;
  if (t < TURN_AT) ro = `PLACED ${NN(placed1)} / ${N} · PAGE 1`;
  else if (turning) ro = 'PAGE FULL · TURNING';
  else ro = `PLACED ${NN(placed2)} / ${N} · PAGE 2`;
  if (ro !== lastRO) {
    readout.textContent = ro;
    lastRO = ro;
  }
}

function frame(now) {
  const t = t0 === null ? 0 : ((now - t0) / 1000) % LOOP;
  render(t);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);
requestAnimationFrame(frame);
document.fonts.ready.then(buildSprites);
