/**
 * Chess knight capture. A museum-lit board of maple and ebony; a ghost grid previews the
 * knight's legal squares. One click and the knight crouches, lifts, hops its L in two arcs
 * with a long shadow, and topples the ebony bishop from e4.
 */

// --- Tunables ----------------------------------------------------------------------------
const BOARD_H = 0.82; // board height as a share of the viewport height
const COPY_SPLIT = 0.335; // left share of the width reserved for the headline
const HOP_HEIGHT = 0.95; // apex of the hop, in square sizes
const T_CROUCH = 0.22; // seconds gathering before the first arc
const T_ARC = 0.4; // seconds for each arc of the L
const T_TOPOFF = 0.7; // seconds for the bishop to topple
const DOT_PULSE = 1.3; // Hz of the ghost-square pulse
// -----------------------------------------------------------------------------------------
const T_ARC1 = T_CROUCH + T_ARC;
const T_LAND = T_ARC1 + T_ARC;
const T_TOP0 = T_LAND + 0.1;
const T_TOP1 = T_TOP0 + T_TOPOFF;

const FROM = { col: 2, row: 5 }; // c3
const MID = { col: 4, row: 5 }; // e3, the corner of the L
const TO = { col: 4, row: 4 }; // e4, the bishop's square
const KNIGHT_OFFS = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const HF = { pawn: 0.58, rook: 0.56, knight: 0.74, bishop: 0.8, king: 0.88 };

const PIECES = [
  { type: 'king', side: 'e', col: 4, row: 0 },
  { type: 'rook', side: 'e', col: 7, row: 0 },
  { type: 'pawn', side: 'e', col: 3, row: 1 },
  { type: 'pawn', side: 'e', col: 2, row: 2 },
  { type: 'pawn', side: 'e', col: 3, row: 3 },
  { type: 'bishop', side: 'e', col: TO.col, row: TO.row },
  { type: 'knight', side: 'm', col: FROM.col, row: FROM.row },
  { type: 'pawn', side: 'm', col: 6, row: 5 },
  { type: 'pawn', side: 'm', col: 1, row: 6 },
  { type: 'pawn', side: 'm', col: 5, row: 6 },
  { type: 'rook', side: 'm', col: 0, row: 7 },
  { type: 'king', side: 'm', col: 4, row: 7 },
];

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let S = 60; // square size in px
let BX = 0; // board squares top-left
let BY = 0;
let base = null; // pre-rendered wall + board
let dotSprite = null;

const smooth = (p) => p * p * (3 - 2 * p);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const sq = (col, row) => ({ x: BX + (col + 0.5) * S, y: BY + (row + 0.5) * S });

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  S = (H * BOARD_H) / 8.6;
  const cx = W * COPY_SPLIT + (W - W * COPY_SPLIT) / 2;
  const cy = H * 0.54;
  BX = cx - 4 * S;
  BY = cy - 4 * S;
  buildBase();
}

