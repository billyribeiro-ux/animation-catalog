/**
 * Gecko toe-pad adhesion, backlit macro. Every frame is a pure function of the clock:
 * pad geometry, hair field, snap flash, labels and readouts are all derived from t, so
 * the cycle warm-starts, loops and never holds state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ROLL_T = 2.0; // seconds of tip-first roll-on
const HOLD_T = 1.0; // seconds held at full bond under shear
const PEEL_T = 0.9; // seconds of peel before the snap
const LIFT_FROM = 16; // shaft angle when the peel starts, degrees
const LIFT_RATE = 22; // degrees gained across the peel
const CRIT = 30; // critical shaft angle where the bond snaps
const OFF_T = 1.6; // seconds free after the snap
const RET_T = 1.24; // seconds re-coiling for the next plant
const CURL = 150; // px the unrolled bow bulges from the glass
const ARC_R = 132; // px radius of the peeled flap
// -----------------------------------------------------------------------------------------------

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeIO = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const easeOut = (x) => { x = clamp(x); return 1 - (1 - x) * (1 - x); };

const PF_SNAP = (CRIT - LIFT_FROM) / LIFT_RATE;
const SNAP_T = ROLL_T + HOLD_T + PEEL_T * (1 - Math.sqrt(Math.max(0.0001, 1 - PF_SNAP)));
const LOOP = SNAP_T + OFF_T + RET_T;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// The scene is drawn in a 1280x720 design space, scaled and centred on the real box.
const DW = 1280;
const DH = 720;
const WALL_X = 896; // the glowing glass line
const PAD_TH = 76; // pad thickness
const PAD_X = WALL_X - PAD_TH / 2; // pad centreline when flat
const Y_TIP = 173;
const Y_BASE = 569;
const PAD_L = Y_BASE - Y_TIP;
const FOOT0 = { x: 640, y: 668, r: 34 };

let view = { w: DW, h: DH, s: 1, ox: 0, oy: 0 };
let fontsReady = false;
let t0 = -1;

const gradBand = ctx.createLinearGradient(WALL_X, 0, WALL_X + 300, 0);
gradBand.addColorStop(0, 'rgba(206,229,243,0.95)');
gradBand.addColorStop(0.35, 'rgba(152,188,210,0.5)');
gradBand.addColorStop(1, 'rgba(152,188,210,0)');
const gradAmb = ctx.createRadialGradient(1010, 330, 40, 1010, 330, 640);
gradAmb.addColorStop(0, 'rgba(96,140,170,0.16)');
gradAmb.addColorStop(1, 'rgba(96,140,170,0)');

function layout() {
  const w = Math.max(320, hero.clientWidth);
  const h = Math.max(240, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  const s = Math.min(w / DW, h / DH);
  view = { w, h, s, ox: (w - DW * s) / 2, oy: (h - DH * s) / 2 };
}

// --- pad geometry -----------------------------------------------------------------------------

function cubicPt(p0, p1, p2, p3, u) {
  const v = 1 - u;
  return {
    x: v * v * v * p0.x + 3 * v * v * u * p1.x + 3 * v * u * u * p2.x + u * u * u * p3.x,
    y: v * v * v * p0.y + 3 * v * v * u * p1.y + 3 * v * u * u * p2.y + u * u * u * p3.y,
  };
}

// The coiled part of the pad: a bow from the junction J back to the fixed base anchor.
function bowCtrl(fr) {
  const J = { x: PAD_X, y: Y_TIP + fr * PAD_L };
  const b = (1 - fr) * CURL;
  const dy = Y_BASE - J.y;
  return { J, c1: { x: J.x - b * 1.5, y: J.y + dy * 0.3 }, c2: { x: PAD_X - b * 1.5, y: Y_BASE - dy * 0.3 } };
}

// The peeled flap: a circular arc leaving the wall at shaft angle A.
function arcPts(pf, angDeg, r, off) {
  const J2 = { x: PAD_X, y: Y_TIP + pf * PAD_L };
  const a = (angDeg * Math.PI) / 180;
  const C = { x: J2.x - r * Math.cos(a), y: J2.y + r * Math.sin(a) };
  const phi0 = -a;
  const theta = (pf * PAD_L) / r;
  const n = 30;
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const phi = phi0 - (theta * i) / n;
    pts.push({ x: C.x + r * Math.cos(phi) + off.x, y: C.y + r * Math.sin(phi) + off.y });
  }
  return pts; // [0] = junction on the wall, [n] = tip
}

// Free-hanging pose after the snap: a soft curve from the recoiled base to the lifted tip.
function offPts(k) {
  const P0 = { x: 858 - 60 * k, y: 569 - 30 * k };
  const c1 = { x: 760 - 20 * k, y: 480 + 8 * k };
  const c2 = { x: 668 - 18 * k, y: 415 - 12 * k };
  const P3 = { x: 642 - 12 * k, y: 392 - 16 * k };
  const out = [];
  for (let i = 0; i <= 64; i++) out.push(cubicPt(P3, c2, c1, P0, i / 64)); // tip first
  return out;
}

function pose(t) {
  t = ((t % LOOP) + LOOP) % LOOP;
  if (t < ROLL_T) return { mode: 'roll', fr: easeIO(t / ROLL_T) };
  if (t < ROLL_T + HOLD_T) return { mode: 'hold', fr: 1 };
  if (t < SNAP_T) {
    const pf = easeOut((t - ROLL_T - HOLD_T) / PEEL_T);
    return { mode: 'peel', pf, ang: LIFT_FROM + LIFT_RATE * pf, aFade: 1 };
  }
  if (t < SNAP_T + OFF_T) {
    const k = easeOut((t - SNAP_T) / 0.5);
    return {
      mode: 'off', k, ang: LIFT_FROM + LIFT_RATE * PF_SNAP,
      flash: 1 - clamp((t - SNAP_T) / 0.9), aFade: 1 - clamp((t - SNAP_T) / 1.0),
    };
  }
  return { mode: 'return', retK: easeIO((t - SNAP_T - OFF_T) / RET_T), ang: LIFT_FROM + LIFT_RATE * PF_SNAP };
}

function centerline(p) {
  const N = 64;
  const pts = [];
  const push = (x, y, u, bonded) => pts.push({ x, y, u, bonded });
  if (p.mode === 'roll' || p.mode === 'hold') {
    const fr = p.fr;
    const { J, c1, c2 } = bowCtrl(fr);
    const B0 = { x: PAD_X, y: Y_BASE };
    const nf = Math.max(2, Math.round(N * fr));
    for (let i = 0; i <= nf; i++) {
      const u = (i / nf) * fr;
      push(PAD_X, Y_TIP + u * PAD_L, u, true);
    }
    for (let i = 1; i <= N - nf; i++) {
      const q = i / (N - nf);
      const pt = cubicPt(J, c1, c2, B0, q);
      push(pt.x, pt.y, fr + q * (1 - fr), false);
    }
  } else if (p.mode === 'peel') {
    const arc = arcPts(p.pf, p.ang, ARC_R, { x: 0, y: 0 });
    const na = Math.max(2, Math.round(N * p.pf));
    for (let i = 0; i <= na; i++) {
      const q = i / na;
      const pt = arc[Math.round(q * (arc.length - 1))];
      push(pt.x, pt.y, q * p.pf, false);
    }
    for (let i = 1; i <= N - na; i++) {
      const u = p.pf + (i / (N - na)) * (1 - p.pf);
      push(PAD_X, Y_TIP + u * PAD_L, u, true);
    }
  } else {
    const free = offPts(p.mode === 'off' ? p.k : 1);
    const { J, c1, c2 } = bowCtrl(0);
    const B0 = { x: PAD_X, y: Y_BASE };
    const home = [];
    for (let i = 0; i <= N; i++) home.push(cubicPt(J, c1, c2, B0, i / N));
    const k = p.mode === 'return' ? p.retK : 0;
    for (let i = 0; i <= N; i++) {
      push(lerp(free[i].x, home[i].x, k), lerp(free[i].y, home[i].y, k), i / N, false);
    }
  }
  // normals (toward the glass) for hairs and the edge highlight
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    let tx = b.x - a.x;
    let ty = b.y - a.y;
    const len = Math.hypot(tx, ty) || 1;
    tx /= len; ty /= len;
    const n1 = { x: -ty, y: tx };
    const n2 = { x: ty, y: -tx };
    const n = n1.x >= n2.x ? n1 : n2;
    pts[i].nx = n.x; pts[i].ny = n.y;
  }
  return pts;
}

// --- drawing ----------------------------------------------------------------------------------

function drawLeg(pts, p) {
  const base = pts[pts.length - 1];
  const k = p.mode === 'off' ? p.k : p.mode === 'return' ? 1 - p.retK : 0;
  const foot = { x: FOOT0.x - 50 * k, y: FOOT0.y - 8 * k, r: FOOT0.r };
  const path = new Path2D();
  path.moveTo(base.x, base.y);
  path.quadraticCurveTo(base.x - 120, (base.y + foot.y) / 2 + 30, foot.x, foot.y);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(146,190,216,0.45)';
  ctx.lineWidth = 32;
  ctx.stroke(path);
  ctx.strokeStyle = '#111923';
  ctx.lineWidth = 26;
  ctx.stroke(path);
  ctx.beginPath();
  ctx.arc(foot.x, foot.y, foot.r, 0, Math.PI * 2);
  ctx.fillStyle = '#111923';
  ctx.fill();
  ctx.strokeStyle = 'rgba(146,190,216,0.45)';
  ctx.lineWidth = 3;
  ctx.stroke();
}

function drawPad(pts) {
  const path = new Path2D();
  path.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) path.lineTo(pts[i].x, pts[i].y);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(146,190,216,0.5)';
  ctx.lineWidth = PAD_TH + 7;
  ctx.stroke(path);
  ctx.strokeStyle = '#131c28';
  ctx.lineWidth = PAD_TH;
  ctx.stroke(path);
  ctx.strokeStyle = 'rgba(8,13,20,0.9)';
  ctx.lineWidth = PAD_TH * 0.4;
  ctx.stroke(path);
  const hi = new Path2D();
  for (let i = 0; i < pts.length; i++) {
    const x = pts[i].x + pts[i].nx * PAD_TH * 0.26;
    const y = pts[i].y + pts[i].ny * PAD_TH * 0.26;
    if (i === 0) hi.moveTo(x, y); else hi.lineTo(x, y);
  }
  ctx.strokeStyle = 'rgba(198,228,246,0.22)';
  ctx.lineWidth = 9;
  ctx.stroke(hi);
}

function drawFreeHairs(pts, p) {
  ctx.lineCap = 'round';
  for (let i = 1; i < pts.length - 2; i += 3) {
    const q = pts[i];
    if (q.bonded) continue;
    const ax = q.x + q.nx * PAD_TH * 0.5;
    const ay = q.y + q.ny * PAD_TH * 0.5;
    const gap = WALL_X - ax;
    if (gap < 10) continue;
    const reach = Math.min(gap * 0.72, 30);
    const lean = Math.sin(i * 2.7) * 5;
    const ex = ax + q.nx * reach;
    const ey = ay + q.ny * reach;
    ctx.strokeStyle = 'rgba(150,206,230,0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo(ax + q.nx * reach * 0.5 - q.ny * lean, ay + q.ny * reach * 0.5 + q.nx * lean, ex, ey);
    ctx.stroke();
  }
  // hairs stretching at the peel front, just before they let go
  if (p.mode === 'peel') {
    ctx.strokeStyle = 'rgba(198,238,250,0.9)';
    ctx.lineWidth = 1.2;
    for (let i = 1; i < pts.length; i++) {
      const q = pts[i];
      if (q.u <= p.pf && q.u > p.pf - 0.06) {
        const ax = q.x + q.nx * PAD_TH * 0.5;
        const gap = WALL_X - 2 - ax;
        if (gap > 6) {
          ctx.beginPath();
          ctx.moveTo(ax, q.y);
          ctx.lineTo(WALL_X - 2, q.y + 3);
          ctx.stroke();
        }
      }
    }
  }
}

function drawFringe(pts) {
  ctx.lineCap = 'butt';
  for (let i = 1; i < pts.length - 1; i += 2) {
    const q = pts[i];
    if (!q.bonded) continue;
    const x = q.x + PAD_TH * 0.48;
    const lean = Math.sin(i * 1.9) * 3;
    ctx.strokeStyle = 'rgba(7,11,17,0.85)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x, q.y - 3);
    ctx.lineTo(x + lean, q.y + 8);
    ctx.stroke();
  }
}

function drawClaw(pts) {
  const tip = pts[0];
  const nxt = pts[2] || pts[1];
  let dx = tip.x - nxt.x;
  let dy = tip.y - nxt.y;
  const len = Math.hypot(dx, dy) || 1;
  dx /= len; dy /= len;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#dcedf6';
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(tip.x + dx * 2, tip.y + dy * 2);
  ctx.quadraticCurveTo(tip.x + dx * 18 + tip.nx * 22, tip.y + dy * 18 + tip.ny * 22, tip.x + dx * 24 + tip.nx * 34, tip.y + dy * 24 + tip.ny * 34);
  ctx.stroke();
}

function drawFlash(p) {
  if (!(p.flash > 0)) return;
  const R = { x: PAD_X + 6, y: Y_TIP + PAD_L * 0.82 };
  const q = 1 - p.flash;
  ctx.strokeStyle = `rgba(255,200,132,${(p.flash * 0.9).toFixed(3)})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(R.x, R.y, 8 + 56 * q, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(255,208,150,${(p.flash * 0.7).toFixed(3)})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.4;
    const r0 = 14 + 20 * q;
    const r1 = r0 + 12 + 16 * q;
    ctx.beginPath();
    ctx.moveTo(R.x + Math.cos(a) * r0, R.y + Math.sin(a) * r0);
    ctx.lineTo(R.x + Math.cos(a) * r1, R.y + Math.sin(a) * r1);
    ctx.stroke();
  }
  ctx.fillStyle = `rgba(255,232,190,${p.flash.toFixed(3)})`;
  ctx.beginPath();
  ctx.arc(R.x, R.y, 6, 0, Math.PI * 2);
  ctx.fill();
}

function drawAngleNote(p) {
  const alpha = p.mode === 'peel' ? 1 : p.mode === 'off' ? p.aFade : 0;
  if (alpha <= 0.01) return;
  const J2 = p.mode === 'peel' ? { x: PAD_X, y: Y_TIP + p.pf * PAD_L } : { x: PAD_X, y: Y_BASE };
  const a = (p.ang * Math.PI) / 180;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.setLineDash([5, 5]);
  ctx.strokeStyle = 'rgba(200,225,240,0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(J2.x, J2.y);
  ctx.lineTo(J2.x, J2.y + 62);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(255,194,125,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(J2.x, J2.y);
  ctx.lineTo(J2.x - Math.sin(a) * 74, J2.y - Math.cos(a) * 74);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(230,240,248,0.8)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(J2.x, J2.y, 26, -Math.PI / 2, -Math.PI / 2 - a, true);
  ctx.stroke();
  ctx.restore();
}

function chip(x, y, w, h, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fillStyle = 'rgba(9,14,20,0.82)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(150,182,206,0.4)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function labelChip(x, y, w, h, text, alpha) {
  chip(x, y, w, h, alpha);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#dfe9f2';
  ctx.font = '500 12.5px "Inter Var"';
  ctx.letterSpacing = '0.5px';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + 12, y + h / 2 + 1);
  ctx.letterSpacing = '0px';
  ctx.restore();
}

function leader(x0, y0, x1, y1, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = 'rgba(180,205,225,0.65)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  ctx.fillStyle = 'rgba(210,232,246,0.95)';
  ctx.beginPath();
  ctx.arc(x1, y1, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawLabels(p, t) {
  // setal fringe label, pinned to a patch of the bonded fringe
  const bondLen = p.mode === 'roll' ? p.fr * PAD_L : p.mode === 'hold' ? PAD_L : 0;
  const a1 = clamp((t - 0.5) / 0.35) * clamp((bondLen - 100) / 40);
  if (a1 > 0.02) {
    labelChip(966, 229, 210, 30, 'setal fringe · 14 000 / mm²', a1);
    leader(966, 244, WALL_X - 3, Y_TIP + 92, a1);
  }
  // peel front label, following the junction as it travels
  if (p.mode === 'peel' || p.mode === 'off') {
    const a2 = p.mode === 'peel' ? 1 : 1 - clamp((t - SNAP_T) / 0.35);
    if (a2 > 0.02) {
      const J2 = p.mode === 'peel' ? { x: PAD_X, y: Y_TIP + p.pf * PAD_L } : { x: PAD_X, y: Y_BASE };
      labelChip(J2.x - 218, J2.y + 8, 158, 28, `peel front · ${Math.round(p.ang)}°`, a2);
      leader(J2.x - 60, J2.y + 22, J2.x - 2, J2.y, a2);
    }
  }
}

function drawChip(p) {
  let c;
  if (p.mode === 'roll') c = { tag: 'ROLL-ON', col: '#8fd4e8', big: `${String(Math.round(p.fr * 100)).padStart(3, '0')}% BONDED`, sub: 'contact front descends tip-first' };
  else if (p.mode === 'hold') c = { tag: 'BONDED', col: '#9fe8b5', big: 'SHEAR 0.4 N', sub: 'setal fringe at full contact' };
  else if (p.mode === 'peel') c = { tag: 'PEEL', col: '#ffc27d', big: `${Math.round(p.ang)}° / ${CRIT}°`, sub: 'shaft angle climbing to release' };
  else if (p.mode === 'off') c = { tag: 'SNAP', col: '#ffc27d', big: 'RELEASED', sub: 'bond broke past 30° · recoil' };
  else c = { tag: 'NEXT STEP', col: '#8fd4e8', big: 'RE-COILING', sub: 'toe re-loads for the next plant' };

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(46, 586, 330, 106, 12);
  ctx.fillStyle = 'rgba(9,13,19,0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,172,198,0.38)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.letterSpacing = '3px';
  ctx.font = '600 12px "Inter Var"';
  ctx.fillStyle = c.col;
  ctx.fillText(c.tag, 68, 618);
  ctx.letterSpacing = '0.5px';
  ctx.font = '700 28px "Inter Var"';
  ctx.fillStyle = '#eef4f9';
  ctx.fillText(c.big, 68, 652);
  ctx.letterSpacing = '0px';
  ctx.font = '400 12.5px "Inter Var"';
  ctx.fillStyle = '#93a4b3';
  ctx.fillText(c.sub, 68, 678);
  ctx.restore();
}

function drawShearArrow(p) {
  if (p.mode !== 'hold') return;
  const x = PAD_X - PAD_TH - 30;
  const y = Y_TIP + PAD_L * 0.52;
  ctx.save();
  ctx.strokeStyle = 'rgba(170,208,232,0.75)';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y + 26);
  ctx.lineTo(x, y - 20);
  ctx.moveTo(x - 7, y - 12);
  ctx.lineTo(x, y - 24);
  ctx.lineTo(x + 7, y - 12);
  ctx.stroke();
  ctx.restore();
}

function drawScene(t) {
  const p = pose(t);
  const pts = centerline(p);
  ctx.fillStyle = gradAmb;
  ctx.fillRect(560, 0, 720, 720);
  ctx.fillStyle = gradBand;
  ctx.fillRect(WALL_X, 0, 300, 720);
  ctx.fillStyle = 'rgba(219,240,250,0.95)';
  ctx.fillRect(WALL_X - 2, 0, 3.5, 720);
  ctx.fillStyle = 'rgba(219,240,250,0.18)';
  ctx.fillRect(WALL_X + 26, 0, 1.5, 720);
  ctx.fillRect(WALL_X + 64, 0, 1.5, 720);
  ctx.fillRect(WALL_X + 118, 0, 1.5, 720);
  drawLeg(pts, p);
  drawFreeHairs(pts, p);
  drawPad(pts);
  drawFringe(pts);
  drawClaw(pts);
  drawShearArrow(p);
  drawFlash(p);
  drawAngleNote(p);
  if (fontsReady) {
    drawLabels(p, t);
    drawChip(p);
  }
}

function draw(t) {
  const g = ctx.createRadialGradient(view.w / 2, view.h / 2, Math.min(view.w, view.h) * 0.42, view.w / 2, view.h / 2, Math.hypot(view.w, view.h) * 0.62);
  g.addColorStop(0, 'rgba(4,7,11,0)');
  g.addColorStop(1, 'rgba(4,7,11,0.55)');
  ctx.fillStyle = '#070a10';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.save();
  ctx.translate(view.ox, view.oy);
  ctx.scale(view.s, view.s);
  drawScene(t);
  ctx.restore();
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, view.w, view.h);
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  const t = t0 < 0 ? 0 : (now - t0) / 1000;
  draw(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

Promise.all([
  document.fonts.load('600 16px "Inter Var"'),
  document.fonts.load('700 30px "Inter Var"'),
  document.fonts.load('400 16px "Inter Var"'),
]).then(() => {
  fontsReady = true;
  t0 = performance.now();
}).catch(() => {
  fontsReady = true;
  t0 = performance.now();
});
