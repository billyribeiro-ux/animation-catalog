/**
 * A pencil is made on a line. A molding head mills four grooves into a cedar slat, graphite
 * leads drop in, glue beads and a plain slat close the sandwich, and a shaper blade slices
 * it into twelve yellow hexagonal barrels on the bench. Every frame is a pure function of
 * the build clock (seconds since the fonts are ready).
 */

// --- Tunables ---------------------------------------------------------------------------------
const SLAT_W = 470; // slat length in px at 720p
const SLAT_H = 120; // one slat's thickness in px
const GROOVES = 4; // leads per slat, laid across its face
const MILL = { from: 0.02, to: 0.45 }; // molding-head pass across the slat
const LEADS = { from: 0.84, step: 0.05, dur: 0.18 }; // leads dropping into the grooves
const DESC = { from: 1.0, to: 1.45 }; // top slat descent onto the glue
const CUTS = [1.68, 1.78]; // shaper blade passes
const BLADE_DUR = 0.06; // s for a blade to fall through the sandwich
const BLADE_UP = 0.12; // s for a blade to retract
const SEP = 0.16; // s for a cut column to open into barrels
const HOVER_GAP = 86; // px of air under the top slat before gluing
const SCALE = 1.5; // the rig renders 1.5x its design px, bench at the foot of the page
const CEDAR = '#d7a35c';
const GROOVE_COL = '#a5713a';
const LEAD_COL = '#39322b';
// ---------------------------------------------------------------------------------------------

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (v) => {
  const c = clamp01(v);
  return c * c * (3 - 2 * c);
};
const easeIO = (v) => {
  const c = clamp01(v);
  return c < 0.5 ? 2 * c * c : 1 - 2 * (1 - c) * (1 - c);
};

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const els = {
  mill: document.querySelector('[data-v="mill"]'),
  leads: document.querySelector('[data-v="leads"]'),
  press: document.querySelector('[data-v="press"]'),
  barrels: document.querySelector('[data-v="barrels"]'),
};
const setv = (el, s) => {
  if (el && el.textContent !== s) el.textContent = s;
};

let W = 1;
let H = 1;
let cx = 0;
let x0 = 0;
let yB = 0;
let railY = 0;
let post2 = 0;
let wallGrad = null;

function layout() {
  const box = canvas.getBoundingClientRect();
  W = Math.max(1, box.width);
  H = Math.max(1, box.height);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr * SCALE, 0, 0, dpr * SCALE, 0, 0);
  const DW = W / SCALE;
  const DH = H / SCALE;
  x0 = Math.max(DW * 0.38, DW - SLAT_W - 31.5);
  cx = x0 + SLAT_W / 2;
  yB = DH - 16;
  railY = Math.max(56, DH * 0.22);
  post2 = Math.min(DW - 12, x0 + SLAT_W + 13);
  wallGrad = ctx.createLinearGradient(0, 0, 0, yB);
  wallGrad.addColorStop(0, '#2b2115');
  wallGrad.addColorStop(1, '#1d150d');
}

const millP = (t) => easeIO((t - MILL.from) / (MILL.to - MILL.from));
const headX = (t) => Math.min(x0 - 44 + millP(t) * (SLAT_W + 88), x0 + SLAT_W - 8);
const gy = (r) => yB - SLAT_H + (r + 0.5) * (SLAT_H / GROOVES);
const topGap = (t) => Math.max(0, HOVER_GAP * (1 - easeIO((t - DESC.from) / (DESC.to - DESC.from))));
const topY = (t) => yB - 2 * SLAT_H - topGap(t) + (topGap(t) > 1 ? Math.sin(t * 1.7) * 2.4 : 0);
const CONV_AT = [CUTS[0], CUTS[1], CUTS[1] + 0.05]; // each column opens just after its cut
const convP = (t, c) => ease(clamp01((t - CONV_AT[c] - 0.05) / SEP));

function colGeom(c) {
  const colW = SLAT_W / 3;
  const sx = x0 + c * colW - (c ? 0.6 : 0);
  const w = colW + (c === 1 ? 1.2 : c === 2 ? 0 : 0.6);
  return { sx, w };
}