function buildBase() {
  base = document.createElement('canvas');
  base.width = canvas.width;
  base.height = canvas.height;
  const b = base.getContext('2d');
  b.setTransform(DPR, 0, 0, DPR, 0, 0);
  b.fillStyle = '#16100c';
  b.fillRect(0, 0, W, H);

  // Museum wall light: a warm pool high to the left, a softer fill behind the board.
  let g = b.createRadialGradient(BX - S * 2.4, BY - S * 2.8, 0, BX - S * 2.4, BY - S * 2.8, W * 0.78);
  g.addColorStop(0, 'rgba(74,52,32,0.6)');
  g.addColorStop(1, 'rgba(22,16,12,0)');
  b.fillStyle = g;
  b.fillRect(0, 0, W, H);
  g = b.createRadialGradient(BX + 4 * S, BY + 4 * S, 0, BX + 4 * S, BY + 4 * S, S * 6.2);
  g.addColorStop(0, 'rgba(46,32,20,0.5)');
  g.addColorStop(1, 'rgba(22,16,12,0)');
  b.fillStyle = g;
  b.fillRect(0, 0, W, H);

  // Table shadow under the board.
  const bottom = BY + 8 * S + S * 0.3;
  for (let i = 0; i < 2; i++) {
    b.beginPath();
    b.ellipse(BX + 4 * S, bottom + 10 + i * 8, S * (4.5 - i * 0.5), S * (0.4 - i * 0.1), 0, 0, 7);
    b.fillStyle = `rgba(6,4,2,${0.42 - i * 0.16})`;
    b.fill();
  }

  // Ebony frame with a brass inlay line.
  const f = S * 0.3;
  const fx = BX - f;
  const fy = BY - f;
  const fs = 8 * S + f * 2;
  g = b.createLinearGradient(fx, fy, fx, fy + fs);
  g.addColorStop(0, '#2a1d12');
  g.addColorStop(0.5, '#1a110a');
  g.addColorStop(1, '#100a06');
  b.beginPath();
  b.roundRect(fx, fy, fs, fs, 10);
  b.fillStyle = g;
  b.fill();
  b.strokeStyle = 'rgba(190,148,74,0.5)';
  b.lineWidth = 1.5;
  b.beginPath();
  b.roundRect(fx + 4, fy + 4, fs - 8, fs - 8, 7);
  b.stroke();

  // Squares: maple and ebony with a little per-square variance.
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const light = (row + col) % 2 === 0;
      const v = (rnd() - 0.5) * 14;
      b.fillStyle = light ? `rgb(${216 + v},${190 + v},${142 + v})` : `rgb(${40 + v},${29 + v},${19 + v})`;
      b.fillRect(BX + col * S, BY + row * S, S + 0.5, S + 0.5);
      b.fillStyle = 'rgba(0,0,0,0.14)';
      b.fillRect(BX + col * S, BY + (row + 1) * S - 1, S + 0.5, 1);
    }
  }
  // Lacquer sheen and the spotlight pool on the board itself.
  g = b.createLinearGradient(BX, BY, BX + 8 * S, BY + 8 * S);
  g.addColorStop(0, 'rgba(255,236,200,0.10)');
  g.addColorStop(0.45, 'rgba(255,236,200,0.02)');
  g.addColorStop(1, 'rgba(0,0,0,0.10)');
  b.fillStyle = g;
  b.fillRect(BX, BY, 8 * S, 8 * S);
  g = b.createRadialGradient(BX + S * 2.2, BY + S * 2.4, 0, BX + S * 2.2, BY + S * 2.4, S * 6);
  g.addColorStop(0, 'rgba(255,214,150,0.10)');
  g.addColorStop(1, 'rgba(255,214,150,0)');
  b.fillStyle = g;
  b.fillRect(BX, BY, 8 * S, 8 * S);

  // Ghost-square dot sprite.
  dotSprite = document.createElement('canvas');
  dotSprite.width = dotSprite.height = 64;
  const d = dotSprite.getContext('2d');
  const dg = d.createRadialGradient(32, 32, 0, 32, 32, 32);
  dg.addColorStop(0, 'rgba(255,224,170,0.95)');
  dg.addColorStop(0.45, 'rgba(255,210,150,0.4)');
  dg.addColorStop(1, 'rgba(255,210,150,0)');
  d.fillStyle = dg;
  d.fillRect(0, 0, 64, 64);
}

function shadow(x, y, hf, k = 1, a = 0.3) {
  const dx = 0.3 * S * hf * k;
  const dy = 0.16 * S * hf * k;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(x + dx * (0.6 + i * 0.35), y + dy * (0.6 + i * 0.3), (0.22 + i * 0.1) * S * (0.7 + hf * 0.5) * k, (0.075 + i * 0.032) * S * k, 0, 0, 7);
    ctx.fillStyle = `rgba(10,6,3,${Math.max(0, a - i * 0.09)})`;
    ctx.fill();
  }
}

