/**
 * Metamorphosis plate. A milkweed stalk is drawn as a botanical plate whose figure
 * advances with scroll: the striped larva among chewed leaves, the jade chrysalis
 * clearing to show the folded wing, then eclosure — the imago pumping its wings
 * full and lifting on a first flight past the empty husk. Day stamps line the
 * right margin and the plate caption swaps with each stage.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1; // seconds the plate lags behind the scroll
const LARVA_OUT = [0.3, 0.36]; // larva fades out
const PUPA_IN = [0.32, 0.38]; // chrysalis fades in
const PUPA_OUT = [0.6, 0.66]; // chrysalis fades to the husk
const IMAGO_IN = [0.62, 0.68]; // husk, imago and flight fade in
const WING_CLEAR = [0.38, 0.62]; // window in which the case clears to show the wing
const EXPAND = [0.64, 0.84]; // wing expansion after eclosure
const TAKEOFF = [0.84, 1.0]; // first flight along the dashed arc
const INK = 'rgba(41, 40, 28, 0.9)';
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stage = document.querySelector('.stage');
const captionEl = document.querySelector('[data-caption]');
const stampEls = [...document.querySelectorAll('[data-stamp]')];

const PAPER = '#f4eedd';
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let unit = 1;
const stem = { b: [0, 0], c1: [0, 0], c2: [0, 0], t: [0, 0] };

const smooth = (v) => {
  const t = Math.min(1, Math.max(0, v));
  return t * t * (3 - 2 * t);
};
const band = (p, [a, b]) => smooth((p - a) / (b - a));

function bez(ctrl, t) {
  const [p0, p1, p2, p3] = ctrl;
  const u = 1 - t;
  return [
    u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
    u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
  ];
}
const quad = (ctrl, t) => {
  const [p0, p1, p2] = ctrl;
  const u = 1 - t;
  return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]];
};

const LEAF_SPEC = [
  { t: 0.14, side: 1, len: 0.26, ang: 0.6, wid: 0.125, chew: 0.85 },
  { t: 0.3, side: -1, len: 0.28, ang: 0.66, wid: 0.13, chew: 0.6 },
  { t: 0.47, side: 1, len: 0.3, ang: 0.64, wid: 0.125, chew: 1 },
  { t: 0.62, side: -1, len: 0.24, ang: 0.6, wid: 0.115, chew: 0.3 },
  { t: 0.76, side: 1, len: 0.24, ang: 0.56, wid: 0.115, chew: 0.12 },
];
let leaves = [];

const stemPt = (t) => bez([stem.b, stem.c1, stem.c2, stem.t], t);
function stemTan(t) {
  const [p0, p1, p2, p3] = [stem.b, stem.c1, stem.c2, stem.t];
  const u = 1 - t;
  return Math.atan2(
    3 * u * u * (p1[1] - p0[1]) + 6 * u * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1]),
    3 * u * u * (p1[0] - p0[0]) + 6 * u * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0]),
  );
}

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const SCALE = 1.25; // the plate fills the page, edge to edge
  unit = Math.max(0.7, Math.min(1.25, Math.min(W / 1280, H / 720))) * SCALE;
  const sx = W < 900 ? 0.52 : 0.55;
  stem.b = [W * sx, H * 0.985];
  stem.c1 = [W * (sx - 0.04), H * 0.7];
  stem.c2 = [W * (sx + 0.07), H * 0.38];
  stem.t = [W * (sx + 0.09), H * 0.085];
  leaves = LEAF_SPEC.map((spec) => {
    const base = stemPt(spec.t);
    const dir = stemTan(spec.t) + spec.side * spec.ang;
    const L = spec.len * H * SCALE;
    const dx = Math.cos(dir);
    const dy = Math.sin(dir);
    const n = spec.chew > 0.7 ? 4 : spec.chew > 0.4 ? 3 : spec.chew > 0.2 ? 2 : 1;
    const notches = [];
    for (let k = 0; k < n; k++) {
      notches.push({
        s: 0.3 + k * 0.15,
        side: k % 2 === 0 ? 1 : -1,
        d: (6 + 9 * spec.chew) * unit * (0.8 + 0.4 * (((k * 37) % 10) / 10)),
      });
    }
    return {
      base,
      ctrl: [base[0] + dx * L * 0.5, base[1] + dy * L * 0.5 + L * 0.02],
      tip: [base[0] + dx * L, base[1] + dy * L + L * 0.12],
      spec,
      chew: spec.chew,
      wid: spec.wid * SCALE,
      notches,
    };
  });
}

const rib = (leaf, s) => quad([leaf.base, leaf.ctrl, leaf.tip], s);
function perpAt(leaf, s) {
  const u = 1 - s;
  const x = 2 * u * (leaf.ctrl[0] - leaf.base[0]) + 2 * s * (leaf.tip[0] - leaf.ctrl[0]);
  const y = 2 * u * (leaf.ctrl[1] - leaf.base[1]) + 2 * s * (leaf.tip[1] - leaf.ctrl[1]);
  const n = Math.hypot(x, y) || 1;
  return [-y / n, x / n];
}
const bladeW = (s) => Math.sin(Math.PI * Math.min(1, s * 1.12)) * 0.5 + 0.08;
function edge(leaf, s, side) {
  const p = rib(leaf, s);
  const [px, py] = perpAt(leaf, s);
  let w = bladeW(s) * leaf.wid * H;
  // caterpillar bites carved out of the margin: the outline itself follows the bite
  for (const nt of leaf.notches) {
    if (nt.side !== side) continue;
    const d = Math.abs(s - nt.s) / 0.085;
    if (d < 1) w -= nt.d * Math.sqrt(1 - d * d);
  }
  const ww = Math.max(1.5, w);
  return [p[0] + px * ww * side, p[1] + py * ww * side];
}

function bladePath(leaf) {
  ctx.beginPath();
  for (let k = 0; k <= 60; k++) {
    const p = edge(leaf, k / 60, 1);
    if (k === 0) ctx.moveTo(p[0], p[1]);
    else ctx.lineTo(p[0], p[1]);
  }
  for (let k = 60; k >= 0; k--) {
    const p = edge(leaf, k / 60, -1);
    ctx.lineTo(p[0], p[1]);
  }
  ctx.closePath();
}

function drawLeaf(leaf) {
  bladePath(leaf);
  ctx.fillStyle = 'rgba(104, 124, 60, 0.62)';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.beginPath();
  for (let k = 0; k <= 10; k++) {
    const p = rib(leaf, k / 10);
    if (k === 0) ctx.moveTo(p[0], p[1]);
    else ctx.lineTo(p[0], p[1]);
  }
  ctx.lineWidth = 1.7;
  ctx.stroke();
  ctx.lineWidth = 0.8;
  ctx.strokeStyle = 'rgba(41, 40, 28, 0.5)';
  for (const s of [0.28, 0.42, 0.56, 0.7]) {
    for (const side of [1, -1]) {
      const m = rib(leaf, s);
      const a = edge(leaf, s, side);
      ctx.beginPath();
      ctx.moveTo(m[0], m[1]);
      ctx.lineTo(a[0], a[1]);
      ctx.stroke();
    }
  }
  // larval damage: ragged holes bitten into the blade, paper showing through
  // (the edge notches are carved into the outline itself, see edge())
  const c = leaf.chew;
  if (c >= 0.8) holeAt(leaf, 0.52, 0.42, (3 + 2.5 * c) * unit, 3);
  if (c >= 1) holeAt(leaf, 0.66, 0.34, 3.2 * unit, 7);
}

function drawHole(x, y, r, seed) {
  ctx.beginPath();
  for (let k = 0; k <= 9; k++) {
    const a = ((k % 9) / 9) * Math.PI * 2;
    const rr = r * (0.6 + 0.5 * (((k * k * 7 + seed * 13) % 17) / 17));
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr * 0.9;
    if (k === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = PAPER;
  ctx.fill();
  ctx.strokeStyle = 'rgba(41, 40, 28, 0.6)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function holeAt(leaf, s, off, r, seed) {
  const p = rib(leaf, s);
  const [px, py] = perpAt(leaf, s);
  const hw = bladeW(s) * leaf.wid * H;
  const up = py > 0 ? -1 : 1; // keep clear of where the larva rides
  drawHole(p[0] - px * up * hw * off, p[1] - py * up * hw * off, r, seed);
}

function drawLarva(alpha) {
  if (alpha <= 0.01) return;
  const leaf = leaves[2];
  ctx.globalAlpha = alpha;
  const BANDS = ['#2e2921', '#efe7cd', '#e3bd35', '#efe7cd'];
  for (let i = 0; i < 11; i++) {
    const s = 0.3 + i * 0.042;
    const p = rib(leaf, s);
    const [px, py] = perpAt(leaf, s);
    const w = bladeW(s) * leaf.wid * H;
    const up = py > 0 ? -1 : 1;
    const r = (7 - Math.abs(i - 5) * 0.42) * unit;
    ctx.beginPath();
    ctx.arc(p[0] + px * up * w * 0.22, p[1] + py * up * w * 0.22 - 3, r, 0, Math.PI * 2);
    ctx.fillStyle = BANDS[i % 4];
    ctx.fill();
    ctx.strokeStyle = 'rgba(41, 40, 28, 0.7)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
  const hp = rib(leaf, 0.26);
  const [hpx, hpy] = perpAt(leaf, 0.26);
  const hw = bladeW(0.26) * leaf.spec.wid * H;
  const hup = hpy > 0 ? -1 : 1;
  const hx = hp[0] + hpx * hup * hw * 0.22;
  const hy = hp[1] + hpy * hup * hw * 0.22 - 3;
  ctx.beginPath();
  ctx.arc(hx, hy - 2, 6 * unit, 0, Math.PI * 2);
  ctx.fillStyle = '#2e2921';
  ctx.fill();
  ctx.strokeStyle = '#2e2921';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(hx - 1, hy - 6);
  ctx.lineTo(hx - 4, hy - 12);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(hx + 1, hy - 6);
  ctx.lineTo(hx + 3, hy - 13);
  ctx.stroke();
  // frass specks on the blade below
  ctx.fillStyle = 'rgba(41, 40, 28, 0.6)';
  for (const s of [0.36, 0.44, 0.52, 0.6]) {
    const p = rib(leaf, s);
    const [px, py] = perpAt(leaf, s);
    ctx.beginPath();
    ctx.arc(p[0] + px * 8, p[1] + py * 8 + 10 * unit, 1.2 * unit, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function chrysalisPath(ax, ay, L, w) {
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.bezierCurveTo(ax - w * 0.7, ay + L * 0.12, ax - w, ay + L * 0.42, ax - w * 0.52, ay + L * 0.72);
  ctx.bezierCurveTo(ax - w * 0.3, ay + L * 0.9, ax - w * 0.14, ay + L * 0.97, ax, ay + L);
  ctx.bezierCurveTo(ax + w * 0.14, ay + L * 0.97, ax + w * 0.3, ay + L * 0.9, ax + w * 0.52, ay + L * 0.72);
  ctx.bezierCurveTo(ax + w, ay + L * 0.42, ax + w * 0.7, ay + L * 0.12, ax, ay);
  ctx.closePath();
}

function caseAnchor() {
  const [ax, ay0] = stemPt(0.88);
  return { ax, ay: ay0 + 14 * unit, L: H * 0.19 * unit, w: H * 0.042 * unit };
}

function drawFoldedWing(ax, ay, L, w, clear) {
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(0.12);
  ctx.globalAlpha = Math.min(1, clear * 1.3);
  const wing = (sx, sy, ex, ey, bow, fill) => {
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo((sx + ex) / 2 + bow, (sy + ey) / 2, ex, ey);
    ctx.quadraticCurveTo((sx + ex) / 2 + bow * 0.4, (sy + ey) / 2 + w * 0.34, sx, sy + w * 0.42);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = 'rgba(41, 40, 28, 0.85)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  };
  wing(-w * 0.1, L * 0.3, w * 0.16, L * 0.86, -w * 0.55, '#c85a10');
  wing(-w * 0.2, L * 0.24, w * 0.05, L * 0.72, -w * 0.7, '#d96c17');
  ctx.fillStyle = 'rgba(244, 238, 221, 0.95)';
  for (const f of [0.4, 0.52, 0.64, 0.76]) {
    ctx.beginPath();
    ctx.arc(-w * 0.34 - f * 2, L * f, 1.7 * unit, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawPupa(aB, clear) {
  if (aB <= 0.01) return;
  const { ax, ay, L, w } = caseAnchor();
  ctx.globalAlpha = aB;
  ctx.strokeStyle = 'rgba(41, 40, 28, 0.9)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(ax, ay - 14 * unit);
  ctx.lineTo(ax, ay);
  ctx.stroke();
  const grad = ctx.createLinearGradient(ax, ay, ax, ay + L);
  grad.addColorStop(0, '#a9cf9e');
  grad.addColorStop(0.45, '#6ba076');
  grad.addColorStop(1, '#4c7d5e');
  chrysalisPath(ax, ay, L, w);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(41, 40, 28, 0.85)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(30, 50, 38, 0.35)';
  ctx.lineWidth = 1;
  for (const f of [0.16, 0.24, 0.32, 0.4]) {
    ctx.beginPath();
    ctx.moveTo(ax - w * 0.8 * Math.sin(Math.PI * f), ay + L * f);
    ctx.quadraticCurveTo(ax, ay + L * (f + 0.03), ax + w * 0.8 * Math.sin(Math.PI * f), ay + L * f);
    ctx.stroke();
  }
  ctx.fillStyle = '#d3a93c';
  for (let k = -2; k <= 2; k++) {
    ctx.beginPath();
    ctx.arc(ax + k * w * 0.3, ay + L * 0.3 + Math.abs(k) * 2, 1.6 * unit, 0, Math.PI * 2);
    ctx.fill();
  }
  if (clear > 0.01) {
    chrysalisPath(ax, ay, L, w);
    ctx.fillStyle = `rgba(238, 232, 200, ${0.45 * clear})`;
    ctx.fill();
    ctx.save();
    chrysalisPath(ax, ay, L, w);
    ctx.clip();
    drawFoldedWing(ax, ay, L, w, clear);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawHusk(aC) {
  if (aC <= 0.01) return;
  const { ax, ay, L, w } = caseAnchor();
  ctx.globalAlpha = aC;
  ctx.strokeStyle = 'rgba(41, 40, 28, 0.9)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(ax, ay - 14 * unit);
  ctx.lineTo(ax, ay);
  ctx.stroke();
  const grad = ctx.createLinearGradient(ax, ay, ax, ay + L);
  grad.addColorStop(0, '#e2d5ae');
  grad.addColorStop(1, '#c2ae83');
  chrysalisPath(ax, ay, L, w);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(41, 40, 28, 0.8)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(41, 40, 28, 0.9)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(ax - w * 0.15, ay + L * 0.12);
  ctx.lineTo(ax - w * 0.45, ay + L * 0.34);
  ctx.lineTo(ax - w * 0.3, ay + L * 0.5);
  ctx.lineTo(ax - w * 0.5, ay + L * 0.68);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function butterfly(x, y, spread, rot, alpha) {
  const sc = unit * 1.6;
  const sp = 0.22 + 0.78 * spread;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(sc, sc);
  for (const side of [1, -1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.beginPath();
    ctx.moveTo(2, -2);
    ctx.quadraticCurveTo(24 * sp, -30, 46 * sp, -22);
    ctx.quadraticCurveTo(52 * sp, -14, 26 * sp, -4);
    ctx.closePath();
    ctx.fillStyle = '#d96c17';
    ctx.fill();
    ctx.strokeStyle = '#29281c';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.lineWidth = 0.7;
    for (const v of [0.35, 0.6, 0.82]) {
      ctx.beginPath();
      ctx.moveTo(3, -3);
      ctx.lineTo(46 * sp * v, -26 * v + 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(2, 2);
    ctx.quadraticCurveTo(26 * sp, 6, 30 * sp, 18);
    ctx.quadraticCurveTo(24 * sp, 30, 6, 14);
    ctx.closePath();
    ctx.fillStyle = '#c25410';
    ctx.fill();
    ctx.strokeStyle = '#29281c';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#f4eedd';
    for (const d of [[40 * sp, -21], [46 * sp, -15], [42 * sp, -9]]) {
      ctx.beginPath();
      ctx.arc(d[0], d[1], 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.fillStyle = '#29281c';
  ctx.beginPath();
  ctx.ellipse(0, 4, 3, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -9, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#29281c';
  ctx.lineWidth = 0.9;
  for (const side of [1, -1]) {
    ctx.beginPath();
    ctx.moveTo(side * 1, -11);
    ctx.quadraticCurveTo(side * 6, -18, side * 9, -16);
    ctx.stroke();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawImago(aC, spread, flyT) {
  if (aC <= 0.01) return;
  const { ax, ay, L } = caseAnchor();
  const cling = [ax, ay + L + 30 * unit];
  const end = [W * 0.82, H * 0.15];
  const ctrl = [W * 0.67, H * 0.21];
  ctx.globalAlpha = aC;
  ctx.setLineDash([3, 7]);
  ctx.strokeStyle = 'rgba(41, 40, 28, 0.5)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(cling[0], cling[1]);
  ctx.quadraticCurveTo(ctrl[0], ctrl[1], end[0], end[1]);
  ctx.stroke();
  ctx.setLineDash([]);
  const t = flyT;
  const bx = (1 - t) * (1 - t) * cling[0] + 2 * (1 - t) * t * ctrl[0] + t * t * end[0];
  const by = (1 - t) * (1 - t) * cling[1] + 2 * (1 - t) * t * ctrl[1] + t * t * end[1];
  butterfly(bx, by, spread, -0.25 - t * 0.2, aC);
  if (t > 0.02) {
    ctx.globalAlpha = aC * t * 0.7;
    ctx.strokeStyle = 'rgba(41, 40, 28, 0.6)';
    ctx.lineWidth = 1;
    for (const [dx, dy, r] of [[-16, 10, 9], [-26, 22, 12], [-38, 36, 15]]) {
      ctx.beginPath();
      ctx.arc(bx + dx * unit, by + dy * unit, r * unit, Math.PI * 0.9, Math.PI * 1.5);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

function drawFigs(aA, aB, aC) {
  ctx.font = 'italic 400 13px "Lora Var", Georgia, serif';
  ctx.fillStyle = 'rgba(41, 40, 28, 0.75)';
  const put = (txt, x, y, a) => {
    if (a > 0.05) {
      ctx.globalAlpha = a;
      ctx.fillText(txt, x, y);
      ctx.globalAlpha = 1;
    }
  };
  const cp = rib(leaves[2], 0.55);
  put('fig. 1 — full-grown larva', cp[0] + 30, cp[1] + 95, aA);
  const { ax, ay, L } = caseAnchor();
  put('fig. 2 — pupa, day 14', ax - 210, ay + 150, aB);
  put('fig. 3 — imago at flight', ax + 75, ay + L + 80, aC);
}

function draw(p) {
  ctx.clearRect(0, 0, W, H);
  const aA = 1 - band(p, LARVA_OUT);
  const aB = band(p, PUPA_IN) * (1 - band(p, PUPA_OUT));
  const aC = band(p, IMAGO_IN);
  const clear = band(p, WING_CLEAR);
  const spread = band(p, EXPAND);
  const flyT = band(p, TAKEOFF);

  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.2 * unit;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(stem.b[0], stem.b[1]);
  ctx.bezierCurveTo(stem.c1[0], stem.c1[1], stem.c2[0], stem.c2[1], stem.t[0], stem.t[1]);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(stem.t[0], stem.t[1] - 6 * unit, 5 * unit, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(118, 134, 74, 0.55)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(41, 40, 28, 0.8)';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  leaves.forEach(drawLeaf);
  drawLarva(aA);
  drawPupa(aB, clear);
  drawHusk(aC);
  drawImago(aC, spread, flyT);
  drawFigs(aA, aB, aC);
  ctx.globalAlpha = 1;
}

const CAPTIONS = [
  'Day 4. The fifth-instar larva strips the milkweed to its veins — the notches it leaves mark the plate as surely as the veins do.',
  'Day 14. The chrysalis hangs in its silk pad and begins to clear; the folded wing shows through the jade case, orange rising under green.',
  'Day 30. Eclosure. The case splits, the imago pumps its wings full and lifts on a first flight past the empty husk.',
];
let stageShown = 0;
function hud(p) {
  const idx = p < 0.35 ? 0 : p < 0.67 ? 1 : 2;
  stampEls.forEach((el, i) => el.classList.toggle('on', i === idx));
  if (idx !== stageShown) {
    stageShown = idx;
    captionEl.textContent = CAPTIONS[idx];
    gsap.fromTo(captionEl, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out', overwrite: true });
  }
}

const move = { p: 0 };
const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: { trigger: '[data-scroll-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  onUpdate() {
    draw(move.p);
    hud(move.p);
  },
});
timeline.to(move, { p: 1, ease: 'none' }, 0);

layout();
draw(0);
hud(0);

window.addEventListener('resize', () => {
  layout();
  draw(move.p);
  hud(move.p);
});
document.fonts.ready.then(() => {
  draw(move.p);
});
