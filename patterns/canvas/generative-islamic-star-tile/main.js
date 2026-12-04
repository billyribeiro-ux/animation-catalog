/**
 * Girih star tile. Gold strapwork on a midnight-blue field: eight-pointed khatam
 * rosettes sit on a square lattice, cardinal straps run along the lattice lines
 * and diagonal straps weave over and under through every cell, all revealed by a
 * frontier that travels out from the centre. The woven field keeps turning slowly
 * while glints ride the straps. Pure canvas, a pure function of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPACING = 210;       // px between star centres
const STRAP_W = 6;         // strap stroke width
const STAR_SIZE = 0.24;    // rosette half-size, as a fraction of SPACING
const REVEAL_SPEED = 320;  // px/s the weaving frontier travels from the centre
const ROT_SPEED = 0.055;   // rad/s the finished field keeps turning
const BREATH = 0.05;       // how far each rosette swells with its own phase
const BREATH_SPEED = 1.3;  // rad/s of the rosette breathing
const GLINTS = 7;          // glints travelling along the straps
const GLINT_SPEED = 90;    // px/s of a glint
const BG_IN = '#121b34';
const BG_OUT = '#0a101f';
const HALO = '#0c1224';
const GOLD = '#c79a45';
const GOLD_CORE = '#ecd08c';
const GOLD_EDGE = '#8a6425';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let cx = 0;
let cy = 0;
let cardinals = []; // segs along the lattice lines, split at the centre
let cells = [];     // { under, over } diagonal segs per lattice cell
let rosettes = [];  // { x, y, d0, phase }
let glints = [];    // { seg, offset, speed }
let bgGrad = null;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Segments are stored relative to the centre, with (x1, y1) the end nearer to it.
function makeSeg(x1, y1, x2, y2) {
  const d1 = Math.hypot(x1, y1);
  const d2 = Math.hypot(x2, y2);
  if (d2 < d1) return { x1: x2, y1: y2, x2: x1, y2: y1, d0: d2, len: Math.hypot(x1 - x2, y1 - y2) };
  return { x1, y1, x2, y2, d0: d1, len: Math.hypot(x1 - x2, y1 - y2) };
}

function buildLattice() {
  cx = width / 2;
  cy = height / 2;
  const half = Math.hypot(width, height) / 2 + SPACING;
  const n = Math.ceil(half / SPACING);
  cardinals = [];
  cells = [];
  rosettes = [];
  const keep = half;

  for (let j = -n; j <= n; j++) {
    const y = j * SPACING;
    if (Math.abs(y) < keep) {
      cardinals.push(makeSeg(0, y, -half, y));
      cardinals.push(makeSeg(0, y, half, y));
    }
  }
  for (let i = -n; i <= n; i++) {
    const x = i * SPACING;
    if (Math.abs(x) < keep) {
      cardinals.push(makeSeg(x, 0, x, -half));
      cardinals.push(makeSeg(x, 0, x, half));
    }
  }

  for (let i = -n; i < n; i++) {
    for (let j = -n; j < n; j++) {
      const ax = i * SPACING;
      const ay = j * SPACING;
      const bx = ax + SPACING;
      const by = ay + SPACING;
      const diagA = makeSeg(ax, ay, bx, by);
      const diagB = makeSeg(bx, ay, ax, by);
      if (diagA.d0 >= keep && diagB.d0 >= keep) continue;
      const over = (i + j) % 2 === 0 ? diagA : diagB;
      const under = over === diagA ? diagB : diagA;
      cells.push({ under, over });
    }
  }

  for (let i = -n; i <= n; i++) {
    for (let j = -n; j <= n; j++) {
      const x = i * SPACING;
      const y = j * SPACING;
      const d0 = Math.hypot(x, y);
      if (d0 < keep) rosettes.push({ x, y, d0, phase: (i * 3 + j * 5) * 0.7 });
    }
  }

  const rand = mulberry32(5);
  glints = [];
  for (let k = 0; k < GLINTS; k++) {
    const seg = cardinals[Math.floor(rand() * cardinals.length)];
    glints.push({ seg, offset: rand() * seg.len, speed: GLINT_SPEED * (0.75 + rand() * 0.6) });
  }

  bgGrad = ctx.createRadialGradient(cx, cy, Math.min(width, height) * 0.12, cx, cy, Math.hypot(width, height) * 0.62);
  bgGrad.addColorStop(0, BG_IN);
  bgGrad.addColorStop(1, BG_OUT);
}

function strokeSeg(s, R) {
  const f = Math.max(0, Math.min(1, (R - s.d0) / s.len));
  if (f <= 0) return;
  const ex = s.x1 + (s.x2 - s.x1) * f;
  const ey = s.y1 + (s.y2 - s.y1) * f;
  ctx.strokeStyle = HALO;
  ctx.lineWidth = STRAP_W + 5;
  ctx.beginPath();
  ctx.moveTo(s.x1, s.y1);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = STRAP_W;
  ctx.beginPath();
  ctx.moveTo(s.x1, s.y1);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.strokeStyle = GOLD_CORE;
  ctx.lineWidth = STRAP_W * 0.4;
  ctx.beginPath();
  ctx.moveTo(s.x1, s.y1);
  ctx.lineTo(ex, ey);
  ctx.stroke();
}

function drawRosette(r, t, R) {
  const appear = Math.max(0, Math.min(1, (R - r.d0) / 90));
  if (appear <= 0) return;
  const ease = 1 - (1 - appear) ** 3;
  const s = SPACING * STAR_SIZE * (1 + BREATH * Math.sin(t * BREATH_SPEED + r.phase)) * (0.4 + 0.6 * ease);
  ctx.save();
  ctx.translate(r.x, r.y);
  ctx.lineJoin = 'miter';
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.rect(-s, -s, s * 2, s * 2);
  ctx.moveTo(-s, 0);
  ctx.lineTo(0, -s);
  ctx.lineTo(s, 0);
  ctx.lineTo(0, s);
  ctx.closePath();
  ctx.strokeStyle = HALO;
  ctx.lineWidth = STRAP_W + 5;
  ctx.stroke();
  ctx.strokeStyle = GOLD_EDGE;
  ctx.lineWidth = STRAP_W + 1;
  ctx.stroke();
  ctx.strokeStyle = GOLD_CORE;
  ctx.lineWidth = STRAP_W * 0.4;
  ctx.stroke();
  ctx.restore();
  const mr = STRAP_W * 1.05 * (0.4 + 0.6 * ease);
  ctx.fillStyle = GOLD_CORE;
  ctx.beginPath();
  ctx.arc(r.x, r.y, mr, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = GOLD_EDGE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(r.x, r.y, mr + 2, 0, Math.PI * 2);
  ctx.stroke();
}

const glowSprite = (() => {
  const sprite = document.createElement('canvas');
  sprite.width = 32;
  sprite.height = 32;
  const g = sprite.getContext('2d');
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255, 232, 170, 0.95)');
  grad.addColorStop(0.4, 'rgba(255, 232, 170, 0.3)');
  grad.addColorStop(1, 'rgba(255, 232, 170, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  return sprite;
})();

function drawGlints(t, R) {
  for (const g of glints) {
    const u = (g.offset + t * g.speed) % g.seg.len;
    if (R <= g.seg.d0 + u) continue;
    const x = g.seg.x1 + ((g.seg.x2 - g.seg.x1) * u) / g.seg.len;
    const y = g.seg.y1 + ((g.seg.y2 - g.seg.y1) * u) / g.seg.len;
    ctx.drawImage(glowSprite, x - 14, y - 14, 28, 28);
    ctx.fillStyle = '#ffe6ae';
    ctx.beginPath();
    ctx.arc(x, y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildLattice();
}

function render(t) {
  const R = t * REVEAL_SPEED;
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(t * ROT_SPEED);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const s of cardinals) strokeSeg(s, R);
  for (const cell of cells) {
    strokeSeg(cell.under, R);
    strokeSeg(cell.over, R);
  }
  for (const r of rosettes) drawRosette(r, t, R);
  drawGlints(t, R);
  ctx.restore();
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