// One piece, drawn upright from its base point. All measurements are shares of S.
function piece(type, side, x, y, o = {}) {
  const lift = o.lift || 0;
  ctx.save();
  ctx.translate(x, y - lift);
  const sc = o.scale || 1;
  const qs = o.squash || 0;
  ctx.scale(sc * (1 + qs * 0.55), sc * (1 - qs));
  ctx.globalAlpha = o.alpha == null ? 1 : o.alpha;
  const maple = side === 'm';
  const g = ctx.createLinearGradient(-0.32 * S, 0, 0.34 * S, 0);
  g.addColorStop(0, maple ? '#f2ddb2' : '#5c4832');
  g.addColorStop(0.5, maple ? '#d3ab71' : '#332417');
  g.addColorStop(1, maple ? '#a37c45' : '#150d08');
  const edge = maple ? 'rgba(92,66,34,0.7)' : 'rgba(0,0,0,0.8)';
  const fill = () => {
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = edge;
    ctx.stroke();
  };
  const ell = (cx, cy, rx, ry) => {
    ctx.beginPath();
    ctx.ellipse(cx * S, cy * S, rx * S, ry * S, 0, 0, 7);
    fill();
  };

  // Plinth for every piece.
  ell(0, -0.03, 0.28, 0.088);
  ell(0, -0.09, 0.21, 0.062);

  if (type === 'pawn') {
    ctx.beginPath();
    ctx.moveTo(-0.14 * S, -0.05 * S);
    ctx.bezierCurveTo(-0.1 * S, -0.2 * S, -0.08 * S, -0.28 * S, -0.075 * S, -0.36 * S);
    ctx.lineTo(0.075 * S, -0.36 * S);
    ctx.bezierCurveTo(0.08 * S, -0.28 * S, 0.1 * S, -0.2 * S, 0.14 * S, -0.05 * S);
    ctx.closePath();
    fill();
    ell(0, -0.38, 0.115, 0.036);
    ell(0, -0.47, 0.105, 0.1);
  } else if (type === 'rook') {
    ctx.beginPath();
    ctx.moveTo(-0.17 * S, -0.05 * S);
    ctx.lineTo(-0.13 * S, -0.4 * S);
    ctx.lineTo(0.13 * S, -0.4 * S);
    ctx.lineTo(0.17 * S, -0.05 * S);
    ctx.closePath();
    fill();
    ctx.beginPath();
    ctx.roundRect(-0.18 * S, -0.47 * S, 0.36 * S, 0.08 * S, 2);
    fill();
    for (const ox of [-0.14, -0.04, 0.06]) {
      ctx.beginPath();
      ctx.roundRect(ox * S, -0.56 * S, 0.08 * S, 0.1 * S, 1.5);
      fill();
    }
  } else if (type === 'knight') {
    ctx.beginPath();
    ctx.moveTo(-0.26 * S, -0.05 * S);
    ctx.lineTo(-0.29 * S, -0.16 * S);
    ctx.bezierCurveTo(-0.3 * S, -0.36 * S, -0.22 * S, -0.48 * S, -0.1 * S, -0.58 * S);
    ctx.bezierCurveTo(-0.02 * S, -0.63 * S, 0.02 * S, -0.7 * S, 0.03 * S, -0.75 * S);
    ctx.lineTo(0.1 * S, -0.66 * S);
    ctx.bezierCurveTo(0.19 * S, -0.67 * S, 0.28 * S, -0.61 * S, 0.3 * S, -0.5 * S);
    ctx.bezierCurveTo(0.31 * S, -0.44 * S, 0.26 * S, -0.4 * S, 0.18 * S, -0.4 * S);
    ctx.bezierCurveTo(0.12 * S, -0.4 * S, 0.08 * S, -0.36 * S, 0.1 * S, -0.3 * S);
    ctx.bezierCurveTo(0.16 * S, -0.2 * S, 0.18 * S, -0.1 * S, 0.16 * S, -0.05 * S);
    ctx.closePath();
    fill();
    // Mane line and eye.
    ctx.beginPath();
    ctx.moveTo(-0.2 * S, -0.3 * S);
    ctx.bezierCurveTo(-0.16 * S, -0.44 * S, -0.1 * S, -0.52 * S, -0.02 * S, -0.6 * S);
    ctx.strokeStyle = edge;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0.1 * S, -0.56 * S, 0.022 * S, 0, 7);
    ctx.fillStyle = maple ? 'rgba(60,40,18,0.9)' : 'rgba(220,190,150,0.65)';
    ctx.fill();
  } else if (type === 'bishop') {
    ctx.beginPath();
    ctx.moveTo(-0.15 * S, -0.05 * S);
    ctx.bezierCurveTo(-0.1 * S, -0.2 * S, -0.08 * S, -0.3 * S, -0.07 * S, -0.4 * S);
    ctx.lineTo(0.07 * S, -0.4 * S);
    ctx.bezierCurveTo(0.08 * S, -0.3 * S, 0.1 * S, -0.2 * S, 0.15 * S, -0.05 * S);
    ctx.closePath();
    fill();
    ell(0, -0.42, 0.12, 0.038);
    ctx.beginPath();
    ctx.moveTo(0, -0.72 * S);
    ctx.bezierCurveTo(0.11 * S, -0.7 * S, 0.14 * S, -0.56 * S, 0.09 * S, -0.46 * S);
    ctx.lineTo(-0.09 * S, -0.46 * S);
    ctx.bezierCurveTo(-0.14 * S, -0.56 * S, -0.11 * S, -0.7 * S, 0, -0.72 * S);
    ctx.closePath();
    fill();
    ctx.beginPath();
    ctx.moveTo(0.03 * S, -0.67 * S);
    ctx.quadraticCurveTo(0.02 * S, -0.58 * S, -0.03 * S, -0.52 * S);
    ctx.stroke();
    ell(0, -0.765, 0.034, 0.034);
  } else {
    // king
    ctx.beginPath();
    ctx.moveTo(-0.18 * S, -0.05 * S);
    ctx.bezierCurveTo(-0.13 * S, -0.24 * S, -0.11 * S, -0.36 * S, -0.1 * S, -0.5 * S);
    ctx.lineTo(0.1 * S, -0.5 * S);
    ctx.bezierCurveTo(0.11 * S, -0.36 * S, 0.13 * S, -0.24 * S, 0.18 * S, -0.05 * S);
    ctx.closePath();
    fill();
    ell(0, -0.52, 0.14, 0.04);
    ctx.beginPath();
    ctx.moveTo(-0.16 * S, -0.55 * S);
    ctx.lineTo(-0.13 * S, -0.68 * S);
    ctx.lineTo(-0.065 * S, -0.6 * S);
    ctx.lineTo(0, -0.72 * S);
    ctx.lineTo(0.065 * S, -0.6 * S);
    ctx.lineTo(0.13 * S, -0.68 * S);
    ctx.lineTo(0.16 * S, -0.55 * S);
    ctx.closePath();
    fill();
    ctx.beginPath();
    ctx.roundRect(-0.013 * S, -0.85 * S, 0.026 * S, 0.1 * S, 1);
    fill();
    ctx.beginPath();
    ctx.roundRect(-0.045 * S, -0.82 * S, 0.09 * S, 0.026 * S, 1);
    fill();
  }
  ctx.restore();
}

