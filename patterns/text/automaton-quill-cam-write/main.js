/**
 * Automaton quill writer. A canvas-drawn brass arm with two joints carries a quill: scroll
 * scrubs the whole write, from the quill waiting dipped in the inkwell, one blot on the
 * paper, through every stroke of the headline (laid down with a cam-driven tremor that
 * strengthens at each serif), to a signed underline flourish and rest. Everything drawn is
 * a pure function of scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.5; // seconds the pen lags behind the scroll
const LETTER_H = 0.115; // height of the written headline, fraction of viewport height
const LINE_Y = 0.46; // vertical position of the writing line
const TREMOR = 1.4; // amplitude in px of the cam-driven tremor
const HEADLINE = 'DEAR READER'; // the word the machine writes
const INK = '#241c12';
const PAPER = '#f2e9d6';
const DESK = '#241a10';
const BRASS = '#b3894e';
const BRASS_DARK = '#7c5c31';
const BRASS_HI = '#e7cb96';
// ---------------------------------------------------------------------------------------------

const GLYPHS = {
  D: {
    adv: 58,
    strokes: [
      { w: 7, pts: [[8, 6], [8, 70]] },
      { w: 6.5, pts: [[8, 6], [36, 7], [52, 20], [52, 50], [36, 69], [8, 70]] },
      { w: 2.6, pts: [[2, 6], [14, 6]] },
      { w: 2.6, pts: [[2, 70], [14, 70]] },
    ],
  },
  E: {
    adv: 52,
    strokes: [
      { w: 7, pts: [[12, 6], [12, 70]] },
      { w: 5, pts: [[12, 6], [48, 6]] },
      { w: 5, pts: [[12, 38], [40, 38]] },
      { w: 5, pts: [[12, 70], [50, 70]] },
      { w: 2.6, pts: [[6, 70], [18, 70]] },
    ],
  },
  A: {
    adv: 62,
    strokes: [
      { w: 7, pts: [[32, 4], [8, 70]] },
      { w: 7, pts: [[32, 4], [56, 70]] },
      { w: 5, pts: [[17, 48], [47, 48]] },
      { w: 2.6, pts: [[2, 70], [14, 70]] },
      { w: 2.6, pts: [[50, 70], [62, 70]] },
    ],
  },
  R: {
    adv: 58,
    strokes: [
      { w: 7, pts: [[10, 6], [10, 70]] },
      { w: 6.5, pts: [[10, 6], [34, 7], [45, 16], [45, 25], [34, 34], [10, 34]] },
      { w: 6.5, pts: [[32, 34], [54, 70]] },
      { w: 2.6, pts: [[4, 6], [16, 6]] },
      { w: 2.6, pts: [[4, 70], [16, 70]] },
      { w: 2.6, pts: [[48, 70], [60, 70]] },
    ],
  },
  ' ': { adv: 30, strokes: [] },
};

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const camEl = document.querySelector('[data-cam]');
const pctEl = document.querySelector('[data-pct]');
const barEl = document.querySelector('[data-bar]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let segs = [];
let TOTAL = 1;
let blotAt = 0;
let flourishStart = 0;
let blotPoint = [0, 0];
let paperRect = { x: 0, y: 0, w: 0, h: 0, rot: -0.019 };
let flecks = [];

// Catmull-Rom sampling for the flourish curve.
function catmull(pts, per) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let j = 0; j < per; j++) {
      const u = j / per;
      const u2 = u * u;
      const u3 = u2 * u;
      out.push([
        0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * u + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * u2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * u3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * u + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * u2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * u3),
      ]);
    }
  }
  out.push(pts[pts.length - 1].slice());
  return out;
}

function buildPath() {
  segs = [];
  blotAt = 0;
  const s = (H * LETTER_H) / 76;
  const baseY = H * LINE_Y;
  let x = W * 0.13;
  const x0 = x;

  const push = (x0p, y0p, x1p, y1p, opts) => {
    segs.push(Object.assign({ x0: x0p, y0: y0p, x1: x1p, y1: y1p, w: 0, ink: false, hop: false, serif: false, len: Math.hypot(x1p - x0p, y0p === undefined ? 0 : x1p - x0p) || Math.hypot(x1p - x0p, y1p - y0p) }, opts));
    const seg = segs[segs.length - 1];
    seg.len = Math.hypot(seg.x1 - seg.x0, seg.y1 - seg.y0) || 0.5;
  };
  const hop = (ax, ay, bx, by) => push(ax, ay, bx, by, { hop: true });

  const wellC = W * 0.855;
  const wellTop = [wellC, H * 0.53];
  // The pen waits submerged in the ink, so the first frame shows the dip.
  const wellDip = [wellC, H * 0.612];

  // Phase 1: up out of the inkwell dip, over to the paper, one blot.
  hop(wellDip[0], wellDip[1], wellTop[0], wellTop[1]);
  const blot = [x0 + 6 * s, baseY + 12];
  hop(wellTop[0], wellTop[1], blot[0], blot[1]);
  blotAt = segs.reduce((n, seg) => n + seg.len, 0);
  blotPoint = blot;
  let cursor = blot.slice();

  // Phase 2: every stroke of the headline, pen-up hops between strokes.
  for (const ch of HEADLINE) {
    const g = GLYPHS[ch] || GLYPHS[' '];
    const top = baseY - 76 * s;
    let last = null;
    for (const st of g.strokes) {
      const pts = st.pts.map((p) => [x + p[0] * s, top + p[1] * s]);
      if (last) hop(last[0], last[1], pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) {
        push(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], { ink: true, w: Math.max(2.2, st.w * s), serif: st.w < 3 });
      }
      last = pts[pts.length - 1];
    }
    x += (g.adv + 12) * s;
    cursor = last || cursor;
  }
  const xEnd = x - 12 * s;

  // Phase 3: signed underline flourish, a final tick, then rest.
  const flow = catmull(
    [
      [x0 + 30 * s, baseY + 36],
      [x0 + 180 * s, baseY + 54],
      [xEnd - 160 * s, baseY + 52],
      [xEnd - 60 * s, baseY + 26],
      [xEnd - 30 * s, baseY + 54],
      [xEnd - 100 * s, baseY + 64],
    ],
    8
  );
  flourishStart = segs.reduce((n, seg) => n + seg.len, 0);
  hop(cursor[0], cursor[1], flow[0][0], flow[0][1]);
  for (let i = 1; i < flow.length; i++) {
    push(flow[i - 1][0], flow[i - 1][1], flow[i][0], flow[i][1], { ink: true, w: 3.5, serif: false });
  }
  push(flow[flow.length - 1][0], flow[flow.length - 1][1], xEnd + 44 * s, baseY + 20, { ink: true, w: 3.5, serif: false });
  hop(xEnd + 44 * s, baseY + 20, W * 0.7, H * 0.34);

  TOTAL = segs.reduce((n, seg) => n + seg.len, 0);

  paperRect = { x: W * 0.09, y: H * 0.16, w: W * 0.66, h: H * 0.68, rot: -0.019 };
  flecks = [];
  let sd = 9;
  const rnd = () => {
    sd = (sd * 16807) % 2147483647;
    return sd / 2147483647;
  };
  for (let i = 0; i < 42; i++) flecks.push([rnd(), rnd(), rnd() * 1.6 + 0.5]);
}

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildPath();
}

function solveIk(sx, sy, tx, ty, L1, L2) {
  let dx = tx - sx;
  let dy = ty - sy;
  let d = Math.hypot(dx, dy);
  d = Math.max(Math.abs(L1 - L2) + 2, Math.min(L1 + L2 - 2, d));
  const a = Math.atan2(dy, dx);
  const cosA = (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d);
  const ang = Math.acos(Math.max(-1, Math.min(1, cosA)));
  const cand = [a - ang, a + ang].map((b) => ({ x: sx + Math.cos(b) * L1, y: sy + Math.sin(b) * L1 }));
  const score = (e) => Math.max(0, -e.y) + Math.max(0, e.y - H) + Math.max(0, -e.x) + Math.max(0, e.x - W) + (e.y > sy ? 80 : 0);
  cand.sort((p, q) => score(p) - score(q));
  return cand[0];
}

// Position of the pen at distance D along the path: point, lift (pen-up hops), tremor.
function penAt(D) {
  let cum = 0;
  for (const seg of segs) {
    const end = cum + seg.len;
    if (D <= end || seg === segs[segs.length - 1]) {
      const u = clamp01((D - cum) / seg.len);
      const dx = seg.x1 - seg.x0;
      const dy = seg.y1 - seg.y0;
      const L = seg.len || 1;
      const px = -dy / L;
      const py = dx / L;
      const serifAmp = seg.serif ? 2.3 : seg.hop ? 0.5 : 1;
      const amp = TREMOR * serifAmp * Math.min(1, Math.max(0.25, u * 6));
      const off = amp * (Math.sin(D * 0.115) + 0.6 * Math.sin(D * 0.047 + 1.7));
      const lift = seg.hop ? 24 * Math.sin(Math.PI * u) : 0;
      return { x: seg.x0 + dx * u + px * off, y: seg.y0 + dy * u + py * off - lift };
    }
    cum = end;
  }
  return { x: segs[0].x0, y: segs[0].y0 };
}

const clamp01 = (x) => Math.max(0, Math.min(1, x));

function drawInk(D) {
  ctx.strokeStyle = INK;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  let cum = 0;
  for (const seg of segs) {
    const end = cum + seg.len;
    if (seg.ink && D > cum) {
      const frac = clamp01((D - cum) / seg.len);
      const dx = seg.x1 - seg.x0;
      const dy = seg.y1 - seg.y0;
      const L = seg.len || 1;
      const px = -dy / L;
      const py = dx / L;
      const amp = TREMOR * (seg.serif ? 2.3 : 1);
      const chunks = Math.max(2, Math.ceil(seg.len * frac / 12));
      ctx.lineWidth = seg.w;
      ctx.beginPath();
      for (let c = 0; c <= chunks; c++) {
        const u = Math.min(frac, c / chunks);
        const dd = cum + u * L;
        const off = amp * (Math.sin(dd * 0.115) + 0.6 * Math.sin(dd * 0.047 + 1.7)) * Math.min(1, Math.max(0.2, u * 6));
        const X = seg.x0 + dx * u + px * off;
        const Y = seg.y0 + dy * u + py * off;
        if (c === 0) ctx.moveTo(X, Y);
        else ctx.lineTo(X, Y);
      }
      ctx.stroke();
    }
    cum = end;
  }
}

function draw(p) {
  const D = p * TOTAL;
  ctx.fillStyle = DESK;
  ctx.fillRect(0, 0, W, H);
  // Wood grain and vignette.
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  for (let i = 0; i < 6; i++) {
    ctx.globalAlpha = 0.05 + 0.02 * (i % 3);
    ctx.beginPath();
    ctx.moveTo(0, (H * (i + 1)) / 7 + (i % 2) * 8);
    ctx.bezierCurveTo(W * 0.3, (H * (i + 1)) / 7 - 14, W * 0.7, (H * (i + 1)) / 7 + 16, W, (H * (i + 1)) / 7);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const vig = ctx.createRadialGradient(W * 0.45, H * 0.45, H * 0.2, W * 0.45, H * 0.45, Math.max(W, H) * 0.85);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(0, 0, 0, 0.55)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  // Paper sheet.
  ctx.save();
  ctx.translate(paperRect.x + paperRect.w / 2, paperRect.y + paperRect.h / 2);
  ctx.rotate(paperRect.rot);
  const sh = ctx.createLinearGradient(0, -paperRect.h / 2, 0, paperRect.h / 2);
  sh.addColorStop(0, '#f6eedd');
  sh.addColorStop(1, PAPER);
  ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = sh;
  ctx.fillRect(-paperRect.w / 2, -paperRect.h / 2, paperRect.w, paperRect.h);
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(120, 96, 60, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-paperRect.w / 2 + 1, -paperRect.h / 2 + 1, paperRect.w - 2, paperRect.h - 2);
  ctx.fillStyle = 'rgba(120, 96, 60, 0.12)';
  for (const f of flecks) {
    ctx.beginPath();
    ctx.arc((f[0] - 0.5) * paperRect.w, (f[1] - 0.5) * paperRect.h, f[2], 0, Math.PI * 2);
    ctx.fill();
  }
  // Ruled guide line under the writing.
  const baseY = H * LINE_Y;
  ctx.strokeStyle = 'rgba(60, 44, 20, 0.1)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-paperRect.w / 2 + 30, baseY + 16);
  ctx.lineTo(paperRect.w / 2 - 30, baseY + 16);
  ctx.stroke();
  ctx.restore();

  // Ink, blot: drawn in viewport coordinates but tilted with the paper's rotation.
  ctx.save();
  const pcx = paperRect.x + paperRect.w / 2;
  const pcy = paperRect.y + paperRect.h / 2;
  ctx.translate(pcx, pcy);
  ctx.rotate(paperRect.rot);
  ctx.translate(-pcx, -pcy);
  drawInk(D);
  if (D > blotAt) {
    const grad = ctx.createRadialGradient(blotPoint[0], blotPoint[1], 0, blotPoint[0], blotPoint[1], 10);
    grad.addColorStop(0, 'rgba(36, 28, 18, 0.95)');
    grad.addColorStop(1, 'rgba(36, 28, 18, 0.25)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(blotPoint[0], blotPoint[1], 10, 7, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(36, 28, 18, 0.8)';
    ctx.beginPath();
    ctx.arc(blotPoint[0] + 16, blotPoint[1] + 6, 2, 0, Math.PI * 2);
    ctx.arc(blotPoint[0] - 12, blotPoint[1] - 8, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Pedestal column.
  const shX = W * 0.94;
  const shY = H * 0.26;
  ctx.fillStyle = '#3a2c1a';
  ctx.fillRect(shX - 14, shY, 28, H - shY);
  ctx.fillStyle = BRASS;
  ctx.fillRect(shX - 11, shY, 8, H - shY);
  ctx.fillStyle = BRASS_DARK;
  ctx.fillRect(shX - 30, H - 16, 60, 12);
  ctx.fillRect(shX - 24, shY - 6, 48, 10);

  // Arm: two-bone IK from the shoulder to the quill collar.
  const L1 = Math.hypot(W, H) * 0.36;
  const L2 = L1;
  const k = H / 720;
  const tip = penAt(D);
  let wx = tip.x + 26 * k;
  let wy = tip.y - 78 * k;
  let dx = wx - shX;
  let dy = wy - shY;
  let d = Math.hypot(dx, dy);
  const dClamped = Math.max(Math.abs(L1 - L2) + 2, Math.min(L1 + L2 - 2, d));
  const elbow = solveIk(shX, shY, wx, wy, L1, L2);
  if (dClamped !== d) {
    const ang = Math.atan2(wy - shY, wx - shX);
    wx = shX + Math.cos(ang) * dClamped;
    wy = shY + Math.sin(ang) * dClamped;
  }
  const limb = (ax, ay, bx, by, wOut, wIn) => {
    ctx.strokeStyle = BRASS_DARK;
    ctx.lineWidth = wOut;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = wIn;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.strokeStyle = BRASS_HI;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
  };
  limb(shX, shY, elbow.x, elbow.y, 15, 10);
  limb(elbow.x, elbow.y, wx, wy, 12, 8);
  const joint = (jx, jy, r) => {
    ctx.fillStyle = BRASS;
    ctx.beginPath();
    ctx.arc(jx, jy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = BRASS_DARK;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(60, 40, 16, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(jx - r * 0.6, jy);
    ctx.lineTo(jx + r * 0.6, jy);
    ctx.stroke();
    ctx.fillStyle = BRASS_HI;
    ctx.beginPath();
    ctx.arc(jx - r * 0.3, jy - r * 0.3, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  };
  joint(shX, shY, 16 * k);
  joint(elbow.x, elbow.y, 12 * k);
  joint(wx, wy, 9 * k);

  // Quill: holder to the tip, feather rising from the collar.
  const qdx = tip.x - wx;
  const qdy = tip.y - wy;
  const ql = Math.hypot(qdx, qdy) || 1;
  const ux = qdx / ql;
  const uy = qdy / ql;
  ctx.strokeStyle = '#6b5638';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(wx, wy);
  ctx.lineTo(tip.x, tip.y);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(tip.x - ux * 8, tip.y - uy * 8);
  ctx.lineTo(tip.x, tip.y);
  ctx.stroke();
  const fbx = wx + ux * 8;
  const fby = wy + uy * 8;
  const ftx = wx - ux * 66 * k - uy * 6;
  const fty = wy - uy * 66 * k + ux * 6;
  const perpX = -uy;
  const perpY = ux;
  ctx.fillStyle = '#ece1cb';
  ctx.strokeStyle = '#a8926c';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(fbx + perpX * 3, fby + perpY * 3);
  ctx.quadraticCurveTo((fbx + ftx) / 2 + perpX * 16 * k, (fby + fty) / 2 + perpY * 16 * k, ftx + perpX * 2, fty + perpY * 2);
  ctx.quadraticCurveTo((fbx + ftx) / 2 - perpX * 16 * k, (fby + fty) / 2 - perpY * 16 * k, fbx - perpX * 3, fby - perpY * 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(150, 128, 92, 0.7)';
  ctx.lineWidth = 1;
  for (let i = 1; i <= 4; i++) {
    const u = i / 5;
    const mx = fbx + (ftx - fbx) * u;
    const my = fby + (fty - fby) * u;
    ctx.beginPath();
    ctx.moveTo(mx + perpX * 12 * k * (1 - u * 0.5), my + perpY * 12 * k * (1 - u * 0.5));
    ctx.lineTo(mx - perpX * 12 * k * (1 - u * 0.5), my - perpY * 12 * k * (1 - u * 0.5));
    ctx.stroke();
  }
  ctx.strokeStyle = '#3d3020';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(fbx, fby);
  ctx.lineTo(ftx, fty);
  ctx.stroke();

  // Inkwell, seated in front: the arm passes behind the pot.
  const wellC = W * 0.855;
  const bw = 78;
  const bTop = H * 0.552;
  const bH = H * 0.16;
  ctx.fillStyle = 'rgba(52, 60, 74, 0.5)';
  ctx.beginPath();
  ctx.roundRect(wellC - bw / 2, bTop, bw, bH, 10);
  ctx.fill();
  ctx.fillStyle = 'rgba(24, 20, 16, 0.85)';
  ctx.beginPath();
  ctx.ellipse(wellC, bTop + bH * 0.42, bw * 0.36, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(190, 200, 215, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(wellC, bTop, bw * 0.44, 7, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(wellC, bTop, bw * 0.44, 7, 0, 0, Math.PI * 2);
  ctx.stroke();

  // The submerged shaft shows dimmed through the glass so the dip reads in the pot.
  if (tip.y > bTop && tip.y > wy && Math.abs(tip.x - wellC) < bw * 0.44) {
    const tRim = clamp01((bTop - wy) / (tip.y - wy));
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = '#6b5638';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(wx + (tip.x - wx) * tRim, wy + (tip.y - wy) * tRim);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(tip.x - ux * 8, tip.y - uy * 8);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function updateHud(p) {
  const pct = Math.round(clamp01(p) * 100);
  const D = clamp01(p) * TOTAL;
  pctEl.textContent = `QUILL ${String(pct).padStart(3, '0')}%`;
  barEl.style.transform = `scaleX(${clamp01(p)})`;
  camEl.textContent = D < blotAt ? 'CAM I — DIP' : D < flourishStart ? 'CAM II — WRITE' : 'CAM III — FLOURISH';
}

layout();
window.addEventListener('resize', () => {
  layout();
  draw(state.p);
  updateHud(state.p);
});

const state = { p: 0 };
gsap.to(state, {
  p: 1,
  ease: 'none',
  duration: 1,
  onUpdate() {
    draw(state.p);
    updateHud(state.p);
  },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

draw(0);
updateHud(0);
