/**
 * Wire-bender glyph path — scroll feeds a CNC wire bender on a signage workshop page.
 *
 * Everything on the canvas is a pure function of scroll progress: the spool depletes as wire
 * pays off, the head traces each glyph's centreline and leaves bent wire behind it, cut
 * letters lift to the wall rack one by one, and the finished word flickers on.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 520;    // scroll track, in viewport heights
const LETTER_H = 0.2;    // letter height as a fraction of the viewport height
const STROKE = 7;        // wire thickness, px at 720 tall
const FEED_START = 0.06; // progress where the first bend begins
const BEND_END = 0.74;   // progress where the last glyph is cut
const LIFT_START = 0.76; // progress where finished letters start lifting
const LIFT_END = 0.95;   // progress where every letter hangs
const LIT_START = 0.955; // progress where the word flickers on
const MM_PER_PX = 2.2;   // drawn px of wire -> mm, for the feed readout
// ---------------------------------------------------------------------------------------------

const COL = {
  wall: '#22252a', floor: '#1b1e22', panel: '#191c21', panelEdge: '#3d434b', peg: '#31373f',
  steel: '#8f96a0', steelHi: '#c6cbd3', wire: '#ccd1d8', hot: '#ffd9a0', feed: '#aeb4bd',
  orange: '#f0561d', orangeDeep: '#7c2d0b', ink: '#e8eaee',
};

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stage = document.querySelector('.stage');
const out = {
  status: document.querySelector('[data-s]'),
  feed: document.querySelector('[data-feed]'),
  formed: document.querySelector('[data-formed]'),
  rack: document.querySelector('[data-rack]'),
};

// --- glyph centrelines, in a 96 x 140 design box ----------------------------------------------
const DEG = Math.PI / 180;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const arc = (cx, cy, r, a0, a1, n) => {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
};
const chain = (...runs) => {
  const pts = [];
  for (const run of runs) {
    for (const p of run) {
      const last = pts[pts.length - 1];
      if (!last || last[0] !== p[0] || last[1] !== p[1]) pts.push(p);
    }
  }
  return pts;
};

// Resample a polyline to even steps; remember the arclength of every real corner (a vertex
// whose turn is sharper than an arc sample) so sparks can fire at the actual bends.
function buildGlyph(pts) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  const len = cum[cum.length - 1];
  const step = 3;
  const res = [];
  let j = 0;
  for (let d = 0; d < len; d += step) {
    while (j < pts.length - 2 && cum[j + 1] < d) j++;
    const span = Math.max(1e-6, cum[j + 1] - cum[j]);
    const t = Math.min(1, (d - cum[j]) / span);
    res.push([pts[j][0] + (pts[j + 1][0] - pts[j][0]) * t, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * t]);
  }
  res.push(pts[pts.length - 1]);
  const corners = [];
  for (let i = 1; i < pts.length - 1; i++) {
    const a1 = Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]);
    const a2 = Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]);
    let turn = Math.abs(a2 - a1);
    if (turn > Math.PI) turn = Math.PI * 2 - turn;
    if (turn > 0.35) corners.push(cum[i]);
  }
  return { pts: res, len, corners };
}

const WORD = 'OPEN';
const RAW = {
  O: chain([[0, 70], [0, 30]], arc(30, 30, 30, 180 * DEG, 270 * DEG, 8), [[66, 0]],
           arc(66, 30, 30, 270 * DEG, 360 * DEG, 8), [[96, 110]],
           arc(66, 110, 30, 0, 90 * DEG, 8), [[30, 140]],
           arc(30, 110, 30, 90 * DEG, 180 * DEG, 8), [[0, 70]]),
  P: chain([[0, 140], [0, 0], [58, 0]], arc(58, 38, 38, -90 * DEG, 90 * DEG, 12), [[0, 76]]),
  E: chain([[96, 140], [0, 140], [0, 0], [96, 0], [96, 16], [14, 16], [14, 62], [90, 62]]),
  N: chain([[0, 140], [0, 0], [96, 140], [96, 0]]),
};
const seq = WORD.split('').map((ch) => buildGlyph(RAW[ch]));
const totalLen = seq.reduce((n, g) => n + g.len, 0);

function pointAt(g, d) {
  const n = Math.min(g.pts.length - 1, Math.max(0, d / 3));
  const i = Math.floor(n);
  const t = n - i;
  const a = g.pts[i];
  const b = g.pts[Math.min(g.pts.length - 1, i + 1)];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}
function tangentAt(g, d) {
  const p1 = pointAt(g, Math.max(0, d - 4));
  const p2 = pointAt(g, Math.min(g.len, d + 4));
  return Math.atan2(p2[1] - p1[1], p2[0] - p1[0]);
}

// --- layout ------------------------------------------------------------------------------------
let W = 1;
let H = 1;
let L = null;
let progress = 0;
let lastReadout = '';

function layout() {
  W = Math.max(320, stage.clientWidth);
  H = Math.max(240, stage.clientHeight);
  const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const u = H / 720;
  const s = (LETTER_H * H) / 140;
  const jigX0 = 0.44 * W;
  const jigX1 = 0.955 * W;
  const jigY0 = 0.54 * H;
  const jigY1 = 0.885 * H;
  const letterW = 96 * s;
  const gap = Math.max(24, 0.034 * W);
  const rowW = seq.length * letterW + (seq.length - 1) * gap;
  const rowX0 = jigX0 + (jigX1 - jigX0 - rowW) / 2;
  const slots = seq.map((_, i) => rowX0 + i * (letterW + gap));
  const jigTop = jigY0 + 0.036 * H;
  const railY = 0.165 * H;
  const hangTop = railY + 0.036 * H;
  const spool = { x: 0.165 * W, y: 0.7 * H, r: 0.105 * W };
  const dock = { x: jigX0 + 0.012 * W, y: jigTop + LETTER_H * H * 0.55 };
  const strainer = [0.315 * W, 0.52 * H];
  const vignette = ctx.createRadialGradient(W / 2, H * 0.44, Math.min(W, H) * 0.36, W / 2, H * 0.44, Math.max(W, H) * 0.78);
  vignette.addColorStop(0, 'rgba(8, 9, 11, 0)');
  vignette.addColorStop(1, 'rgba(8, 9, 11, 0.42)');
  L = { u, s, letterW, letterH: LETTER_H * H, jigX0, jigX1, jigY0, jigY1, slots, jigTop, railY, hangTop, spool, dock, strainer, rowX0, rowW, vignette };
}

// --- state, all keyed off scroll progress ------------------------------------------------------
const WIN = (BEND_END - FEED_START) / seq.length; // per-glyph scroll window
const CUT = 0.025;                                // tail of each window: cut + reposition
const LIFT_WIN = (LIFT_END - LIFT_START) / seq.length;

function bendAt(p) {
  let i = seq.length - 1;
  for (let k = 0; k < seq.length; k++) {
    if (p < FEED_START + (k + 1) * WIN) {
      i = k;
      break;
    }
  }
  const s0 = FEED_START + i * WIN;
  const bendEnd = s0 + WIN - CUT;
  const traced = clamp01((p - s0) / (WIN - CUT)) * seq[i].len;
  const travel = p > bendEnd ? clamp01((p - bendEnd) / CUT) : 0;
  return { i, traced, travel };
}

function paidDesign(b) {
  let sum = 0;
  for (let i = 0; i < b.i; i++) sum += seq[i].len;
  return sum + Math.min(b.traced, seq[b.i].len);
}

function headState(p, b) {
  const g0 = seq[0];
  const home = [L.slots[0] + g0.pts[0][0] * L.s, L.jigTop + g0.pts[0][1] * L.s];
  if (p < FEED_START) {
    const t = ease(clamp01((p - (FEED_START - 0.02)) / 0.02));
    if (t <= 0) return { pos: [L.dock.x, L.dock.y], ang: 0 };
    return {
      pos: [L.dock.x + (home[0] - L.dock.x) * t, L.dock.y + (home[1] - L.dock.y) * t],
      ang: Math.atan2(home[1] - L.dock.y, home[0] - L.dock.x),
    };
  }
  const g = seq[b.i];
  const bx = L.slots[b.i];
  if (b.travel <= 0) {
    const d = pointAt(g, b.traced);
    return { pos: [bx + d[0] * L.s, L.jigTop + d[1] * L.s], ang: tangentAt(g, b.traced) };
  }
  const e = pointAt(g, g.len);
  const from = [bx + e[0] * L.s, L.jigTop + e[1] * L.s];
  let to;
  if (b.i < seq.length - 1) {
    const n0 = seq[b.i + 1].pts[0];
    to = [L.slots[b.i + 1] + n0[0] * L.s, L.jigTop + n0[1] * L.s];
  } else {
    to = [L.dock.x, L.dock.y];
  }
  const t = ease(b.travel);
  return {
    pos: [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t],
    ang: Math.atan2(to[1] - from[1], to[0] - from[0]),
  };
}

function litIntensity(p) {
  if (p < LIT_START) return 0;
  const t = (p - LIT_START) / 0.045;
  if (t >= 1) return 1;
  const dip = Math.sin(p * 240) * Math.sin(p * 91 + 1.3);
  return t < 0.7 ? (dip > -0.25 ? 0.35 + (0.65 * t) / 0.7 : 0.12) : 1;
}

// --- drawing -----------------------------------------------------------------------------------
function drawRack() {
  const { jigX0, jigX1, railY, u, slots, letterW } = L;
  [jigX0 + 8, (jigX0 + jigX1) / 2, jigX1 - 8].forEach((bx) => {
    ctx.fillStyle = COL.steel;
    ctx.fillRect(bx - 5, railY + 6, 10, 0.05 * H);
    ctx.fillStyle = COL.orangeDeep;
    ctx.beginPath();
    ctx.arc(bx, railY + 6 + 0.025 * H, 2.6 * u, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = COL.steelHi;
  ctx.fillRect(jigX0, railY - 6, jigX1 - jigX0, 12);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.fillRect(jigX0, railY + 4, jigX1 - jigX0, 2);
  ctx.strokeStyle = COL.orange;
  ctx.lineWidth = 3 * u;
  slots.forEach((sx) => {
    const cx = sx + letterW / 2;
    [cx - letterW * 0.3, cx + letterW * 0.3].forEach((hx) => {
      ctx.beginPath();
      ctx.arc(hx, railY + 12 * u, 4.5 * u, 0, Math.PI * 2);
      ctx.stroke();
    });
  });
}

function drawJig() {
  const { jigX0, jigX1, jigY0, jigY1, u, dock } = L;
  ctx.fillStyle = COL.panel;
  ctx.fillRect(jigX0, jigY0, jigX1 - jigX0, jigY1 - jigY0);
  ctx.strokeStyle = COL.panelEdge;
  ctx.lineWidth = 2 * u;
  ctx.strokeRect(jigX0 + 1, jigY0 + 1, jigX1 - jigX0 - 2, jigY1 - jigY0 - 2);
  ctx.fillStyle = COL.peg;
  const sp = 0.025 * W;
  for (let py = jigY0 + sp; py < jigY1 - sp * 0.4; py += sp) {
    for (let px = jigX0 + sp; px < jigX1 - sp * 0.4; px += sp) {
      ctx.beginPath();
      ctx.arc(px, py, 2.1 * u, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#6d4326';
  [[jigX0 + 12, jigY0 + 12], [jigX1 - 12, jigY0 + 12], [jigX0 + 12, jigY1 - 12], [jigX1 - 12, jigY1 - 12]].forEach(([bx, by]) => {
    ctx.beginPath();
    ctx.arc(bx, by, 3.4 * u, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = '#6d747e';
  ctx.font = `500 ${Math.round(11 * u)}px "Inter Var", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('JIG 04 · 96 MM GRID', jigX0 + 0.018 * W, jigY1 - 0.026 * H);
  ctx.fillStyle = COL.steel;
  ctx.fillRect(dock.x - 13 * u, dock.y - 20 * u, 26 * u, 40 * u);
  ctx.fillStyle = COL.orangeDeep;
  [dock.y - 12 * u, dock.y + 12 * u].forEach((by) => {
    ctx.beginPath();
    ctx.arc(dock.x, by, 2.6 * u, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawSpool(remaining, rot) {
  const { x, y, r } = L.spool;
  const u = L.u;
  ctx.strokeStyle = COL.steel;
  ctx.lineWidth = 7 * u;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.62, y + r * 0.72);
  ctx.lineTo(x - r * 0.3, 0.915 * H);
  ctx.moveTo(x + r * 0.62, y + r * 0.72);
  ctx.lineTo(x + r * 0.3, 0.915 * H);
  ctx.moveTo(x - r * 0.75, 0.915 * H - 3 * u);
  ctx.lineTo(x + r * 0.75, 0.915 * H - 3 * u);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, r * 1.06, 0, Math.PI * 2);
  ctx.fillStyle = '#262a30';
  ctx.fill();
  ctx.strokeStyle = COL.panelEdge;
  ctx.lineWidth = 2 * u;
  ctx.stroke();
  for (let k = 6; k >= 0; k--) {
    if (remaining < 0.04 + (k / 7) * 0.9) continue;
    const rr = r * (0.42 + 0.5 * (k / 6));
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, Math.PI * 2);
    ctx.strokeStyle = k % 2 ? '#848b95' : '#9aa1ab';
    ctx.lineWidth = 5.5 * u;
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(34, 37, 42, 0.55)';
  ctx.lineWidth = 3 * u;
  for (let k = 0; k < 6; k++) {
    const a = rot + (k * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.46, y + Math.sin(a) * r * 0.46);
    ctx.lineTo(x + Math.cos(a) * r * 0.58, y + Math.sin(a) * r * 0.58);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(x, y, r * 0.15, 0, Math.PI * 2);
  ctx.fillStyle = COL.steelHi;
  ctx.fill();
  const pa = -45 * DEG;
  const gx = x + Math.cos(pa) * r * 1.06;
  const gy = y + Math.sin(pa) * r * 1.06;
  ctx.strokeStyle = COL.orange;
  ctx.lineWidth = 5 * u;
  ctx.beginPath();
  ctx.moveTo(x + Math.cos(pa) * r * 0.2, y + Math.sin(pa) * r * 0.2);
  ctx.lineTo(gx, gy);
  ctx.stroke();
  ctx.fillStyle = COL.steelHi;
  ctx.beginPath();
  ctx.arc(gx, gy, 6 * u, 0, Math.PI * 2);
  ctx.fill();
}

function drawStrainer() {
  const [sx, sy] = L.strainer;
  const u = L.u;
  ctx.fillStyle = COL.steel;
  ctx.fillRect(sx - 2.5 * u, sy - 26 * u, 5 * u, 52 * u);
  ctx.strokeStyle = '#5c626b';
  ctx.lineWidth = 1.5 * u;
  [sy - 9 * u, sy + 9 * u].forEach((ry) => {
    ctx.fillStyle = COL.steelHi;
    ctx.beginPath();
    ctx.arc(sx, ry, 7 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(sx, ry, 7 * u, 0, Math.PI * 2);
    ctx.stroke();
  });
}

function drawFeedWire(headPos) {
  const { spool, strainer } = L;
  const pa = -45 * DEG;
  const px = spool.x + Math.cos(pa) * spool.r * 1.06;
  const py = spool.y + Math.sin(pa) * spool.r * 1.06;
  ctx.strokeStyle = COL.feed;
  ctx.lineWidth = 3.2 * L.u;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.quadraticCurveTo(strainer[0], strainer[1] + 14 * L.u, headPos[0], headPos[1]);
  ctx.stroke();
}

function drawGlyph(g, x, y, upto, lit) {
  const trace = () => {
    ctx.beginPath();
    const count = upto === undefined ? g.pts.length : Math.max(2, Math.floor(upto / 3) + 1);
    for (let k = 0; k < Math.min(count, g.pts.length); k++) {
      const px = x + g.pts[k][0] * L.s;
      const py = y + g.pts[k][1] * L.s;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    if (upto !== undefined) {
      const tip = pointAt(g, upto);
      ctx.lineTo(x + tip[0] * L.s, y + tip[1] * L.s);
    }
  };
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (lit > 0) {
    ctx.strokeStyle = `rgba(240, 86, 29, ${(0.3 * lit).toFixed(3)})`;
    ctx.lineWidth = 26 * L.u;
    trace();
    ctx.stroke();
    ctx.strokeStyle = `rgba(255, 138, 48, ${(0.55 * lit).toFixed(3)})`;
    ctx.lineWidth = 12 * L.u;
    trace();
    ctx.stroke();
  }
  ctx.strokeStyle = lit > 0.05 ? COL.hot : COL.wire;
  ctx.lineWidth = STROKE * L.u;
  trace();
  ctx.stroke();
}

function drawDropWires(i, lit) {
  const cx = L.slots[i] + L.letterW / 2;
  const off = L.letterW * 0.3;
  ctx.strokeStyle = lit > 0 ? '#e8a06a' : COL.steel;
  ctx.lineWidth = 2.6 * L.u;
  [cx - off, cx + off].forEach((wx) => {
    ctx.beginPath();
    ctx.moveTo(wx, L.railY + 16 * L.u);
    ctx.lineTo(wx, L.hangTop + 2);
    ctx.stroke();
  });
}

function drawLetters(p, b, litI) {
  for (let i = 0; i < seq.length; i++) {
    const formed = i < b.i || (i === b.i && b.traced >= seq[i].len - 0.5);
    if (!formed) continue;
    const liftAt = LIFT_START + i * LIFT_WIN;
    const t = p < liftAt ? 0 : clamp01((p - liftAt) / LIFT_WIN);
    const e = ease(t);
    const sway = t > 0 && t < 1 ? Math.sin(e * Math.PI) * 6 * L.u : 0;
    const x = L.slots[i] + sway;
    const y = L.jigTop + (L.hangTop - L.jigTop) * e;
    const lit = t >= 1 ? litI : 0;
    drawGlyph(seq[i], x, y, undefined, lit);
    if (t >= 1) drawDropWires(i, lit);
  }
  if (b.traced > 0 && b.traced < seq[b.i].len) {
    drawGlyph(seq[b.i], L.slots[b.i], L.jigTop, b.traced, 0);
  }
}

function drawWash(litI) {
  const cx = L.rowX0 + L.rowW / 2;
  const cy = L.hangTop + L.letterH / 2;
  const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, 0.3 * W);
  g.addColorStop(0, `rgba(240, 110, 40, ${(0.16 * litI).toFixed(3)})`);
  g.addColorStop(1, 'rgba(240, 110, 40, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(L.jigX0 - 60, L.railY - 70, L.jigX1 - L.jigX0 + 120, L.hangTop + L.letterH + 80 - (L.railY - 70));
}

function flash(pos, alpha, r) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.translate(pos[0], pos[1]);
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = COL.orange;
  ctx.lineWidth = 2.4 * L.u;
  for (let k = 0; k < 6; k++) {
    const a = k * Math.PI / 3 + 0.3;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.35, Math.sin(a) * r * 0.35);
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffe9c9';
  ctx.beginPath();
  ctx.arc(0, 0, 3.2 * L.u, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawHead(pos, ang) {
  const u = L.u;
  ctx.save();
  ctx.translate(pos[0], pos[1]);
  ctx.rotate(ang);
  ctx.fillStyle = COL.steel;
  ctx.fillRect(-34 * u, -9 * u, 12 * u, 18 * u);
  ctx.beginPath();
  ctx.roundRect(-24 * u, -17 * u, 44 * u, 34 * u, 6 * u);
  ctx.fillStyle = COL.orange;
  ctx.fill();
  ctx.strokeStyle = COL.orangeDeep;
  ctx.lineWidth = 2 * u;
  ctx.stroke();
  [17, -10, 17, 10].forEach((v, k, arr) => {
    if (k % 2) return;
    ctx.fillStyle = COL.steelHi;
    ctx.beginPath();
    ctx.arc(arr[k] * u, arr[k + 1] * u, 7.5 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5c626b';
    ctx.lineWidth = 1.5 * u;
    ctx.stroke();
  });
  ctx.strokeStyle = COL.wire;
  ctx.lineWidth = 3.4 * u;
  ctx.beginPath();
  ctx.moveTo(16 * u, 0);
  ctx.lineTo(32 * u, 0);
  ctx.stroke();
  ctx.restore();
}

function drawHeadAndSparks(p, b, head) {
  if (b.travel <= 0 && b.traced > 0 && b.traced < seq[b.i].len - 0.5) {
    const g = seq[b.i];
    g.corners.forEach((cl) => {
      if (Math.abs(cl - b.traced) < 5) {
        const c = pointAt(g, cl);
        flash([L.slots[b.i] + c[0] * L.s, L.jigTop + c[1] * L.s], 0.85, 11 * L.u);
      }
    });
  }
  if (b.travel > 0 && b.travel < 1) {
    const g = seq[b.i];
    const e = pointAt(g, g.len);
    flash([L.slots[b.i] + e[0] * L.s, L.jigTop + e[1] * L.s], Math.sin(b.travel * Math.PI) * 0.9, 15 * L.u);
  }
  drawHead(head.pos, head.ang);
}

// --- readouts (derived from the same state the drawing uses) -----------------------------------
function readouts(p, b, paid) {
  const metres = (paid * L.s * MM_PER_PX) / 1000;
  let formed = 0;
  for (let i = 0; i < seq.length; i++) {
    if (i < b.i || (i === b.i && b.traced >= seq[i].len - 0.5)) formed++;
  }
  let rack = 0;
  for (let i = 0; i < seq.length; i++) {
    if (p >= LIFT_START + (i + 1) * LIFT_WIN - 1e-4) rack++;
  }
  const status = p < FEED_START ? 'DOCKED' : p < BEND_END ? 'BENDING' : p < LIT_START ? 'LIFTING' : 'LIT';
  const line = `${status}|${metres.toFixed(1)}|${formed}|${rack}`;
  if (line === lastReadout) return;
  lastReadout = line;
  out.status.textContent = status;
  out.feed.textContent = `${metres.toFixed(1)} m`;
  out.formed.textContent = `${String(formed).padStart(2, '0')}/0${seq.length}`;
  out.rack.textContent = `${String(rack).padStart(2, '0')}/0${seq.length}`;
}

// --- frame --------------------------------------------------------------------------------------
function render() {
  const p = clamp01(progress);
  const { u, s } = L;
  ctx.fillStyle = COL.wall;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
  ctx.fillRect(0, 0.34 * H, W, 1);
  ctx.fillRect(0, 0.47 * H, W, 1);
  ctx.fillStyle = COL.floor;
  ctx.fillRect(0, 0.915 * H, W, H);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.fillRect(0, 0.915 * H, W, 2);

  const b = bendAt(p);
  const paid = paidDesign(b);
  const remaining = clamp01(1 - (paid * s) / (totalLen * s));
  const rot = (paid * s) / L.spool.r;

  drawRack();
  drawJig();
  drawSpool(remaining, rot);
  drawStrainer();

  const head = headState(p, b);
  drawFeedWire(head.pos);

  const litI = litIntensity(p);
  if (litI > 0) drawWash(litI);
  drawLetters(p, b, litI);
  drawHeadAndSparks(p, b, head);
  ctx.fillStyle = L.vignette;
  ctx.fillRect(0, 0, W, H);
  void u;
  readouts(p, b, paid);
}

new ResizeObserver(layout).observe(stage);
layout();

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    progress = self.progress;
  },
});

render();
function frame() {
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
