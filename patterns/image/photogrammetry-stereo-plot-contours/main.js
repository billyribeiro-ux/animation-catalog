/**
 * A stereo-photogrammetry plotting table. Two overlapping aerial frames of the same terrain
 * lie flat while tie points register; a floating mark then rises on its rod and fuses the
 * pair into a stereo model; contour lines are plotted onto the model sheet and finally lift
 * into a layered relief. Every stage is a pure function of one loop clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TIE_START = 0.4; // s, first tie point registers
const TIE_SPAN = 1.0; // s, all six tie points take
const DOT_START = 1.7; // s, the floating mark starts to rise
const DOT_SPAN = 0.85; // s, the rise to the fused position
const CON_START = 2.3; // s, first contour level starts to draw
const CON_SPAN = 1.7; // s, all levels finish drawing inside
const LIFT_START = 4.0; // s, the relief starts to lift
const LIFT_SPAN = 0.42; // s, the lift takes
const HOLD = 3.3; // s, the finished relief holds at rest
const FADE_SPAN = 0.7; // s, fade out and back in around the loop wrap
const LOOP = LIFT_START + LIFT_SPAN + HOLD + FADE_SPAN * 2;
const LEVELS = 7; // contour levels
const STEP = 15; // px one level lifts at full relief
const QX = 0.6; // terrain coords of the plotted model point
const QY = 0.42;
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const tieEl = document.querySelector('[data-tie]');
const modelEl = document.querySelector('[data-model]');
const contEl = document.querySelector('[data-cont]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 2;
let H = 2;
let fA = { x: 0, y: 0, w: 100, h: 100 };
let fB = { x: 0, y: 0, w: 100, h: 100 };
let M = { x: 0, y: 0, w: 50, h: 50 };
let paper = { x: 0, y: 0, w: 50, h: 50 };
let mContent = { x: 0, y: 0, w: 50, h: 50 };
let terrainImg = null;
let bands = [];
let dotX = 0;
let dotTY = 0;
let t0 = 0;
let started = false;
let chipTie = '';
let chipModel = '';
let chipCont = '';

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const easeOutCubic = (x) => {
  const c = clamp01(x);
  return 1 - (1 - c) ** 3;
};
const easeInOut = (x) => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(w * DPR));
  c.height = Math.max(2, Math.round(h * DPR));
  const g = c.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  return [c, g];
}

function heightAt(x, y) {
  let h = 0.52;
  h += 0.16 * Math.sin(x * 5.1 + 1.7) * Math.cos(y * 4.3 - 0.6);
  h += 0.11 * Math.sin(x * 10.9 - 2.1 + y * 8.3);
  h += 0.07 * Math.sin(x * 19.3 + y * 15.9 + 4.2);
  h += 0.045 * Math.sin(x * 31.7 - y * 27.3 + 1.1);
  h += 0.34 * Math.exp(-(((x - 0.62) ** 2) / 0.02 + ((y - 0.38) ** 2) / 0.028));
  h -= 0.2 * Math.exp(-(((x - 0.25) ** 2) / 0.03 + ((y - 0.75) ** 2) / 0.04));
  return Math.max(0.02, Math.min(0.98, h));
}

const RAMP = [
  [0.0, [228, 226, 202]],
  [0.3, [200, 203, 164]],
  [0.5, [165, 173, 124]],
  [0.66, [131, 139, 94]],
  [0.84, [101, 103, 74]],
  [1.0, [75, 79, 59]],
];

function hypso(h) {
  for (let i = 1; i < RAMP.length; i++) {
    if (h <= RAMP[i][0]) {
      const h0 = RAMP[i - 1][0];
      const c0 = RAMP[i - 1][1];
      const h1 = RAMP[i][0];
      const c1 = RAMP[i][1];
      const f = (h - h0) / (h1 - h0);
      return [
        c0[0] + (c1[0] - c0[0]) * f,
        c0[1] + (c1[1] - c0[1]) * f,
        c0[2] + (c1[2] - c0[2]) * f,
      ];
    }
  }
  return RAMP[RAMP.length - 1][1];
}

function buildTerrain(cw, ch) {
  const [c, g] = makeCanvas(cw, ch);
  const dw = c.width;
  const dh = c.height;
  const img = g.createImageData(dw, dh);
  const d = img.data;
  for (let y = 0; y < dh; y++) {
    for (let x = 0; x < dw; x++) {
      const h = heightAt(x / dw, y / dh);
      const hx = x + 2 < dw ? heightAt((x + 2) / dw, y / dh) - h : 0;
      const hy = y + 2 < dh ? heightAt(x / dw, (y + 2) / dh) - h : 0;
      const shade = Math.max(0.5, Math.min(1.5, 1.02 + hx * 9 - hy * 11));
      const col = hypso(h);
      const i4 = (y * dw + x) * 4;
      d[i4] = Math.min(255, col[0] * shade);
      d[i4 + 1] = Math.min(255, col[1] * shade);
      d[i4 + 2] = Math.min(255, col[2] * shade);
      d[i4 + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

function buildBands(mw, mh) {
  const probe = makeCanvas(mw, mh);
  const dw = probe[0].width;
  const dh = probe[0].height;
  const hs = new Float32Array(dw * dh);
  for (let y = 0; y < dh; y++) {
    for (let x = 0; x < dw; x++) hs[y * dw + x] = heightAt(x / dw, y / dh);
  }
  const out = [];
  for (let li = 0; li < LEVELS; li++) {
    const lo = li / LEVELS;
    const hi = (li + 1) / LEVELS;
    const top = li === LEVELS - 1;
    const [c, g] = makeCanvas(mw, mh);
    const img = g.createImageData(dw, dh);
    const d = img.data;
    for (let y = 0; y < dh; y++) {
      for (let x = 0; x < dw; x++) {
        const h = hs[y * dw + x];
        if (h < lo || (h >= hi && !top)) continue;
        const hx = x + 2 < dw ? hs[y * dw + x + 2] - h : 0;
        const hy = y + 2 < dh ? hs[(y + 2) * dw + x] - h : 0;
        let shade = 1.02 + hx * 9 - hy * 11;
        if (h - lo < 0.02) shade *= 0.55;
        shade = Math.max(0.45, Math.min(1.45, shade));
        const col = hypso(h);
        const i4 = (y * dw + x) * 4;
        d[i4] = Math.min(255, col[0] * shade);
        d[i4 + 1] = Math.min(255, col[1] * shade);
        d[i4 + 2] = Math.min(255, col[2] * shade);
        d[i4 + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    out.push(c);
  }
  return out;
}

function computeContours() {
  const GW = 56;
  const GH = 44;
  const field = new Float32Array(GW * GH);
  for (let gy = 0; gy < GH; gy++) {
    for (let gx = 0; gx < GW; gx++) field[gy * GW + gx] = heightAt(gx / (GW - 1), gy / (GH - 1));
  }
  const CASES = {
    1: [['l', 'b']],
    2: [['b', 'r']],
    3: [['l', 'r']],
    4: [['t', 'r']],
    5: [['t', 'r'], ['b', 'l']],
    6: [['t', 'b']],
    7: [['t', 'l']],
    8: [['t', 'l']],
    9: [['t', 'b']],
    10: [['t', 'l'], ['b', 'r']],
    11: [['t', 'r']],
    12: [['l', 'r']],
    13: [['b', 'r']],
    14: [['l', 'b']],
  };
  const all = [];
  for (let li = 0; li < LEVELS; li++) {
    const iso = 0.2 + (0.62 * li) / (LEVELS - 1);
    const segs = [];
    for (let gy = 0; gy + 1 < GH; gy++) {
      for (let gx = 0; gx + 1 < GW; gx++) {
        const a = field[gy * GW + gx];
        const b = field[gy * GW + gx + 1];
        const c = field[(gy + 1) * GW + gx + 1];
        const d = field[(gy + 1) * GW + gx];
        let idx = 0;
        if (a > iso) idx |= 8;
        if (b > iso) idx |= 4;
        if (c > iso) idx |= 2;
        if (d > iso) idx |= 1;
        const pairs = CASES[idx];
        if (!pairs) continue;
        const x0 = gx / (GW - 1);
        const y0 = gy / (GH - 1);
        const dx = 1 / (GW - 1);
        const dy = 1 / (GH - 1);
        const pt = (edge) => {
          if (edge === 't') return [x0 + dx * ((iso - a) / (b - a || 1e-6)), y0];
          if (edge === 'b') return [x0 + dx * ((iso - d) / (c - d || 1e-6)), y0 + dy];
          if (edge === 'l') return [x0, y0 + dy * ((iso - a) / (d - a || 1e-6))];
          return [x0 + dx, y0 + dy * ((iso - b) / (c - b || 1e-6))];
        };
        for (const [e1, e2] of pairs) {
          const p1 = pt(e1);
          const p2 = pt(e2);
          segs.push([p1[0], p1[1], p2[0], p2[1]]);
        }
      }
    }
    all.push(segs);
  }
  return all;
}

const contours = computeContours();
const TIES = [
  [0.14, 0.22],
  [0.5, 0.12],
  [0.86, 0.3],
  [0.18, 0.8],
  [0.55, 0.88],
  [0.83, 0.62],
];

function drawChip(x, y, text, alpha) {
  ctx.globalAlpha = alpha;
  ctx.font = `500 11px 'Inter Var'`;
  ctx.letterSpacing = '1.6px';
  const tw = ctx.measureText(text).width;
  ctx.fillStyle = '#faf5e8';
  ctx.strokeStyle = 'rgba(46,58,66,0.65)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, tw + 22, 21, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#2a3a44';
  ctx.fillText(text, x + 11, y + 14.5);
  ctx.letterSpacing = '0px';
  ctx.globalAlpha = 1;
}

function terrainToFrame(f, shiftX, shiftY, tx, ty) {
  return [
    f.x - 34 + shiftX + tx * (f.w + 68),
    f.y - 26 + shiftY + ty * (f.h + 52),
  ];
}

function drawPhotoFrame(f, shiftX, shiftY, label, A) {
  ctx.globalAlpha = A;
  ctx.save();
  ctx.shadowColor = 'rgba(60,50,30,0.4)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = '#fbf6e9';
  ctx.beginPath();
  ctx.roundRect(f.x - 11, f.y - 11, f.w + 22, f.h + 22, 4);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(46,58,66,0.7)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(f.x - 10.5, f.y - 10.5, f.w + 21, f.h + 21, 4);
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.rect(f.x, f.y, f.w, f.h);
  ctx.clip();
  ctx.drawImage(terrainImg, f.x - 34 + shiftX, f.y - 26 + shiftY, f.w + 68, f.h + 52);
  ctx.strokeStyle = 'rgba(251,246,233,0.15)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 6; i++) {
    const gx = f.x + (f.w * i) / 6;
    ctx.beginPath();
    ctx.moveTo(gx, f.y);
    ctx.lineTo(gx, f.y + f.h);
    ctx.stroke();
  }
  for (let i = 1; i < 4; i++) {
    const gy = f.y + (f.h * i) / 4;
    ctx.beginPath();
    ctx.moveTo(f.x, gy);
    ctx.lineTo(f.x + f.w, gy);
    ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = 'rgba(251,246,233,0.9)';
  ctx.lineWidth = 1.4;
  for (const [cx, cy] of [[f.x + 16, f.y + 16], [f.x + f.w - 16, f.y + 16], [f.x + 16, f.y + f.h - 16], [f.x + f.w - 16, f.y + f.h - 16]]) {
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy);
    ctx.lineTo(cx + 6, cy);
    ctx.moveTo(cx, cy - 6);
    ctx.lineTo(cx, cy + 6);
    ctx.stroke();
  }
  drawChip(f.x, f.y + f.h + 12, label, A);
}

function drawTies(st, A) {
  for (let i = 0; i < TIES.length; i++) {
    const appear = TIE_START + (i * TIE_SPAN) / TIES.length;
    const local = clamp01((st - appear) / 0.2);
    if (local <= 0) continue;
    const [tx, ty] = TIES[i];
    const s = 6 * local;
    for (const [f, sx, sy] of [[fA, 0, 0], [fB, -22, 6]]) {
      const [x, y] = terrainToFrame(f, sx, sy, tx, ty);
      ctx.globalAlpha = A * 0.9;
      ctx.strokeStyle = '#fbf6e9';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x - s, y);
      ctx.lineTo(x + s, y);
      ctx.moveTo(x, y - s);
      ctx.lineTo(x, y + s);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, 8 * local, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = A;
}

function drawModelSheet(st, liftE, A) {
  ctx.globalAlpha = A;
  ctx.save();
  ctx.shadowColor = 'rgba(60,50,30,0.4)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = '#f9f3e2';
  ctx.beginPath();
  ctx.roundRect(paper.x, paper.y, paper.w, paper.h, 4);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(46,58,66,0.7)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(paper.x + 0.5, paper.y + 0.5, paper.w - 1, paper.h - 1, 4);
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.rect(mContent.x, mContent.y, mContent.w, mContent.h);
  ctx.clip();
  ctx.strokeStyle = 'rgba(33,50,60,0.08)';
  ctx.lineWidth = 1;
  for (let gx = 0; gx <= 8; gx++) {
    const x = mContent.x + (mContent.w * gx) / 8;
    ctx.beginPath();
    ctx.moveTo(x, mContent.y);
    ctx.lineTo(x, mContent.y + mContent.h);
    ctx.stroke();
  }
  for (let gy = 0; gy <= 10; gy++) {
    const y = mContent.y + (mContent.h * gy) / 10;
    ctx.beginPath();
    ctx.moveTo(mContent.x, y);
    ctx.lineTo(mContent.x + mContent.w, y);
    ctx.stroke();
  }
  for (let li = 0; li < LEVELS; li++) {
    const start = CON_START + (li / LEVELS) * CON_SPAN * 0.7;
    const frac = clamp01((st - start) / (CON_SPAN * 0.3));
    if (frac <= 0) continue;
    const segs = contours[li];
    const n = Math.max(1, Math.floor(segs.length * frac));
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const s = segs[i];
      ctx.moveTo(mContent.x + s[0] * mContent.w, mContent.y + s[1] * mContent.h);
      ctx.lineTo(mContent.x + s[2] * mContent.w, mContent.y + s[3] * mContent.h);
    }
    ctx.strokeStyle = li % 3 === 0 ? 'rgba(30,45,52,0.95)' : 'rgba(30,45,52,0.6)';
    ctx.lineWidth = li % 3 === 0 ? 2 : 1.2;
    ctx.stroke();
  }
  ctx.restore();

  if (liftE > 0.001) {
    for (let li = 0; li < LEVELS; li++) {
      const off = li * STEP * liftE;
      if (off > 0.5) {
        ctx.globalAlpha = A * 0.3;
        ctx.fillStyle = '#1f2a30';
        ctx.fillRect(mContent.x + 5, mContent.y - off + 6, mContent.w, mContent.h);
      }
      ctx.globalAlpha = A;
      ctx.drawImage(bands[li], mContent.x, mContent.y - off, mContent.w, mContent.h);
    }
  }
  drawChip(paper.x, paper.y + paper.h + 10, 'STEREO MODEL · 1:25 000', A);
}

function drawDot(st, liftE, A) {
  const rise = easeInOut((st - DOT_START) / DOT_SPAN);
  if (rise <= 0.01) return;
  const qA = terrainToFrame(fA, 0, 0, QX, QY);
  const qB = terrainToFrame(fB, -22, 6, QX, QY);
  const hq = heightAt(QX, QY);
  const qLevel = Math.min(LEVELS - 1, Math.floor(hq * LEVELS));
  const qMy = mContent.y + QY * mContent.h - qLevel * STEP * liftE;
  const dx = mContent.x + QX * mContent.w;
  const dy = qMy + (dotTY - qMy) * rise;

  ctx.globalAlpha = A * 0.9 * rise;
  ctx.strokeStyle = '#21323c';
  ctx.lineWidth = 2;
  for (const q of [qA, qB]) {
    ctx.beginPath();
    ctx.moveTo(q[0], q[1]);
    ctx.lineTo(q[0] + (dx - q[0]) * rise, q[1] + (dy - q[1]) * rise);
    ctx.stroke();
  }
  ctx.fillStyle = '#b3532c';
  for (const q of [qA, qB]) {
    ctx.beginPath();
    ctx.arc(q[0], q[1], 3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = A * rise;
  ctx.strokeStyle = 'rgba(33,50,60,0.75)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(dx, dy);
  ctx.lineTo(dx, qMy);
  ctx.stroke();

  ctx.fillStyle = '#21323c';
  ctx.beginPath();
  ctx.arc(dx, dy, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f9f3e2';
  ctx.beginPath();
  ctx.arc(dx, dy, 2.6, 0, Math.PI * 2);
  ctx.fill();
  if (rise >= 1) {
    ctx.strokeStyle = 'rgba(179,83,44,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(dx, dy, 13 + Math.sin(st * 3) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  const labelA = A * clamp01((rise - 0.6) / 0.4);
  if (labelA > 0.02) {
    ctx.globalAlpha = labelA;
    ctx.strokeStyle = 'rgba(33,50,60,0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(dx + 16, dy - 16);
    ctx.lineTo(dx + 6, dy - 6);
    ctx.stroke();
    drawChip(dx + 18, dy - 44, 'FLOATING MARK · Z +412 M', labelA);
  }
  ctx.globalAlpha = A;
}

function drawScaleBar(A) {
  const x = W - 320;
  const y = 64;
  const w = 180;
  const h = 8;
  ctx.globalAlpha = A;
  ctx.strokeStyle = '#21323c';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 6; i++) {
    if (i % 2 === 0) {
      ctx.fillStyle = '#21323c';
      ctx.fillRect(x + (w * i) / 6, y, w / 6, h);
    }
    ctx.strokeRect(x + (w * i) / 6 + 0.5, y + 0.5, w / 6, h);
  }
  ctx.font = `400 10px 'Inter Var'`;
  ctx.fillStyle = 'rgba(33,50,60,0.75)';
  ctx.fillText('0', x - 2, y + 22);
  ctx.fillText('250', x + w / 2 - 10, y + 22);
  ctx.fillText('500 m', x + w - 26, y + 22);
  ctx.globalAlpha = 1;
}

function updateChips(st, rise) {
  const ties = st < TIE_START ? 0 : Math.min(TIES.length, Math.floor(((st - TIE_START) / TIE_SPAN) * TIES.length) + 1);
  let mean = 0;
  for (let li = 0; li < LEVELS; li++) {
    const start = CON_START + (li / LEVELS) * CON_SPAN * 0.7;
    mean += clamp01((st - start) / (CON_SPAN * 0.3));
  }
  const done = Math.round((mean / LEVELS) * LEVELS);
  const tie = `${String(ties).padStart(2, '0')}/${String(TIES.length).padStart(2, '0')}`;
  const model = rise >= 1 ? 'fused' : st >= DOT_START ? 'plotting' : 'set-up';
  const cont = `${String(Math.max(0, Math.min(LEVELS, done))).padStart(2, '0')}/${String(LEVELS).padStart(2, '0')}`;
  if (tie !== chipTie) {
    tieEl.textContent = tie;
    chipTie = tie;
  }
  if (model !== chipModel) {
    modelEl.textContent = model;
    chipModel = model;
  }
  if (cont !== chipCont) {
    contEl.textContent = cont;
    chipCont = cont;
  }
}

function render(nowMs) {
  if (!terrainImg || bands.length < LEVELS) return;
  const t = started ? ((nowMs - t0) / 1000) % LOOP : 0;
  const F0 = LIFT_START + LIFT_SPAN + HOLD;
  let st = t;
  let A = 1;
  if (t >= F0 + FADE_SPAN) {
    st = t - LOOP;
    A = clamp01((t - F0 - FADE_SPAN) / FADE_SPAN);
  } else if (t >= F0) {
    A = 1 - (t - F0) / FADE_SPAN;
  }
  const liftE = easeOutCubic((st - LIFT_START) / LIFT_SPAN);

  ctx.globalAlpha = A;
  ctx.fillStyle = '#f2ecdb';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(33,50,60,0.055)';
  ctx.lineWidth = 1;
  for (let x = 44; x < W; x += 88) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, H);
    ctx.stroke();
  }
  for (let y = 44; y < H; y += 88) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(W, y + 0.5);
    ctx.stroke();
  }

  drawPhotoFrame(fA, 0, 0, 'FRAME 214-A · END LAP 60%', A);
  drawPhotoFrame(fB, -22, 6, 'FRAME 214-B · END LAP 60%', A);
  drawTies(st, A);
  drawModelSheet(st, liftE, A);
  drawDot(st, liftE, A);
  drawScaleBar(A);

  updateChips(st, easeInOut((st - DOT_START) / DOT_SPAN));
}

function layout() {
  W = Math.max(360, hero.clientWidth);
  H = Math.max(280, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const fw = Math.min(430, W * 0.336);
  const fh = Math.min(331, H * 0.46);
  fA = { x: W * 0.297, y: H * 0.43, w: fw, h: fh };
  fB = { x: fA.x + fw * 0.548, y: fA.y + H * 0.048, w: fw, h: fh };
  M = {
    x: fB.x,
    y: fB.y,
    w: Math.max(60, fA.x + fw - fB.x),
    h: Math.max(60, fA.y + fh - fB.y),
  };
  paper = { x: M.x - 12, y: M.y - 12, w: M.w + 24, h: M.h + 24 };
  mContent = { x: M.x - 2, y: M.y - 2, w: M.w + 4, h: M.h + 4 };
  terrainImg = buildTerrain(fw + 68, fh + 52);
  bands = buildBands(mContent.w, mContent.h);
  dotX = mContent.x + QX * mContent.w;
  dotTY = fA.y - 78;
}

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);

Promise.all([
  document.fonts.load('600 20px "Mona Sans Var"'),
  document.fonts.load('400 20px "Lora Var"'),
  document.fonts.load('500 12px "Inter Var"'),
  document.fonts.load('400 11px "Inter Var"'),
])
  .then(() => document.fonts.ready)
  .then(() => {
    layout();
    started = true;
    t0 = performance.now();
    render(t0);
    requestAnimationFrame(frame);
  });
