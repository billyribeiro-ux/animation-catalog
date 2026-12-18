/**
 * A famous game replayed under scroll: Morphy's Opera Game, 1858. Scroll progress is the
 * clock for 33 half-moves. Each move owns a window of the scroll track; inside its window
 * the piece glides square to square and then the position holds, so any stop lands on a
 * settled, legal position. Captured pieces line the walnut rim, the notation column scrolls
 * with the play, a red arrow marks the current move, check flashes the king's square and
 * mate seals the final frame with the 1-0 result.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SETTLE = 0.62; // share of each move's window spent gliding; the rest holds position
const ARROW_INSET = 26; // viewBox units trimmed from each end of the red arrow
// ---------------------------------------------------------------------------------------------

// Morphy vs Duke of Brunswick & Count Isouard, Paris 1858.
const MOVES = [
  { san: 'e4', from: 'e2', to: 'e4' },
  { san: 'e5', from: 'e7', to: 'e5' },
  { san: 'Nf3', from: 'g1', to: 'f3' },
  { san: 'd6', from: 'd7', to: 'd6' },
  { san: 'd4', from: 'd2', to: 'd4' },
  { san: 'Bg4', from: 'c8', to: 'g4' },
  { san: 'dxe5', from: 'd4', to: 'e5', cap: true },
  { san: 'Bxf3', from: 'g4', to: 'f3', cap: true },
  { san: 'Qxf3', from: 'd1', to: 'f3', cap: true },
  { san: 'dxe5', from: 'd6', to: 'e5', cap: true },
  { san: 'Bc4', from: 'f1', to: 'c4' },
  { san: 'Nf6', from: 'g8', to: 'f6' },
  { san: 'Qb3', from: 'f3', to: 'b3' },
  { san: 'Qe7', from: 'd8', to: 'e7' },
  { san: 'Nc3', from: 'b1', to: 'c3' },
  { san: 'c6', from: 'c7', to: 'c6' },
  { san: 'Bg5', from: 'c1', to: 'g5' },
  { san: 'b5', from: 'b7', to: 'b5' },
  { san: 'Nxb5', from: 'c3', to: 'b5', cap: true },
  { san: 'cxb5', from: 'c6', to: 'b5', cap: true },
  { san: 'Bxb5+', from: 'c4', to: 'b5', cap: true, check: 'e8' },
  { san: 'Nbd7', from: 'b8', to: 'd7' },
  { san: '0-0-0', from: 'e1', to: 'c1', castle: true },
  { san: 'Rd8', from: 'a8', to: 'd8' },
  { san: 'Rxd7', from: 'd1', to: 'd7', cap: true },
  { san: 'Rxd7', from: 'd8', to: 'd7', cap: true },
  { san: 'Rd1', from: 'h1', to: 'd1' },
  { san: 'Qe6', from: 'e7', to: 'e6' },
  { san: 'Bxd7+', from: 'b5', to: 'd7', cap: true, check: 'e8' },
  { san: 'Nxd7', from: 'f6', to: 'd7', cap: true },
  { san: 'Qb8+', from: 'b3', to: 'b8', check: 'e8' },
  { san: 'Nxb8', from: 'd7', to: 'b8', cap: true },
  { san: 'Rd8#', from: 'd1', to: 'd8', check: 'e8', mate: true },
];
const TOTAL = MOVES.length;

// Stylised flat pieces, drawn in a 100x100 box above a shared base.
const GLYPH = {
  r: '<path d="M28 20h10v9h8v-9h8v9h8v-9h10v18h-6v30h6v10H22v-10h6V38h-6z"/>',
  n: '<path d="M30 78v-8c0-16 6-28 16-34l-8-14 12-8 6 10c18 2 28 16 28 32v22z"/><circle class="dot" cx="56" cy="34" r="3.4"/>',
  b: '<circle cx="50" cy="17" r="6"/><path d="M50 26c14 8 20 20 20 30 0 10-9 16-20 16s-20-6-20-16c0-10 6-22 20-30z"/><path class="ln" d="M44 40l14 14"/>',
  q: '<path d="M28 42l6-22 10 13 6-19 6 19 10-13 6 22z"/><circle cx="34" cy="18" r="4"/><circle cx="50" cy="10" r="4"/><circle cx="66" cy="18" r="4"/><path d="M32 46h36l7 26c-15 6-35 6-50 0z"/>',
  k: '<path d="M46 6h8v9h9v8h-9v9h-8v-9h-9v-8h9z"/><path d="M30 42c0-10 8-17 20-17s20 7 20 17l7 26c-15 6-35 6-50 0z"/>',
  p: '<circle cx="50" cy="32" r="13"/><path d="M41 42h18l7 28c-10 4-22 4-32 0z"/>',
};
const BASE = '<path d="M26 76h48a6 6 0 0 1 6 6v6H20v-6a6 6 0 0 1 6-6z"/>';

const frame = document.querySelector('[data-frame]');
const grid = document.querySelector('[data-grid]');
const labels = document.querySelector('[data-labels]');
const colEl = document.querySelector('[data-col]');
const mvnum = document.querySelector('[data-mvnum]');
const mvsan = document.querySelector('[data-mvsan]');
const resEl = document.querySelector('[data-res]');
const flash = document.getElementById('flash');
const arrowG = document.getElementById('arrow');
const arline = document.getElementById('arline');
const arhead = document.getElementById('arhead');

const BACK = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
const FILES = 'abcdefgh';
const pieces = [];
const occ = new Map();
const capTop = []; // white pieces captured by black, lined on the top rim
const capBottom = []; // black pieces captured by white, on the bottom rim
let SQ = 40;
let GX = 0;
let GY = 0;
let FH = 1;
let lastP = 0;

for (let f = 0; f < 8; f++) {
  const add = (side, type, square) => {
    const el = document.createElement('div');
    el.className = `piece ${side}`;
    el.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true">${GLYPH[type]}${BASE}</svg>`;
    frame.appendChild(el);
    pieces.push({ el, side, start: square, alive: true, slot: -1, rx: 0, ry: 0 });
    occ.set(square, pieces[pieces.length - 1]);
  };
  add('b', BACK[f], FILES[f] + '8');
  add('b', 'p', FILES[f] + '7');
  add('w', 'p', FILES[f] + '2');
  add('w', BACK[f], FILES[f] + '1');
}

function centerOf(square) {
  const col = FILES.indexOf(square[0]);
  const row = 8 - Number(square[1]);
  return { x: GX + (col + 0.5) * SQ, y: GY + (row + 0.5) * SQ };
}
function uCenter(square) {
  const col = FILES.indexOf(square[0]);
  const row = 8 - Number(square[1]);
  return { x: (col + 0.5) * 100, y: (row + 0.5) * 100 };
}
const slotPos = (index, bottom) => ({
  x: GX + SQ * (0.8 + index * 0.9),
  y: bottom ? GY + 8 * SQ + 20 : 26,
});

// Notation rows: one per full move, two cells each.
const rows = [];
const cells = [];
for (let i = 0; i < TOTAL; i += 2) {
  const row = document.createElement('div');
  row.className = 'row';
  const no = document.createElement('span');
  no.className = 'no';
  no.textContent = `${i / 2 + 1}.`;
  row.appendChild(no);
  for (const j of [i, i + 1]) {
    const cell = document.createElement('span');
    if (MOVES[j]) {
      cell.textContent = MOVES[j].san;
      cells[j] = cell;
    }
    row.appendChild(cell);
  }
  colEl.appendChild(row);
  rows.push(row);
}

function makeLabels() {
  labels.innerHTML = '';
  for (let f = 0; f < 8; f++) {
    const s = document.createElement('span');
    s.className = 'coord';
    s.textContent = FILES[f];
    s.style.left = `${GX + (f + 0.5) * SQ - 4}px`;
    s.style.top = `${FH - 14}px`;
    labels.appendChild(s);
  }
  for (let r = 0; r < 8; r++) {
    const s = document.createElement('span');
    s.className = 'coord';
    s.textContent = String(8 - r);
    s.style.left = '14px';
    s.style.top = `${GY + (r + 0.5) * SQ - 5}px`;
    labels.appendChild(s);
  }
}

function layout() {
  SQ = grid.clientWidth / 8;
  GX = grid.offsetLeft;
  GY = grid.offsetTop;
  FH = frame.clientHeight;
  const box = SQ * 0.74;
  for (const pc of pieces) {
    pc.el.style.width = `${box}px`;
    pc.el.style.height = `${box}px`;
  }
  makeLabels();
}

const ease = (u) => u * u * (3 - 2 * u);
const clamp01 = (v) => Math.min(1, Math.max(0, v));

function applyMove(m, eased) {
  const mover = occ.get(m.from);
  if (!mover) return;
  if (m.cap) {
    const victim = occ.get(m.to);
    if (victim) {
      victim.alive = false;
      const whiteTook = mover.side === 'w';
      const list = whiteTook ? capBottom : capTop;
      victim.slot = list.length;
      list.push(victim);
      occ.delete(m.to);
      const from = centerOf(m.to);
      const to = slotPos(victim.slot, whiteTook);
      const ve = clamp01((eased - 0.45) / 0.55);
      victim.rx = from.x + (to.x - from.x) * ve;
      victim.ry = from.y + (to.y - from.y) * ve;
    }
  }
  occ.delete(m.from);
  occ.set(m.to, mover);
  const a = centerOf(m.from);
  const b = centerOf(m.to);
  mover.rx = a.x + (b.x - a.x) * eased;
  mover.ry = a.y + (b.y - a.y) * eased;
  if (m.castle) {
    const rook = occ.get('a1');
    const ra = centerOf('a1');
    const rb = centerOf('d1');
    rook.rx = ra.x + (rb.x - ra.x) * eased;
    rook.ry = ra.y + (rb.y - ra.y) * eased;
    occ.delete('a1');
    occ.set('d1', rook);
  }
}

function place(pc) {
  const k = pc.alive ? 1 : 0.5;
  const box = SQ * 0.74;
  pc.el.style.transform = `translate3d(${pc.rx - box / 2}px, ${pc.ry - box / 2}px, 0) scale(${k})`;
  pc.el.style.zIndex = pc.alive ? '2' : '1';
}

function setArrow(m) {
  const a = uCenter(m.from);
  const b = uCenter(m.to);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  arline.setAttribute('x1', a.x + ux * ARROW_INSET);
  arline.setAttribute('y1', a.y + uy * ARROW_INSET);
  arline.setAttribute('x2', b.x - ux * (ARROW_INSET + 18));
  arline.setAttribute('y2', b.y - uy * (ARROW_INSET + 18));
  const hx = b.x - ux * ARROW_INSET;
  const hy = b.y - uy * ARROW_INSET;
  const px = -uy * 20;
  const py = ux * 20;
  arhead.setAttribute('d', `M ${hx + px} ${hy + py} L ${b.x} ${b.y} L ${hx - px} ${hy - py} Z`);
  arrowG.setAttribute('opacity', '1');
}

function render(p) {
  lastP = p;
  const plyFloat = Math.min(p * TOTAL, TOTAL);
  const full = Math.floor(plyFloat + 1e-9);
  const local = plyFloat - full;
  occ.clear();
  capTop.length = 0;
  capBottom.length = 0;
  for (const pc of pieces) {
    pc.alive = true;
    pc.slot = -1;
    const c = centerOf(pc.start);
    pc.rx = c.x;
    pc.ry = c.y;
    occ.set(pc.start, pc);
  }
  for (let i = 0; i < full; i++) applyMove(MOVES[i], 1);
  const cur = full < TOTAL ? MOVES[full] : null;
  const eased = cur ? ease(clamp01(local / SETTLE)) : 1;
  if (cur) applyMove(cur, eased);
  for (const pc of pieces) place(pc);

  setArrow(cur || MOVES[TOTAL - 1]);

  const checking = cur && cur.check ? cur : full > 0 ? MOVES[full - 1] : null;
  if (checking && checking.check) {
    const u = uCenter(checking.check);
    flash.setAttribute('x', u.x - 50);
    flash.setAttribute('y', u.y - 50);
    flash.setAttribute('fill-opacity', checking.mate ? '0.62' : '0.38');
    flash.setAttribute('visibility', 'visible');
  } else {
    flash.setAttribute('visibility', 'hidden');
  }

  resEl.classList.toggle('on', full >= TOTAL);

  const shown = cur ? full : TOTAL - 1;
  cells.forEach((cell, i) => cell.classList.toggle('cur', i === shown));
  const rowIdx = Math.floor(shown / 2);
  const offset = Math.max(0, Math.min(rows.length - 8, rowIdx - 2)) * 36;
  colEl.style.transform = `translate3d(0, ${-offset}px, 0)`;
  mvnum.textContent = `${Math.floor(shown / 2) + 1}.`;
  mvsan.textContent = MOVES[shown].san;
}

layout();
render(0);
ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    render(self.progress);
  },
});
window.addEventListener('resize', () => {
  layout();
  render(lastP);
});
