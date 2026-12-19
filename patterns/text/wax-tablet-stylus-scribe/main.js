/**
 * Wax tablet scribe. A bronze stylus carves the word CERA into soft honey-brown wax, one
 * capital at a time, leaving a curling shaving at each stroke; then a thumb sweeps across and
 * smooths the tablet flat for the next draft. Every frame is a pure function of a looped
 * clock, so any moment of the cycle can be redrawn from t alone.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'CERA';
const WRITE_START = 1.15; // seconds into the loop when the first stroke begins
const GAP = 0.06; // seconds the stylus lifts between strokes
const SWEEP_IN = 5.65; // the thumb slides in from the left
const SWEEP_START = 5.9; // it presses down and starts smoothing
const SWEEP_END = 7.3; // it reaches the far edge of the wax
const SWEEP_OUT = 8.0; // it lifts away
const LOOP = 9.8; // seconds for the whole carve-and-smooth cycle
const CAP_W = 0.62; // letter width as a share of cap height
const TRACK = 0.34; // letter gap as a share of cap height
// ---------------------------------------------------------------------------------------------

// Capitals as polylines in a unit box: y 0 is the cap line, y 1 the baseline.
const GLYPHS = {
  C: [[[0.88, 0.22], [0.7, 0.02], [0.38, 0], [0.14, 0.16], [0.06, 0.5], [0.14, 0.84], [0.38, 1], [0.7, 0.98], [0.88, 0.78]]],
  E: [[[0.14, 0.02], [0.14, 0.98]], [[0.14, 0.02], [0.8, 0.02]], [[0.14, 0.5], [0.66, 0.5]], [[0.14, 0.98], [0.8, 0.98]]],
  R: [[[0.12, 0.98], [0.12, 0.02]], [[0.12, 0.02], [0.6, 0.04], [0.76, 0.16], [0.76, 0.32], [0.6, 0.44], [0.12, 0.44]], [[0.42, 0.44], [0.74, 0.98]]],
  A: [[[0.04, 0.98], [0.5, 0.02]], [[0.5, 0.02], [0.96, 0.98]], [[0.2, 0.64], [0.8, 0.64]]],
};

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let tab = null;
let wax = null;
let strokes = [];
let letters = [];
let curls = [];
let wordEnd = 0;
let capH = 100;
let bandY = 0;
let clockT = 0;
let t0 = 0;

const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const norm = (v, a, b) => clamp((v - a) / (b - a), 0, 1);
const ease = (k) => k * k * (3 - 2 * k);

function chainLen(pts) {
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return len;
}

function partial(pts, frac) {
  if (frac >= 1) return pts;
  const target = chainLen(pts) * frac;
  const out = [pts[0]];
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const seg = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (acc + seg >= target) {
      const k = seg > 0 ? (target - acc) / seg : 0;
      out.push([lerp(pts[i - 1][0], pts[i][0], k), lerp(pts[i - 1][1], pts[i][1], k)]);
      return out;
    }
    acc += seg;
    out.push(pts[i]);
  }
  return out;
}

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const th = H * 0.82;
  const tw = Math.min(th * 0.92, W * 0.46);
  tab = { x: W * 0.665 - tw / 2, y: H * 0.5 - th / 2 - 6, w: tw, h: th };
  wax = { x: tab.x + 34, y: tab.y + 34, w: tw - 68, h: th - 68 };
  buildWord();
}

function buildWord() {
  strokes = [];
  letters = [];
  curls = [];
  const n = WORD.length;
  capH = Math.min((wax.w - 104) / (n * CAP_W + (n - 1) * TRACK), (wax.h - 104) * 0.4);
  capH = Math.max(40, capH);
  const lw = capH * CAP_W;
  const total = n * lw + (n - 1) * capH * TRACK;
  const x0 = wax.x + (wax.w - total) / 2;
  const baseline = wax.y + wax.h * 0.52 + capH * 0.42;
  bandY = baseline - capH * 0.5;
  let t = WRITE_START;
  for (let i = 0; i < n; i++) {
    const lx = x0 + i * (lw + capH * TRACK);
    letters.push({ x0: lx, x1: lx + lw });
    for (const unit of GLYPHS[WORD[i]]) {
      const pts = unit.map((p) => [lx + p[0] * lw, baseline - (1 - p[1]) * capH]);
      const dur = 0.2 + 0.1 * (chainLen(pts) / capH);
      strokes.push({ pts, t0: t, t1: t + dur, li: i });
      t += dur + GAP;
    }
  }
  wordEnd = t - GAP;
  strokes.forEach((s, i) => {
    const e = s.pts[s.pts.length - 1];
    curls.push({
      x: e[0] + 7 + ((i * 5) % 7),
      y: e[1] + 6 + ((i * 3) % 6),
      r: 4.5 + ((i * 7) % 4),
      turns: 1.5 + ((i * 13) % 10) / 8,
      rot: (i * 1.7) % (Math.PI * 2),
      si: i,
    });
  });
}

function strokePath(pts, ox, oy) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0] + ox, pts[0][1] + oy);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2;
    const my = (pts[i][1] + pts[i + 1][1]) / 2;
    ctx.quadraticCurveTo(pts[i][0] + ox, pts[i][1] + oy, mx + ox, my + oy);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last[0] + ox, last[1] + oy);
  ctx.stroke();
}

function carve(pts, alpha) {
  if (pts.length < 2 || alpha <= 0.02) return;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = alpha * 0.5;
  ctx.strokeStyle = 'rgba(62, 34, 8, 0.8)';
  ctx.lineWidth = 13;
  strokePath(pts, 0, 2.6);
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = '#6b4718';
  ctx.lineWidth = 10;
  strokePath(pts, 0, 0);
  ctx.globalAlpha = alpha * 0.55;
  ctx.strokeStyle = 'rgba(255, 236, 190, 0.75)';
  ctx.lineWidth = 3;
  strokePath(pts, 0, -2.4);
  ctx.globalAlpha = 1;
}

function drawTablet() {
  ctx.beginPath();
  ctx.roundRect(tab.x, tab.y, tab.w, tab.h, 24);
  ctx.fillStyle = '#5a3d24';
  ctx.fill();
  ctx.save();
  ctx.clip();
  for (let i = 0; i < 8; i++) {
    const gx = tab.x + 14 + (i * tab.w) / 8 + ((i * 37) % 11);
    ctx.beginPath();
    ctx.moveTo(gx, tab.y);
    ctx.bezierCurveTo(gx + ((i * 17) % 15) - 7, tab.y + tab.h * 0.33, gx - ((i * 23) % 15) + 7, tab.y + tab.h * 0.66, gx + ((i * 11) % 9) - 4, tab.y + tab.h);
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(216, 170, 112, 0.13)' : 'rgba(40, 24, 10, 0.35)';
    ctx.lineWidth = 1.5 + (i % 3);
    ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath();
  ctx.roundRect(tab.x + 1, tab.y + 1, tab.w - 2, tab.h - 2, 24);
  ctx.strokeStyle = 'rgba(28, 16, 6, 0.85)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.roundRect(wax.x, wax.y, wax.w, wax.h, 14);
  const wg = ctx.createLinearGradient(0, wax.y, 0, wax.y + wax.h);
  wg.addColorStop(0, '#c99e5e');
  wg.addColorStop(0.55, '#bf9250');
  wg.addColorStop(1, '#b18343');
  ctx.fillStyle = wg;
  ctx.fill();
  ctx.save();
  ctx.clip();
  const sheen = ctx.createRadialGradient(wax.x + wax.w * 0.4, wax.y + wax.h * 0.34, 10, wax.x + wax.w * 0.4, wax.y + wax.h * 0.34, wax.w * 0.85);
  sheen.addColorStop(0, 'rgba(255, 228, 170, 0.32)');
  sheen.addColorStop(1, 'rgba(255, 228, 170, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(wax.x, wax.y, wax.w, wax.h);
  const seat = ctx.createLinearGradient(0, wax.y, 0, wax.y + 16);
  seat.addColorStop(0, 'rgba(58, 30, 4, 0.5)');
  seat.addColorStop(1, 'rgba(58, 30, 4, 0)');
  ctx.fillStyle = seat;
  ctx.fillRect(wax.x, wax.y, wax.w, 16);
  ctx.restore();
}

function eraseFront(t) {
  if (t < SWEEP_START) return Infinity;
  if (t <= SWEEP_END) return lerp(wax.x - 12, wax.x + wax.w - 12, (t - SWEEP_START) / (SWEEP_END - SWEEP_START));
  return -10000;
}

const erased = (front, x1) => (front === Infinity ? 0 : clamp((front - x1) / 70, 0, 1));

function drawLetters(front, t) {
  for (const s of strokes) {
    if (t < s.t0) break;
    const e = erased(front, letters[s.li].x1);
    if (e >= 1) continue;
    carve(partial(s.pts, t >= s.t1 ? 1 : norm(t, s.t0, s.t1)), 1 - e);
  }
}

function spiralPath(c, ox, oy) {
  ctx.beginPath();
  const steps = 26;
  const total = c.turns * Math.PI * 2;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * total;
    const r = 1.5 + (c.r * a) / total;
    const x = Math.cos(a) * r + ox;
    const y = Math.sin(a) * r + oy;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
}

function drawCurls(front, t) {
  for (const c of curls) {
    const s = strokes[c.si];
    const grow = norm(t, s.t1, s.t1 + 0.12); // a curl appears only as its stroke completes
    if (grow <= 0) continue;
    const a = ease(grow) * (1 - erased(front, c.x));
    if (a <= 0.02) continue;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.lineCap = 'round';
    ctx.globalAlpha = a * 0.4;
    ctx.strokeStyle = 'rgba(70, 38, 8, 0.9)';
    ctx.lineWidth = 3.4;
    spiralPath(c, 1.2, 1.5);
    ctx.stroke();
    ctx.globalAlpha = a;
    ctx.strokeStyle = '#e8c078';
    ctx.lineWidth = 2.6;
    spiralPath(c, 0, 0);
    ctx.stroke();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawSheen(front, t) {
  if (t < SWEEP_START + 0.05) return;
  const hold = t < SWEEP_OUT + 0.6 ? 1 : Math.max(0, 1 - (t - SWEEP_OUT - 0.6) / 0.6);
  const right = t <= SWEEP_END ? front - 34 : wax.x + wax.w - 14;
  if (right <= wax.x + 10 || hold <= 0) return;
  const top = bandY - capH * 0.95;
  const hgt = capH * 1.9;
  const vg = ctx.createLinearGradient(0, top, 0, top + hgt);
  vg.addColorStop(0, 'rgba(255, 240, 205, 0)');
  vg.addColorStop(0.5, 'rgba(255, 240, 205, 0.3)');
  vg.addColorStop(1, 'rgba(255, 240, 205, 0)');
  ctx.save();
  ctx.beginPath();
  ctx.rect(wax.x + 8, top, right - wax.x - 8, hgt);
  ctx.clip();
  ctx.globalAlpha = hold;
  ctx.fillStyle = vg;
  ctx.fillRect(wax.x + 8, top, right - wax.x - 8, hgt);
  ctx.restore();
  ctx.globalAlpha = 1;
}

function thumbState(t) {
  if (t < SWEEP_IN || t > SWEEP_OUT) return null;
  const xIn = wax.x - 240;
  const x0 = wax.x - 10;
  const x1 = wax.x + wax.w - 12;
  if (t < SWEEP_START) {
    const k = ease(norm(t, SWEEP_IN, SWEEP_START));
    return { x: lerp(xIn, x0, k), y: bandY, press: 0.35 + 0.65 * k };
  }
  if (t <= SWEEP_END) {
    return { x: lerp(x0, x1, (t - SWEEP_START) / (SWEEP_END - SWEEP_START)), y: bandY, press: 1 };
  }
  const k = ease(norm(t, SWEEP_END, SWEEP_OUT));
  return { x: lerp(x1, wax.x + wax.w + 200, k), y: lerp(bandY, bandY + 130, k), press: 1 - k };
}

function drawThumb(s) {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.scale(1, 0.9);
  ctx.beginPath();
  ctx.ellipse(18, 16, 78, 40, 0, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(56, 28, 4, ${0.3 * s.press})`;
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(s.x, s.y - 8 * s.press);
  ctx.rotate(-0.08);
  const g = ctx.createLinearGradient(0, -46, 0, 40);
  g.addColorStop(0, '#e2b18e');
  g.addColorStop(0.6, '#cf9873');
  g.addColorStop(1, '#b07a54');
  ctx.beginPath();
  ctx.roundRect(-70, -44, 176, 92, 46);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(122, 70, 38, 0.45)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(-14 + i * 24, -40, 30, Math.PI * 0.25, Math.PI * 0.6);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.ellipse(64, -8, 26, 30, -0.12, 0, Math.PI * 2);
  const ng = ctx.createLinearGradient(50, -30, 84, 16);
  ng.addColorStop(0, '#efd0b2');
  ng.addColorStop(1, '#d3a683');
  ctx.fillStyle = ng;
  ctx.fill();
  ctx.strokeStyle = 'rgba(150, 96, 56, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

const WRITE_ANG = -0.68;
const PARK_ANG = -0.1;

function stylusAt(t) {
  const px = tab.x + 88;
  const py = tab.y + tab.h - 14;
  const first = strokes[0].pts[0];
  const lastArr = strokes[strokes.length - 1].pts;
  const last = lastArr[lastArr.length - 1];
  if (t < WRITE_START - 0.42) return { x: px, y: py, ang: PARK_ANG, lift: 1 };
  if (t < WRITE_START) {
    const k = ease(norm(t, WRITE_START - 0.42, WRITE_START));
    return { x: lerp(px, first[0], k), y: lerp(py, first[1], k), ang: lerp(PARK_ANG, WRITE_ANG, k), lift: 1 - 0.75 * k };
  }
  if (t < wordEnd) {
    for (let i = 0; i < strokes.length; i++) {
      const s = strokes[i];
      if (t < s.t1) {
        if (t >= s.t0) {
          const p = partial(s.pts, norm(t, s.t0, s.t1));
          return { x: p[p.length - 1][0], y: p[p.length - 1][1], ang: WRITE_ANG, lift: 0 };
        }
        const prev = strokes[i - 1];
        const pe = prev.pts[prev.pts.length - 1];
        const k = ease(norm(t, prev.t1, s.t0));
        return { x: lerp(pe[0], s.pts[0][0], k), y: lerp(pe[1], s.pts[0][1], k), ang: WRITE_ANG, lift: 0.4 * Math.sin(k * Math.PI) };
      }
    }
  }
  if (t < wordEnd + 0.45) {
    const k = ease(norm(t, wordEnd, wordEnd + 0.45));
    return { x: lerp(last[0], px, k), y: lerp(last[1], py, k), ang: lerp(WRITE_ANG, PARK_ANG, k), lift: 0.15 + 0.85 * k };
  }
  return { x: px, y: py, ang: PARK_ANG, lift: 1 };
}

function drawStylus(p) {
  ctx.beginPath();
  ctx.ellipse(p.x + 3, p.y + 4, 18, 5, 0, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(40, 20, 4, ${0.26 * (1 - 0.8 * p.lift)})`;
  ctx.fill();
  ctx.save();
  ctx.translate(p.x, p.y - p.lift * 24);
  ctx.rotate(p.ang);
  ctx.beginPath();
  ctx.moveTo(0, -2.5);
  ctx.lineTo(206, -6.5);
  ctx.lineTo(206, 6.5);
  ctx.lineTo(0, 2.5);
  ctx.closePath();
  const rg = ctx.createLinearGradient(0, -7, 0, 7);
  rg.addColorStop(0, '#a8834a');
  rg.addColorStop(0.45, '#8a6a34');
  rg.addColorStop(1, '#5b421e');
  ctx.fillStyle = rg;
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(148, -8.5, 11, 17, 3);
  ctx.fillStyle = '#6d5225';
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(206, -9, 34, 18, 5);
  ctx.fillStyle = '#93743c';
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 26, 8, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-1, 0);
  ctx.lineTo(15, -4.4);
  ctx.lineTo(15, 4.4);
  ctx.closePath();
  ctx.fillStyle = '#3a2a12';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 232, 180, 0.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(16, -3.4);
  ctx.lineTo(200, -5.4);
  ctx.stroke();
  ctx.restore();
}

function render(nowMs) {
  clockT = Math.max(0, (nowMs - t0) / 1000) % LOOP;
  const t = clockT;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#191310';
  ctx.fillRect(0, 0, W, H);
  drawTablet();
  const front = eraseFront(t);
  drawLetters(front, t);
  drawCurls(front, t);
  drawSheen(front, t);
  const ts = thumbState(t);
  if (ts) drawThumb(ts);
  drawStylus(stylusAt(t));
}

document.fonts.ready.then(() => {
  t0 = performance.now();
});

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
layout();
window.addEventListener('resize', layout);
requestAnimationFrame(frame);