function drawPieces(t, c) {
  const g = colGeom(c);
  const conv = convP(t, c);
  const sx = g.sx + 3 * conv + (c - 1) * 7 * conv;
  const pw = g.w - 6 * conv - 2;
  for (let r = 0; r < GROOVES; r++) {
    const ry = gy(r) - 10 + (r - 1.5) * 2 * conv;
    ctx.fillStyle = '#e8a81f';
    ctx.beginPath();
    ctx.roundRect(sx, ry, pw, 20, 2);
    ctx.fill();
    ctx.fillStyle = '#f6c445';
    ctx.fillRect(sx + 1, ry + 1, pw - 2, 6);
    ctx.fillStyle = '#c8871a';
    ctx.fillRect(sx + 1, ry + 13, pw - 2, 6);
    ctx.fillStyle = '#ecd0a0';
    ctx.fillRect(sx, ry + 2, 5, 16);
    ctx.fillRect(sx + pw - 5, ry + 2, 5, 16);
    ctx.fillStyle = '#38312a';
    ctx.beginPath();
    ctx.arc(sx + 2.5, ry + 10, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(sx + pw - 2.5, ry + 10, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBottom(t, c) {
  const g = colGeom(c);
  if (convP(t, c) >= 0.02) {
    drawPieces(t, c);
    return;
  }
  const radii = c === 0 ? [5, 0, 0, 5] : c === 2 ? [0, 5, 5, 0] : 0;
  ctx.fillStyle = CEDAR;
  ctx.beginPath();
  ctx.roundRect(g.sx, yB - SLAT_H, g.w, SLAT_H, radii);
  ctx.fill();
  ctx.strokeStyle = 'rgba(122, 82, 40, 0.3)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(g.sx + 6, yB - SLAT_H + 26);
  ctx.lineTo(g.sx + g.w - 6, yB - SLAT_H + 26);
  ctx.moveTo(g.sx + 10, yB - SLAT_H + 92);
  ctx.lineTo(g.sx + g.w - 10, yB - SLAT_H + 92);
  ctx.stroke();
  const rev = Math.min(headX(t), x0 + SLAT_W - 8);
  for (let r = 0; r < GROOVES; r++) {
    const ys = gy(r) - 11;
    const gx0 = Math.max(x0 + 8, g.sx + 3);
    const gx1 = Math.min(rev, g.sx + g.w - 3);
    if (gx1 <= gx0 + 2) continue;
    ctx.fillStyle = GROOVE_COL;
    ctx.beginPath();
    ctx.roundRect(gx0, ys, gx1 - gx0, 22, 11);
    ctx.fill();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.fillRect(gx0 + 4, ys + 2, gx1 - gx0 - 8, 4);
    const lp = ease(clamp01((t - (LEADS.from + r * LEADS.step)) / LEADS.dur));
    if (lp > 0) {
      const ly = ys + 11 - 92 * (1 - lp);
      ctx.fillStyle = LEAD_COL;
      ctx.beginPath();
      ctx.roundRect(gx0 + 2, ly - 6, gx1 - gx0 - 4, 12, 6);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.fillRect(gx0 + 6, ly - 4, gx1 - gx0 - 12, 2.5);
    }
  }
  ctx.strokeStyle = 'rgba(90, 58, 26, 0.6)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(g.sx, yB - SLAT_H + 0.5);
  ctx.lineTo(g.sx + g.w, yB - SLAT_H + 0.5);
  ctx.stroke();
}

function drawTop(t, c) {
  const g = colGeom(c);
  const conv = convP(t, c);
  if (conv >= 0.02) {
    // the sliced-off half of the sandwich waits above the finished barrels
    ctx.fillStyle = CEDAR;
    ctx.beginPath();
    ctx.roundRect(g.sx, yB - 2 * SLAT_H - 12 - 10 * conv, g.w, SLAT_H - 16, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(122, 82, 40, 0.3)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(g.sx + 8, yB - 2 * SLAT_H + 24 - 12 * conv);
    ctx.lineTo(g.sx + g.w - 8, yB - 2 * SLAT_H + 24 - 12 * conv);
    ctx.stroke();
    return;
  }
  const ty = topY(t);
  const radii = c === 0 ? [5, 0, 0, 5] : c === 2 ? [0, 5, 5, 0] : 0;
  ctx.fillStyle = CEDAR;
  ctx.beginPath();
  ctx.roundRect(g.sx, ty, g.w, SLAT_H, radii);
  ctx.fill();
  ctx.strokeStyle = 'rgba(122, 82, 40, 0.3)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(g.sx + 8, ty + 40);
  ctx.lineTo(g.sx + g.w - 8, ty + 40);
  ctx.moveTo(g.sx + 6, ty + 92);
  ctx.lineTo(g.sx + g.w - 6, ty + 92);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(90, 58, 26, 0.6)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(g.sx, ty + SLAT_H - 0.5);
  ctx.lineTo(g.sx + g.w, ty + SLAT_H - 0.5);
  ctx.stroke();
}

function drawGlue(t) {
  const gap = topGap(t);
  const ty = topY(t);
  for (let k = 0; k < 5; k++) {
    const bx = x0 + 60 + k * 88;
    const pop = ease(clamp01((t - (1.02 + k * 0.04)) / 0.15));
    if (pop <= 0 || gap <= 1) break;
    ctx.fillStyle = 'rgba(217, 143, 43, ' + (0.9 * pop).toFixed(3) + ')';
    ctx.beginPath();
    ctx.arc(bx, yB - SLAT_H - 3, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bx, ty + SLAT_H + 3, 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (gap < 64) {
      const a = Math.min(1, (64 - gap) / 30);
      const sag = (k % 2 ? 1 : -1) * (gap * 0.22 + 5);
      ctx.strokeStyle = 'rgba(217, 143, 43, ' + (0.8 * a).toFixed(3) + ')';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(bx, yB - SLAT_H - 4);
      ctx.quadraticCurveTo(bx + sag, (yB - SLAT_H + ty + SLAT_H) / 2, bx, ty + SLAT_H + 4);
      ctx.stroke();
    }
  }
  if (gap <= 1 && t > DESC.to) {
    const cv = Math.max(convP(t, 0), convP(t, 1), convP(t, 2));
    if (cv < 1) {
      ctx.fillStyle = 'rgba(217, 143, 43, ' + (0.85 * (1 - cv)).toFixed(3) + ')';
      ctx.fillRect(x0 + 6, yB - SLAT_H - 2, SLAT_W - 12, 4);
    }
  }
}

function drawCutter(t) {
  const hx = headX(t);
  const retract = easeIO(clamp01((t - MILL.to) / 0.28));
  const mastEnd = railY + 30 + (yB - SLAT_H + 30 - railY - 30) * (1 - retract);
  ctx.fillStyle = '#55606b';
  ctx.beginPath();
  ctx.roundRect(hx - 17, railY + 2, 34, 18, 4);
  ctx.fill();
  ctx.fillStyle = '#66707c';
  ctx.fillRect(hx - 4.5, railY + 18, 9, mastEnd - railY - 18);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(hx - 1.5, railY + 18, 3, mastEnd - railY - 18);
  if (retract < 0.6) {
    ctx.fillStyle = '#4d5761';
    ctx.fillRect(hx - 4.5, gy(0) - 18, 9, gy(3) - gy(0) + 36);
    const spin = Math.min(t, MILL.to) * 16;
    for (let r = 0; r < GROOVES; r++) {
      const y = gy(r);
      ctx.fillStyle = '#88919c';
      ctx.beginPath();
      ctx.arc(hx, y, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#59626c';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(hx, y, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.save();
      ctx.translate(hx, y);
      ctx.rotate(spin);
      ctx.strokeStyle = '#3d444d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
        ctx.lineTo(Math.cos(a) * 12, Math.sin(a) * 12);
      }
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#39404a';
      ctx.beginPath();
      ctx.arc(hx, y, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#55606b';
    ctx.beginPath();
    ctx.roundRect(hx - 14, railY + 8, 28, 22, 4);
    ctx.fill();
  }
}

function drawBlade(t, i) {
  if (t < CUTS[i]) return;
  const down = easeIO(clamp01((t - CUTS[i]) / BLADE_DUR));
  const up = easeIO(clamp01((t - CUTS[i] - BLADE_DUR) / BLADE_UP));
  const reach = down * (1 - up);
  if (reach <= 0.001) return;
  const bx = x0 + (i + 1) * (SLAT_W / 3) - 5;
  const bottom = railY + 16 + (yB + 16 - railY - 16) * reach;
  ctx.fillStyle = '#9aa3ae';
  ctx.fillRect(bx - 5, railY + 14, 10, bottom - railY - 14);
  ctx.fillStyle = '#7e8792';
  ctx.beginPath();
  ctx.moveTo(bx - 5, bottom);
  ctx.lineTo(bx - 2.5, bottom - 4);
  ctx.lineTo(bx, bottom);
  ctx.lineTo(bx + 2.5, bottom - 4);
  ctx.lineTo(bx + 5, bottom);
  ctx.closePath();
  ctx.fill();
}

function draw(t) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#6e4a2b';
  ctx.fillRect(0, yB, W, 12);
  ctx.fillStyle = '#46301b';
  ctx.fillRect(0, yB + 12, W, H - yB - 12);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(0, yB, W, 2);
  ctx.fillStyle = '#382a1c';
  ctx.fillRect(x0 - 13, railY, 10, yB - railY);
  ctx.fillRect(post2, railY, 10, yB - railY);
  ctx.fillStyle = '#4a3826';
  ctx.fillRect(x0 - 13, railY, post2 + 10 - (x0 - 13), 8);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(cx, yB + 8, 250, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let c = 0; c < 3; c++) {
    drawBottom(t, c);
    drawTop(t, c);
  }
  drawGlue(t);
  drawCutter(t);
  drawBlade(t, 0);
  drawBlade(t, 1);
  const rev = Math.min(headX(t), x0 + SLAT_W - 8);
  const mill = Math.round(Math.max(0, Math.min(1, (rev - (x0 + 8)) / (SLAT_W - 16))) * 100);
  let seated = 0;
  for (let r = 0; r < GROOVES; r++) {
    if (t >= LEADS.from + r * LEADS.step + LEADS.dur) seated++;
  }
  const gap = topGap(t);
  let barrels = 0;
  for (let c = 0; c < 3; c++) {
    if (convP(t, c) >= 1) barrels += 4;
  }
  setv(els.mill, mill + '%');
  setv(els.leads, String(seated).padStart(2, '0') + ' / 4');
  setv(els.press, gap <= 0.5 ? 'closed' : t > DESC.from ? 'closing' : 'open');
  setv(els.barrels, String(barrels).padStart(2, '0') + ' / 12');
}

new ResizeObserver(layout).observe(canvas);
layout();
draw(0);

let t0 = -1;
function frame(now) {
  if (t0 < 0) t0 = now;
  draw((now - t0) / 1000);
  requestAnimationFrame(frame);
}
document.fonts.ready.then(() => {
  t0 = performance.now();
  requestAnimationFrame(frame);
});