function targetsOf(col, row) {
  return KNIGHT_OFFS.map(([dc, dr]) => [col + dc, row + dr]).filter(([c, r]) => c >= 0 && c < 8 && r >= 0 && r < 8);
}

function drawDots(from, alpha, t) {
  if (alpha <= 0.01) return;
  const cells = targetsOf(from.col, from.row);
  cells.forEach(([c, r], i) => {
    const p = sq(c, r);
    const enemy = c === TO.col && r === TO.row;
    const a = alpha * (0.55 + 0.2 * Math.sin(t * DOT_PULSE * 6.283 + i * 1.9));
    if (enemy) {
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 0.36 * S, 0.36 * S, 0, 0, 7);
      ctx.strokeStyle = `rgba(208,96,31,${0.9 * alpha})`;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    const r2 = 0.2 * S;
    ctx.globalAlpha = enemy ? a * 0.9 : a;
    ctx.drawImage(dotSprite, p.x - r2, p.y - r2, r2 * 2, r2 * 2);
    ctx.globalAlpha = 1;
  });
}

function knightState(e) {
  const f = sq(FROM.col, FROM.row);
  const m = sq(MID.col, MID.row);
  const to = sq(TO.col, TO.row);
  if (e <= 0) return { ...f, lift: 0, squash: 0 };
  if (e < T_CROUCH) return { ...f, lift: 0, squash: 0.1 * Math.sin((e / T_CROUCH) * Math.PI) };
  if (e < T_ARC1) {
    const p = smooth((e - T_CROUCH) / T_ARC);
    return { x: f.x + (m.x - f.x) * p, y: f.y + (m.y - f.y) * p, lift: Math.sin(p * Math.PI) * HOP_HEIGHT * S, squash: 0, scale: 1 + 0.14 * Math.sin(p * Math.PI) };
  }
  if (e < T_LAND) {
    const p = smooth((e - T_ARC1) / T_ARC);
    return { x: m.x + (to.x - m.x) * p, y: m.y + (to.y - m.y) * p, lift: Math.sin(p * Math.PI) * HOP_HEIGHT * S, squash: 0, scale: 1 + 0.14 * Math.sin(p * Math.PI) };
  }
  if (e < T_LAND + 0.15) return { ...to, lift: 0, squash: 0.09 * Math.sin(((e - T_LAND) / 0.15) * Math.PI) };
  return { ...to, lift: 0, squash: 0 };
}

