/**
 * Shears cut offcuts. A pair of tailor's shears rides the cursor along a cutting line on a
 * pinned pattern sheet: fresh dashed chalk trails the blades, and behind them the paper
 * parts — a gap with curled bright lips showing the table. Where the cut passes marked
 * points, slivers snip free and drift down, curling as they fall; when the outline is
 * complete the whole offcut piece releases into the same falling curl and the sheet keeps
 * the hole. Grooves of the cut are painted once into a persistent layer.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CUT_SPEED = 520; // px/s the shears travel while the cursor leads
const FINISH_SPEED = 1400; // px/s of the closing sweep that finishes the outline
const IDLE_TO_FINISH = 0.15; // s of cursor stillness that lets the shears close the outline
const CHALK_LEN = 95; // px of fresh chalk kept behind the blades before the paper parts
const SLIVER_MARKS_S = [210, 330, 448]; // arc positions that throw a falling sliver
const PIECE_FALL = 0.9; // s for the released piece to settle on the table
// ---------------------------------------------------------------------------------------------

const W = 1280;
const H = 720;
const TAU = Math.PI * 2;
const SHEET = { x: 300, y: 70, w: 930, h: 620 };

// the cutting line: the shears never rewind, the pointer only leads them along it. It sits in
// the sheet's middle (x 545..810), well clear of the copy block: at every stop the shears park
// pointing along the line, so the blades stay on the sheet and right of x 330. The traverse
// starts at the piece's top vertex so the left corner — where the pointer's approach parks the
// shears — is reached deep into the pass, keeping the middle frame mid-cut.
const POLY = [
  [695, 300],
  [810, 545],
  [620, 520],
  [545, 415],
  [695, 300],
];
const PINS = [
  [420, 120],
  [760, 110],
  [1140, 140],
  [380, 430],
  [1150, 600],
];
const FIBERS = [];
for (let i = 0; i < 70; i++) {
  FIBERS.push([
    SHEET.x + 10 + Math.random() * (SHEET.w - 20),
    SHEET.y + 10 + Math.random() * (SHEET.h - 20),
    4 + Math.random() * 10,
    Math.random() * TAU,
  ]);
}

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const bg = document.createElement('canvas');
const bgx = bg.getContext('2d');
const layer = document.createElement('canvas'); // persistent: parted cut, then the hole
const lx = layer.getContext('2d');

let w = 1;
let h = 1;
let dpr = 1;
let scale = 1;
let ox = 0;
let oy = 0;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const fract = (v) => v - Math.floor(v);
const jag = (s) => (fract(Math.sin(s * 12.9898) * 43758.5453) - 0.5) * 3.2;

function rrect(g, x, y, ww, hh, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + ww, y, x + ww, y + hh, r);
  g.arcTo(x + ww, y + hh, x, y + hh, r);
  g.arcTo(x, y + hh, x, y, r);
  g.arcTo(x, y, x + ww, y, r);
  g.closePath();
}

// --- the cutting path --------------------------------------------------------------------------
const SEGS = [];
let TOTAL = 0;
for (let i = 0; i < POLY.length - 1; i++) {
  const ax = POLY[i][0];
  const ay = POLY[i][1];
  const bx = POLY[i + 1][0];
  const by = POLY[i + 1][1];
  const len = Math.hypot(bx - ax, by - ay);
  SEGS.push({ ax, ay, bx, by, len, s0: TOTAL });
  TOTAL += len;
}
const V3S = SEGS[2].s0 + SEGS[2].len; // arc of the pointer's mid stop (the left corner)
const PCX = (POLY[0][0] + POLY[1][0] + POLY[2][0] + POLY[3][0]) / 4; // the cut piece pivots
const PCY = (POLY[0][1] + POLY[1][1] + POLY[2][1] + POLY[3][1]) / 4; // about its own centre

const TA = { x: 0, y: 0 };
const TB = { x: 0, y: 0 };
const TD = { x: 0, y: 0 };

function pointAt(s, out) {
  s = Math.max(0, Math.min(TOTAL, s));
  for (let i = 0; i < SEGS.length; i++) {
    const g = SEGS[i];
    if (s <= g.s0 + g.len || i === SEGS.length - 1) {
      const t = g.len === 0 ? 0 : (s - g.s0) / g.len;
      out.x = g.ax + (g.bx - g.ax) * t;
      out.y = g.ay + (g.by - g.ay) * t;
      return out;
    }
  }
  out.x = POLY[0][0];
  out.y = POLY[0][1];
  return out;
}

function tangentAt(s, out) {
  const a = pointAt(s - 5, TA);
  const b = pointAt(s + 5, TB);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  out.x = dx / len;
  out.y = dy / len;
  return out;
}

function nearestPathS(px, py) {
  let best = 0;
  let bestD = Infinity;
  for (let s = 0; s <= TOTAL; s += 6) {
    const p = pointAt(s, TA);
    const d = (p.x - px) * (p.x - px) + (p.y - py) * (p.y - py);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

function quadPath(g) {
  g.beginPath();
  g.moveTo(POLY[0][0], POLY[0][1]);
  for (let i = 1; i < POLY.length; i++) g.lineTo(POLY[i][0], POLY[i][1]);
  g.closePath();
}

// --- background: table, sheet, printed pattern, pins --------------------------------------------------
function buildBackground() {
  bgx.setTransform(1, 0, 0, 1, 0, 0);
  bgx.fillStyle = '#4d3826';
  bgx.fillRect(0, 0, bg.width, bg.height);
  bgx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);

  // walnut planks
  bgx.fillStyle = 'rgba(38, 25, 14, 0.5)';
  for (let y = 96; y < H; y += 132) bgx.fillRect(0, y, W, 2);
  bgx.fillRect(430, 0, 2, H);
  bgx.fillRect(900, 66, 2, H - 66);
  bgx.strokeStyle = 'rgba(47, 33, 20, 0.55)';
  bgx.lineWidth = 1.4;
  for (let i = 0; i < 26; i++) {
    const y = 20 + i * 27 + (i % 3) * 6;
    const x0 = (i * 197) % 900;
    bgx.beginPath();
    bgx.moveTo(x0, y);
    bgx.quadraticCurveTo(x0 + 180, y + (i % 2 ? 4 : -4), x0 + 360, y);
    bgx.stroke();
  }

  // sheet with a soft drop shadow
  for (let i = 3; i >= 1; i--) {
    bgx.fillStyle = 'rgba(18, 10, 5, ' + 0.12 + ')';
    rrect(bgx, SHEET.x + i * 3 + 4, SHEET.y + i * 3 + 5, SHEET.w, SHEET.h, 4);
    bgx.fill();
  }
  bgx.fillStyle = '#f2e8d4';
  rrect(bgx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 4);
  bgx.fill();
  const top = bgx.createLinearGradient(0, SHEET.y, 0, SHEET.y + 220);
  top.addColorStop(0, 'rgba(255, 252, 240, 0.5)');
  top.addColorStop(1, 'rgba(255, 252, 240, 0)');
  bgx.fillStyle = top;
  bgx.fillRect(SHEET.x, SHEET.y, SHEET.w, 220);
  bgx.strokeStyle = 'rgba(150, 125, 90, 0.5)';
  bgx.lineWidth = 1;
  rrect(bgx, SHEET.x + 0.5, SHEET.y + 0.5, SHEET.w - 1, SHEET.h - 1, 4);
  bgx.stroke();
  bgx.fillStyle = 'rgba(120, 95, 60, 0.1)';
  for (const f of FIBERS) {
    bgx.save();
    bgx.translate(f[0], f[1]);
    bgx.rotate(f[3]);
    bgx.fillRect(0, 0, f[2], 1);
    bgx.restore();
  }

  // printed pattern furniture (all of it outside the offcut piece)
  bgx.fillStyle = '#8a6a4a';
  bgx.font = 'italic 600 21px "Lora Var", Georgia, serif';
  bgx.textAlign = 'left';
  bgx.textBaseline = 'alphabetic';
  bgx.fillText('FRONT BODICE — CUT 2', 330, 152);
  bgx.font = '500 12px "Inter Var", Arial, sans-serif';
  bgx.fillStyle = 'rgba(138, 106, 74, 0.85)';
  bgx.fillText('SEAM 1.0 cm', 330, 176);

  bgx.strokeStyle = '#8a6a4a';
  bgx.lineWidth = 1.6;
  bgx.beginPath();
  bgx.moveTo(1076, 280);
  bgx.lineTo(1076, 556);
  bgx.moveTo(1086, 280);
  bgx.lineTo(1086, 556);
  bgx.stroke();
  bgx.beginPath();
  bgx.moveTo(1070, 292);
  bgx.lineTo(1081, 280);
  bgx.lineTo(1092, 292);
  bgx.moveTo(1070, 544);
  bgx.lineTo(1081, 556);
  bgx.lineTo(1092, 544);
  bgx.stroke();
  bgx.save();
  bgx.translate(1104, 418);
  bgx.rotate(Math.PI / 2);
  bgx.fillStyle = '#8a6a4a';
  bgx.font = '500 12px "Inter Var", Arial, sans-serif';
  bgx.textAlign = 'center';
  bgx.fillText('G R A I N L I N E', 0, 0);
  bgx.restore();

  // dart
  bgx.strokeStyle = 'rgba(138, 106, 74, 0.9)';
  bgx.lineWidth = 1.6;
  bgx.beginPath();
  bgx.moveTo(742, 300);
  bgx.lineTo(768, 352);
  bgx.moveTo(798, 300);
  bgx.lineTo(770, 352);
  bgx.stroke();

  // pin marks
  for (const p of PINS) {
    bgx.fillStyle = 'rgba(30, 18, 8, 0.28)';
    bgx.beginPath();
    bgx.ellipse(p[0] + 3, p[1] + 4, 7, 3.5, 0, 0, TAU);
    bgx.fill();
    bgx.strokeStyle = '#b9b3a4';
    bgx.lineWidth = 2;
    bgx.beginPath();
    bgx.moveTo(p[0], p[1]);
    bgx.lineTo(p[0] + 13, p[1] + 9);
    bgx.stroke();
    const g = bgx.createRadialGradient(p[0] - 2, p[1] - 2, 0.5, p[0], p[1], 6.5);
    g.addColorStop(0, '#f4f2ec');
    g.addColorStop(1, '#8d8678');
    bgx.fillStyle = g;
    bgx.beginPath();
    bgx.arc(p[0], p[1], 6, 0, TAU);
    bgx.fill();
  }

  // the printed piece label sits inside the offcut until it falls
  // (drawn live in render(), so it travels with the piece)

  const vig = bgx.createRadialGradient(640, 360, 340, 640, 360, 880);
  vig.addColorStop(0, 'rgba(30, 16, 8, 0)');
  vig.addColorStop(1, 'rgba(30, 16, 8, 0.42)');
  bgx.fillStyle = vig;
  bgx.fillRect(0, 0, W, H);
}

function resize() {
  w = Math.max(1, stage.clientWidth);
  h = Math.max(1, stage.clientHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  for (const c of [canvas, bg, layer]) {
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
  }
  scale = Math.min(w / W, h / H);
  ox = (w - W * scale) / 2;
  oy = (h - H * scale) / 2;
  for (const g of [ctx, bgx, lx]) g.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
  buildBackground();
}

// --- state ------------------------------------------------------------------------------------
const ptr = { x: 0, y: 0, has: false };
let cutS = 0;
let paintedS = 0;
let sTarget = 0;
let finishStarted = false;
let released = false;
let pieceT = 0;
let scraps = 0;
let lastMoveT = -10;
let lastFleckS = 0;
const slivers = []; // falling offcut slivers
const bits = []; // tiny paper flecks

function paintCutSeg(s0, s1) {
  const a = pointAt(s0, TA);
  const b = pointAt(s1, TB);
  const d = tangentAt((s0 + s1) / 2, TD);
  const nx = -d.y;
  const ny = d.x;
  const j0 = jag(s0);
  const j1 = jag(s1);
  const ax = a.x + nx * j0;
  const ay = a.y + ny * j0;
  const bx = b.x + nx * j1;
  const by = b.y + ny * j1;
  lx.lineCap = 'round';
  lx.strokeStyle = 'rgba(52, 36, 22, 0.95)';
  lx.lineWidth = 6.5;
  lx.beginPath();
  lx.moveTo(ax, ay);
  lx.lineTo(bx, by);
  lx.stroke();
  for (const side of [1, -1]) {
    lx.strokeStyle = 'rgba(185, 161, 124, 0.55)';
    lx.lineWidth = 1.3;
    lx.beginPath();
    lx.moveTo(ax + nx * side * 6.8, ay + ny * side * 6.8);
    lx.lineTo(bx + nx * side * 6.8, by + ny * side * 6.8);
    lx.stroke();
    lx.strokeStyle = 'rgba(248, 240, 221, 0.95)';
    lx.lineWidth = 3;
    lx.beginPath();
    lx.moveTo(ax + nx * side * 4.3, ay + ny * side * 4.3);
    lx.lineTo(bx + nx * side * 4.3, by + ny * side * 4.3);
    lx.stroke();
  }
}

function paintCutUpTo(boundary) {
  const bnd = Math.min(boundary, TOTAL);
  while (paintedS < bnd) {
    const nextS = Math.min(paintedS + 8, bnd);
    paintCutSeg(paintedS, nextS);
    paintedS = nextS;
  }
}

function paintHole() {
  lx.save();
  quadPath(lx);
  lx.fillStyle = '#38271a';
  lx.fill();
  lx.clip();
  lx.strokeStyle = 'rgba(20, 12, 6, 0.45)';
  lx.lineWidth = 18;
  quadPath(lx);
  lx.stroke();
  lx.restore();
  lx.strokeStyle = 'rgba(185, 161, 124, 0.5)';
  lx.lineWidth = 6;
  quadPath(lx);
  lx.stroke();
  lx.strokeStyle = 'rgba(248, 240, 221, 0.9)';
  lx.lineWidth = 2.8;
  quadPath(lx);
  lx.stroke();
}

function releasePiece() {
  released = true;
  scraps += 1;
  pieceT = 0;
  paintHole();
  const c = pointAt(TOTAL / 2, TA);
  for (let i = 0; i < 8; i++) {
    bits.push({
      x: c.x + (Math.random() - 0.5) * 60,
      y: c.y + (Math.random() - 0.5) * 60,
      vx: (Math.random() - 0.5) * 90,
      vy: -30 - Math.random() * 70,
      t: 0,
      life: 0.45 + Math.random() * 0.25,
      s: 2 + Math.random() * 2,
    });
  }
}

function spawnTipFleck(s) {
  const p = pointAt(s, TA);
  bits.push({
    x: p.x,
    y: p.y,
    vx: (Math.random() - 0.5) * 60,
    vy: -10 - Math.random() * 40,
    t: 0,
    life: 0.35 + Math.random() * 0.2,
    s: 1.6 + Math.random() * 1.4,
  });
}

function drawSliver(sv) {
  const th = Math.min(1, sv.t / sv.dur);
  const dy = (sv.landY - sv.y0) * th * th;
  const x = sv.x0 + sv.drift * th;
  const y = sv.y0 + dy;
  const rot = sv.rot0 + sv.spin * th;
  const bend = Math.sin(Math.PI * th) * sv.bendDir;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.moveTo(-10, -22);
  ctx.quadraticCurveTo(bend * 26, 0, -10 + bend * 10, 22);
  ctx.lineTo(10 + bend * 10, 22);
  ctx.quadraticCurveTo(bend * 26, 0, 10, -22);
  ctx.closePath();
  ctx.fillStyle = '#f2e8d4';
  ctx.fill();
  ctx.strokeStyle = 'rgba(185, 161, 124, 0.6)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(212, 230, 245, 0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-6, -4 + bend * 8);
  ctx.lineTo(6, -2 + bend * 8);
  ctx.stroke();
  ctx.restore();
  if (th >= 1) {
    ctx.fillStyle = 'rgba(30, 18, 8, 0.2)';
    ctx.beginPath();
    ctx.ellipse(x + 4, y + 26, 16, 4, 0, 0, TAU);
    ctx.fill();
  }
}

function drawPiece() {
  const th = clamp01(pieceT / PIECE_FALL);
  // the piece snatches free, drifts down-left off its hole and settles beside the sheet's
  // lower corner on the table, tilted and curled
  const e = 1 - (1 - th) * (1 - th);
  const dx = -280 * e;
  const dy = 150 * e;
  const rot = -0.42 * e;
  const curl = 1 - 0.15 * e;
  ctx.fillStyle = 'rgba(28, 16, 8, ' + 0.24 * e + ')';
  ctx.beginPath();
  ctx.ellipse(470 - 24 * e, 702, 150 + 26 * e, 11, 0, 0, TAU);
  ctx.fill();
  ctx.save();
  ctx.translate(PCX, PCY);
  ctx.scale(1, curl);
  ctx.rotate(rot);
  ctx.translate(-PCX, -PCY);
  ctx.translate(dx, dy);
  ctx.beginPath();
  ctx.moveTo(POLY[0][0], POLY[0][1]);
  for (let i = 1; i < POLY.length - 1; i++) ctx.lineTo(POLY[i][0], POLY[i][1]);
  ctx.closePath();
  ctx.fillStyle = '#f2e8d4';
  ctx.fill();
  ctx.strokeStyle = 'rgba(185, 161, 124, 0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
  drawPieceLabel(668, 450);
  ctx.restore();
}

function drawPieceLabel(x, y) {
  ctx.fillStyle = '#8a6a4a';
  ctx.font = 'italic 600 19px "Lora Var", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.08);
  ctx.fillText('POCKET — CUT 1', 0, 0);
  ctx.restore();
}

function drawPieceLabelOnSheet() {
  drawPieceLabel(668, 450);
}

function drawShears(x, y, heading, open) {
  ctx.save();
  ctx.translate(x + 10, y + 16);
  ctx.rotate(heading);
  ctx.scale(1.5, 1.5);
  ctx.fillStyle = 'rgba(40, 25, 12, 0.15)';
  ctx.beginPath();
  ctx.ellipse(-10, 4, 98, 15, 0, 0, TAU);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading);
  ctx.scale(1.5, 1.5);
  // bows and shanks behind the pivot
  for (const sign of [1, -1]) {
    ctx.strokeStyle = '#2c2c31';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, sign * 4);
    ctx.lineTo(-40, sign * 13);
    ctx.stroke();
    ctx.save();
    ctx.rotate(sign * 0.3);
    ctx.strokeStyle = '#26262b';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.ellipse(-52, sign * 15, 21, 13.5, sign * 0.22, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
  // blades forward, opening and closing as they snip
  for (const sign of [1, -1]) {
    ctx.save();
    ctx.rotate((sign * open) / 2);
    const g = ctx.createLinearGradient(0, 0, 130, 0);
    g.addColorStop(0, '#d9e2e8');
    g.addColorStop(0.55, '#f4f8fa');
    g.addColorStop(1, '#a9bcc7');
    ctx.beginPath();
    ctx.moveTo(-5, sign * 5);
    ctx.quadraticCurveTo(58, sign * 12, 128, sign * 3.5);
    ctx.quadraticCurveTo(92, sign * 0.6, 6, sign * 1.2);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(10, sign * 1.7);
    ctx.quadraticCurveTo(90, sign * 0.7, 124, sign * 3);
    ctx.stroke();
    ctx.restore();
  }
  // pivot screw
  ctx.fillStyle = '#cfd6da';
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#6c7880';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-4, 0);
  ctx.lineTo(4, 0);
  ctx.stroke();
  ctx.restore();
}

function drawChipHud() {
  const pct = Math.round((cutS / TOTAL) * 100);
  const value = 'CUT ' + pct + '% · OFFCUTS ' + scraps;
  ctx.fillStyle = 'rgba(30, 20, 12, 0.8)';
  rrect(ctx, 1000, 596, 252, 44, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(240, 225, 200, 0.2)';
  ctx.lineWidth = 1;
  rrect(ctx, 1000.5, 596.5, 251, 43, 9);
  ctx.stroke();
  ctx.fillStyle = '#b99a6e';
  ctx.font = "500 10px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('C U T   R O O M', 1022, 614);
  ctx.fillStyle = '#f2e3c8';
  ctx.font = "500 13px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(value, 1022, 632);
}

function render() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(bg, 0, 0);
  ctx.drawImage(layer, 0, 0);
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);

  // the printed piece label travels with the piece once it falls
  if (!released) drawPieceLabelOnSheet();
  else drawPiece();

  // fresh chalk dashes along the whole line the shears have travelled
  ctx.lineCap = 'round';
  for (let k = 0; k * 13 <= cutS; k++) {
    const s = k * 13;
    if (s > cutS || s > TOTAL) continue;
    const a = pointAt(s, TA);
    const b = pointAt(Math.min(s + 7, cutS), TB);
    ctx.globalAlpha = 0.7 + 0.3 * fract(k * 0.618);
    ctx.strokeStyle = 'rgb(212, 230, 245)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  for (const sv of slivers) drawSliver(sv);
  for (const b of bits) {
    ctx.fillStyle = 'rgba(242, 232, 212, 0.9)';
    ctx.fillRect(b.x - b.s / 2, b.y - b.s / 2, b.s, b.s);
  }

  // shears
  const p = pointAt(cutS, TA);
  const d = tangentAt(Math.max(2, cutS - 2), TD);
  const advancing = sTarget > cutS + 0.5;
  const open = advancing ? 0.14 + 0.12 * Math.abs(Math.sin(cutS * 0.085)) : 0.5;
  drawShears(p.x, p.y, Math.atan2(d.y, d.x), open);

  drawChipHud();
}

function updateParticles(dt) {
  if (released) pieceT += dt; // the released piece's fall clock
  for (let i = slivers.length - 1; i >= 0; i--) {
    const sv = slivers[i];
    sv.t += dt;
    if (sv.t > sv.dur + 4) sv.t = sv.dur + 4; // rest on the table
  }
  for (let i = bits.length - 1; i >= 0; i--) {
    const b = bits[i];
    b.t += dt;
    b.vy += 600 * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.t >= b.life) bits.splice(i, 1);
  }
}

// --- input ------------------------------------------------------------------------------------
function toDesign(cx, cy) {
  return { x: (cx - ox) / scale, y: (cy - oy) / scale };
}

window.addEventListener('pointermove', (e) => {
  const p = toDesign(e.clientX, e.clientY);
  ptr.x = p.x;
  ptr.y = p.y;
  ptr.has = true;
  lastMoveT = performance.now() / 1000;
});

// --- loop -------------------------------------------------------------------------------------
let lastT = -1;
function frame(nowMs) {
  const t = nowMs / 1000; // the clock enters here in ms; divide once
  if (lastT < 0) lastT = t;
  const dt = Math.min(0.05, t - lastT);
  lastT = t;

  if (ptr.has) {
    const nearS = nearestPathS(ptr.x, ptr.y);
    sTarget = Math.max(sTarget, nearS);
  }
  if (!finishStarted && cutS > V3S - 14 && t - lastMoveT > IDLE_TO_FINISH) {
    finishStarted = true;
    sTarget = TOTAL;
  }
  if (sTarget > cutS) {
    cutS = Math.min(sTarget, cutS + (finishStarted ? FINISH_SPEED : CUT_SPEED) * dt);
    paintCutUpTo(cutS - CHALK_LEN);
    for (const s of SLIVER_MARKS_S) {
      const fired = slivers.some((sv) => sv.mark === s);
      if (!fired && cutS >= s) fireSliverAt(s);
    }
    while (lastFleckS + 26 < cutS) {
      lastFleckS += 26;
      spawnTipFleck(lastFleckS);
    }
    if (!released && cutS >= TOTAL - 1) releasePiece();
  }

  updateParticles(dt);
  render();
  requestAnimationFrame(frame);
}

function fireSliverAt(s) {
  scraps += 1;
  const p = pointAt(s, TA);
  const d = tangentAt(s, TD);
  slivers.push({
    mark: s,
    x0: p.x,
    y0: p.y,
    landY: 690 + jag(s) * 3,
    drift: -(28 + fract(s * 0.031) * 46),
    rot0: Math.atan2(d.y, d.x),
    spin: (fract(s * 0.0071) - 0.5) * 2.6,
    bendDir: s % 2 === 0 ? 1 : -1,
    t: 0,
    dur: 0.45 + (690 - p.y) / 700,
  });
}

window.addEventListener('resize', resize);
resize();
render();
(document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(() => {
  buildBackground();
  requestAnimationFrame(frame);
});