let t0 = -1e9;
let phase = 'idle';

function draw(now) {
  const t = now / 1000;
  const e = phase === 'idle' ? -1 : (now - t0) / 1000;
  ctx.drawImage(base, 0, 0, W, H);

  // Ghost grid: the knight's legal squares, fading out as it leaves c3 and re-forming on e4.
  const dotsA = e < 0 ? 1 : e < T_CROUCH ? 1 : clamp01(1 - (e - T_CROUCH) / 0.35);
  drawDots(FROM, dotsA, t);
  if (e > T_LAND + 0.1) drawDots(TO, clamp01((e - T_LAND - 0.1) / 0.45), t);

  const ks = knightState(e);

  // Ghost silhouette of the destination while the knight is in the air.
  if (e > T_CROUCH && e < T_LAND + 0.1) {
    const ga = 0.14 + 0.26 * clamp01((e - T_CROUCH) / (T_LAND - T_CROUCH));
    const to = sq(TO.col, TO.row);
    piece('knight', 'm', to.x, to.y, { alpha: ga });
  }

  // Ground shadows first, then bodies top-to-bottom so lower pieces overlap upper ones.
  for (const pc of PIECES) {
    if (pc.type === 'knight') continue;
    if (pc.type === 'bishop') continue;
    const p = sq(pc.col, pc.row);
    shadow(p.x + 0.06 * S, p.y, HF[pc.type]);
  }
  const bish = sq(TO.col, TO.row);
  const tp = clamp01((e - T_TOP0) / T_TOPOFF);
  const fallA = 1.42 * (1 - Math.pow(1 - tp, 2.4)) * (1 + 0.05 * Math.sin(tp * Math.PI * 2) * (1 - tp));
  const slide = 0.34 * S * tp;
  shadow(bish.x + slide + fallA * 0.22 * S, bish.y + fallA * 0.1 * S, 0.8 * (1 - fallA * 0.35), 1, 0.3 - fallA * 0.12);
  shadow(ks.x + 0.06 * S, ks.y + 0.02 * S, HF.knight, 1 - 0.5 * (ks.lift / (HOP_HEIGHT * S)), 0.3 - 0.16 * (ks.lift / (HOP_HEIGHT * S)));

  const sorted = PIECES.filter((pc) => pc.type !== 'knight' && pc.type !== 'bishop').sort((a, b2) => a.row - b2.row);
  for (const pc of sorted) {
    const p = sq(pc.col, pc.row);
    piece(pc.type, pc.side, p.x, p.y);
  }
  // The bishop, toppling east off e4.
  ctx.save();
  ctx.translate(bish.x + slide + 0.3 * S, bish.y);
  ctx.rotate(fallA);
  piece('bishop', 'e', -0.3 * S, 0);
  ctx.restore();
  // The knight, airborne or seated.
  piece('knight', 'm', ks.x, ks.y, { lift: ks.lift, squash: ks.squash, scale: ks.scale });

  // Impact ring on the landing square.
  const rp = clamp01((e - T_LAND) / 0.5);
  if (rp > 0 && rp < 1) {
    ctx.beginPath();
    ctx.ellipse(bish.x, bish.y, S * (0.2 + 0.62 * rp), S * (0.1 + 0.3 * rp), 0, 0, 7);
    ctx.strokeStyle = `rgba(255,205,140,${0.65 * (1 - rp)})`;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
}

stage.addEventListener('click', () => {
  const e = phase === 'idle' ? Infinity : (performance.now() - t0) / 1000;
  if (phase === 'idle' || e > T_TOP1 + 0.15) {
    t0 = performance.now();
    phase = 'run';
  }
});

window.addEventListener('resize', layout);
layout();
draw(performance.now());
function frame(now) {
  draw(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
