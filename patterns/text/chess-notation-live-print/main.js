import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const NS = 'http://www.w3.org/2000/svg';
const SCRUB = 0.58;
const SQ = 64; // 8 * 64 = 512 inside viewBox (-24 -24 560 560)

// Exact verified 17-move Opera Game (Morphy vs Brunswick & Isouard, 1858)
// Every entry: [from, to, sanText, pieceType, side, extra]
const MOVES = [
  { from: 'e2', to: 'e4', san: 'e4', fig: null, side: 'w' },
  { from: 'e7', to: 'e5', san: 'e5', fig: null, side: 'b' },
  { from: 'g1', to: 'f3', san: 'f3', fig: 'n', side: 'w' },
  { from: 'd7', to: 'd6', san: 'd6', fig: null, side: 'b' },
  { from: 'd2', to: 'd4', san: 'd4', fig: null, side: 'w' },
  { from: 'c8', to: 'g4', san: 'g4', fig: 'b', side: 'b' },
  { from: 'd4', to: 'e5', san: 'dxe5', fig: null, side: 'w', capture: true },
  { from: 'g4', to: 'f3', san: 'xf3', fig: 'b', side: 'b', capture: true },
  { from: 'd1', to: 'f3', san: 'xf3', fig: 'q', side: 'w', capture: true },
  { from: 'd6', to: 'e5', san: 'dxe5', fig: null, side: 'b', capture: true },
  { from: 'f1', to: 'c4', san: 'c4', fig: 'b', side: 'w' },
  { from: 'g8', to: 'f6', san: 'f6', fig: 'n', side: 'b' },
  { from: 'f3', to: 'b3', san: 'b3', fig: 'q', side: 'w' },
  { from: 'd8', to: 'e7', san: 'e7', fig: 'q', side: 'b' },
  { from: 'b1', to: 'c3', san: 'c3', fig: 'n', side: 'w' },
  { from: 'c7', to: 'c6', san: 'c6', fig: null, side: 'b' },
  { from: 'c1', to: 'g5', san: 'g5', fig: 'b', side: 'w' },
  { from: 'b7', to: 'b5', san: 'b5', fig: null, side: 'b' },
  { from: 'c3', to: 'b5', san: 'xb5', fig: 'n', side: 'w', capture: true },
  { from: 'c6', to: 'b5', san: 'cxb5', fig: null, side: 'b', capture: true },
  { from: 'c4', to: 'b5', san: 'xb5+', fig: 'b', side: 'w', capture: true, check: true },
  { from: 'b8', to: 'd7', san: 'bd7', fig: 'n', side: 'b' },
  { from: 'e1', to: 'c1', san: 'O-O-O', fig: null, side: 'w', castle: { from: 'a1', to: 'd1' } },
  { from: 'a8', to: 'd8', san: 'd8', fig: 'r', side: 'b' },
  { from: 'd1', to: 'd7', san: 'xd7', fig: 'r', side: 'w', capture: true },
  { from: 'd8', to: 'd7', san: 'xd7', fig: 'r', side: 'b', capture: true },
  { from: 'h1', to: 'd1', san: 'd1', fig: 'r', side: 'w' },
  { from: 'e7', to: 'e6', san: 'e6', fig: 'q', side: 'b' },
  { from: 'b5', to: 'd7', san: 'xd7+', fig: 'b', side: 'w', capture: true, check: true },
  { from: 'f6', to: 'd7', san: 'xd7', fig: 'n', side: 'b', capture: true },
  { from: 'b3', to: 'b8', san: 'b8+', fig: 'q', side: 'w', check: true },
  { from: 'd7', to: 'b8', san: 'xb8', fig: 'n', side: 'b', capture: true },
  { from: 'd1', to: 'd8', san: 'd8#', fig: 'r', side: 'w', mate: true },
];

const PLY_COUNT = MOVES.length; // 33

// High-craft Staunton SVG piece inner geometry (viewBox 0 0 45 45)
const PIECE_PATHS = {
  k: `
    <path d="M22.5 11.63V6M20 8h5" stroke-linecap="round"/>
    <path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5"/>
    <path d="M12.5 37c5.5 3.5 14.5 3.5 20 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-2.5-7.5-12-10.5-16-4-3 6 6 10.5 6 10.5v7"/>
    <path d="M12.5 30c5.5-3 14.5-3 20 0M12.5 33.5c5.5-3 14.5-3 20 0M12.5 37c5.5-3 14.5-3 20 0" fill="none" stroke-width="1.3"/>
  `,
  q: `
    <path d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z"/>
    <path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z"/>
    <path d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0" fill="none" stroke-width="1.3"/>
    <circle cx="6" cy="12" r="2"/><circle cx="14" cy="9" r="2"/><circle cx="22.5" cy="8" r="2"/>
    <circle cx="31" cy="9" r="2"/><circle cx="39" cy="12" r="2"/>
  `,
  r: `
    <path d="M9 39h27v-3H9v3zM12.5 32l1.5-2.5h17l1.5 2.5h-20zM12 36v-4h21v4H12z"/>
    <path d="M14 29.5v-13h17v13H14z"/>
    <path d="M14 16.5L11 14h23l-3 2.5H14zM11 14V9h4v2h5V9h5v2h5V9h4v5H11z"/>
  `,
  b: `
    <path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.35.49-2.32.47-3-.5 1.35-1.94 3-2 3-2z"/>
    <path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/>
    <circle cx="22.5" cy="8" r="2.5"/>
    <path d="M17.5 26h10M15 30h15M22.5 15.5v5M20 18h5" fill="none" stroke-width="1.35" stroke-linecap="round"/>
  `,
  n: `
    <path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21"/>
    <path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.04-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.99-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.99 2.5-3c1 0 1 3 1 3"/>
    <circle cx="15" cy="14.5" r="0.8" fill="currentColor"/>
  `,
  p: `
    <path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z"/>
  `,
};

function makeEl(tag, attrs = {}, parent = null) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  if (parent) parent.appendChild(n);
  return n;
}

function sqToXY(sq) {
  const col = sq.charCodeAt(0) - 97;
  const row = 8 - parseInt(sq[1], 10);
  return { x: col * SQ, y: row * SQ, col, row };
}

// Build initial piece roster
function createInitialPieces() {
  const list = [];
  const back = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  files.forEach((f, i) => {
    list.push({ id: `w_${back[i]}_${f}`, type: back[i], side: 'w', startSq: `${f}1` });
    list.push({ id: `w_p_${f}`, type: 'p', side: 'w', startSq: `${f}2` });
    list.push({ id: `b_${back[i]}_${f}`, type: back[i], side: 'b', startSq: `${f}8` });
    list.push({ id: `b_p_${f}`, type: 'p', side: 'b', startSq: `${f}7` });
  });
  return list;
}

// Precompute exact board snapshot after each ply (0..33)
const PIECES = createInitialPieces();
const SNAPSHOTS = [];

function buildSnapshots() {
  const pos = new Map();
  PIECES.forEach((p) => pos.set(p.id, { sq: p.startSq, alive: true }));

  const cloneState = (meta = {}) => {
    const out = {};
    for (const [id, st] of pos.entries()) out[id] = { sq: st.sq, alive: st.alive };
    return { positions: out, ...meta };
  };

  const findBySq = (sq) => {
    for (const [id, st] of pos.entries()) {
      if (st.alive && st.sq === sq) return id;
    }
    return null;
  };

  SNAPSHOTS.push(cloneState({ capW: [], capB: [], last: null, mate: false, check: false }));
  const capW = []; // captured black pieces (shown in White tray)
  const capB = []; // captured white pieces (shown in Black tray)

  MOVES.forEach((m) => {
    const moverId = findBySq(m.from);
    const victimId = findBySq(m.to);
    if (victimId) {
      const vp = PIECES.find((x) => x.id === victimId);
      pos.set(victimId, { sq: m.to, alive: false });
      if (vp.side === 'b') capW.push(vp.type);
      else capB.push(vp.type);
    }
    pos.set(moverId, { sq: m.to, alive: true });
    if (m.castle) {
      const rookId = findBySq(m.castle.from);
      if (rookId) pos.set(rookId, { sq: m.castle.to, alive: true });
    }
    SNAPSHOTS.push(
      cloneState({
        moverId,
        capW: [...capW],
        capB: [...capB],
        last: { from: m.from, to: m.to },
        mate: Boolean(m.mate),
        check: Boolean(m.check),
        castle: m.castle || null,
      })
    );
  });
}

buildSnapshots();

// Mini figurine SVG string for scoresheet & captured trays
function figSVG(type, side = 'b', cls = 'fig-icon', onDark = false) {
  const fill = side === 'w' ? '#fbf6eb' : '#23201c';
  const stroke = side === 'w' ? '#1f1b18' : onDark ? '#dfd3bc' : '#0f0d0b';
  const sw = side === 'w' ? 1.85 : onDark ? 2.1 : 1.25;
  return `<svg class="${cls}" viewBox="0 0 45 45" aria-hidden="true"><g fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round">${PIECE_PATHS[type]}</g></svg>`;
}

// Build Board SVG layers
const boardSvg = document.getElementById('board-svg');
const sqLayer = makeEl('g', {}, boardSvg);
const hlLayer = makeEl('g', {}, boardSvg);
const arrowLayer = makeEl('g', {}, boardSvg);
const coordLayer = makeEl('g', {}, boardSvg);
const pieceLayer = makeEl('g', {}, boardSvg);

// Squares
for (let r = 0; r < 8; r++) {
  for (let c = 0; c < 8; c++) {
    const light = (r + c) % 2 === 0;
    makeEl('rect', {
      x: c * SQ,
      y: r * SQ,
      width: SQ,
      height: SQ,
      fill: light ? '#efe6d3' : '#486452',
    }, sqLayer);
  }
}

// Beveled border around squares
makeEl('rect', { x: 0, y: 0, width: 512, height: 512, fill: 'none', stroke: '#23180f', 'stroke-width': 2 }, sqLayer);

// Board Coordinates a-h, 1-8
const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
for (let i = 0; i < 8; i++) {
  const ft = makeEl('text', {
    x: i * SQ + SQ / 2,
    y: 528,
    'text-anchor': 'middle',
    'font-family': 'var(--wide)',
    'font-size': 11,
    'font-weight': 600,
    fill: '#d9ccb2',
  }, coordLayer);
  ft.textContent = files[i];

  const rt = makeEl('text', {
    x: -13,
    y: i * SQ + SQ / 2 + 4,
    'text-anchor': 'middle',
    'font-family': 'var(--wide)',
    'font-size': 11,
    'font-weight': 600,
    fill: '#d9ccb2',
  }, coordLayer);
  rt.textContent = String(8 - i);
}

// Highlight rectangles for last move & checkmate king
const hlFrom = makeEl('rect', { width: SQ, height: SQ, fill: '#d69e36', opacity: 0 }, hlLayer);
const hlTo = makeEl('rect', { width: SQ, height: SQ, fill: '#d69e36', opacity: 0 }, hlLayer);
const checkRing = makeEl('circle', { r: 27, fill: '#c63529', 'fill-opacity': 0.36, stroke: '#e54f43', 'stroke-width': 3, opacity: 0 }, hlLayer);

// Subtle golden mating battery line for 17. Rd8# (Bg5 -> d8)
const mateBattery = makeEl('g', { opacity: 0 }, arrowLayer);
const g5 = sqToXY('g5');
const d8 = sqToXY('d8');
const e8 = sqToXY('e8');
makeEl('line', {
  x1: g5.x + 32,
  y1: g5.y + 32,
  x2: d8.x + 32,
  y2: d8.y + 32,
  stroke: '#e8b64c',
  'stroke-width': 3.5,
  'stroke-dasharray': '7 5',
  'stroke-linecap': 'round',
}, mateBattery);
makeEl('line', {
  x1: d8.x + 32,
  y1: d8.y + 32,
  x2: e8.x + 32,
  y2: e8.y + 32,
  stroke: '#e54f43',
  'stroke-width': 4,
  'stroke-linecap': 'round',
}, mateBattery);

// Create SVG piece nodes once
const pieceEls = new Map();
PIECES.forEach((p) => {
  const g = makeEl('g', { 'data-id': p.id }, pieceLayer);
  const shadow = makeEl('ellipse', { cx: 32, cy: 52, rx: 18, ry: 5.5, fill: '#000', opacity: 0.24 }, g);
  const inner = makeEl('g', {
    transform: 'translate(3, 1) scale(1.29)',
    fill: p.side === 'w' ? '#fbf6eb' : '#23201c',
    stroke: p.side === 'w' ? '#1c1814' : '#d6cab4',
    'stroke-width': p.side === 'w' ? 1.55 : 1.05,
    'stroke-linejoin': 'round',
  }, g);
  inner.innerHTML = PIECE_PATHS[p.type];
  pieceEls.set(p.id, { g, shadow, inner, side: p.side, type: p.type });
});

// Build Scoresheet 17 blank ruled rows
const rowsContainer = document.getElementById('moves-rows');
const rowNodes = [];
for (let i = 0; i < 17; i++) {
  const row = document.createElement('div');
  row.className = 'move-row';
  const num = document.createElement('span');
  num.className = 'move-num';
  num.textContent = `${i + 1}.`;
  const wCell = document.createElement('div');
  wCell.className = 'move-cell';
  const bCell = document.createElement('div');
  bCell.className = 'move-cell';
  row.append(num, wCell, bCell);
  rowsContainer.appendChild(row);
  rowNodes.push({ row, wCell, bCell });
}

const clockReadout = document.getElementById('clock-readout');
const clockState = document.getElementById('clock-state');
const clockDot = document.getElementById('clock-dot');
const syncFill = document.getElementById('sync-fill');
const capWhiteEl = document.getElementById('captured-by-white');
const capBlackEl = document.getElementById('captured-by-black');
const resultVal = document.getElementById('result-val');
const mateStamp = document.getElementById('mate-stamp');
const sheetSig = document.getElementById('sheet-sig');

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

let lastTrayKey = '';

function render(progress) {
  const p = Math.max(0, Math.min(1, progress));
  const exactPly = p * PLY_COUNT;
  const completed = Math.floor(exactPly);
  const frac = exactPly - completed;
  const activeIdx = Math.min(PLY_COUNT - 1, completed);
  const snapPrev = SNAPSHOTS[completed];
  const snapNext = SNAPSHOTS[Math.min(PLY_COUNT, completed + 1)];

  // Shared clock rail & header readout
  syncFill.style.width = `${(p * 100).toFixed(1)}%`;
  const shownPly = p >= 0.995 ? PLY_COUNT : completed;
  clockReadout.textContent = `PLY ${String(shownPly).padStart(2, '0')} / ${PLY_COUNT}`;
  if (p >= 0.99) {
    clockState.textContent = 'CHECKMATE';
    clockState.classList.add('mate');
    clockDot.classList.add('mate');
  } else if (p <= 0.001) {
    clockState.textContent = 'READY';
    clockState.classList.remove('mate');
    clockDot.classList.remove('mate');
  } else {
    clockState.textContent = 'LIVE';
    clockState.classList.remove('mate');
    clockDot.classList.remove('mate');
  }

  // Last move highlights
  const refSnap = frac > 0.12 && completed < PLY_COUNT ? snapNext : snapPrev;
  if (refSnap.last) {
    const f = sqToXY(refSnap.last.from);
    const t = sqToXY(refSnap.last.to);
    hlFrom.setAttribute('x', f.x);
    hlFrom.setAttribute('y', f.y);
    hlFrom.setAttribute('opacity', '0.32');
    hlTo.setAttribute('x', t.x);
    hlTo.setAttribute('y', t.y);
    hlTo.setAttribute('opacity', refSnap.mate ? '0.5' : '0.42');
  } else {
    hlFrom.setAttribute('opacity', '0');
    hlTo.setAttribute('opacity', '0');
  }

  // Check/Checkmate king halo & battery line
  if (p >= 0.97) {
    const mateT = Math.min(1, (p - 0.97) / 0.03);
    checkRing.setAttribute('cx', e8.x + 32);
    checkRing.setAttribute('cy', e8.y + 32);
    checkRing.setAttribute('opacity', mateT.toFixed(2));
    mateBattery.setAttribute('opacity', (mateT * 0.92).toFixed(2));
  } else {
    checkRing.setAttribute('opacity', '0');
    mateBattery.setAttribute('opacity', '0');
  }

  // Animate pieces directly from the exact same ply clock
  const moveEase = easeInOutCubic(Math.min(1, frac * 1.15));
  PIECES.forEach((piece) => {
    const pe = pieceEls.get(piece.id);
    const stPrev = snapPrev.positions[piece.id];
    const stNext = snapNext.positions[piece.id];
    if (!stPrev.alive && !stNext.alive) {
      pe.g.setAttribute('opacity', '0');
      return;
    }

    if (stPrev.alive && !stNext.alive) {
      // Piece being captured fades cleanly as mover arrives
      const xy = sqToXY(stPrev.sq);
      pe.g.setAttribute('transform', `translate(${xy.x}, ${xy.y})`);
      pe.g.setAttribute('opacity', (1 - moveEase).toFixed(2));
      return;
    }

    const fromXY = sqToXY(stPrev.sq);
    const toXY = sqToXY(stNext.sq);
    const moving = completed < PLY_COUNT && (stPrev.sq !== stNext.sq);
    const x = moving ? fromXY.x + (toXY.x - fromXY.x) * moveEase : toXY.x;
    const y = moving ? fromXY.y + (toXY.y - fromXY.y) * moveEase : toXY.y;
    const lift = moving ? Math.sin(moveEase * Math.PI) * 9 : 0;

    pe.g.setAttribute('opacity', '1');
    pe.g.setAttribute('transform', `translate(${x.toFixed(2)}, ${(y - lift).toFixed(2)})`);
    pe.shadow.setAttribute('cy', (52 + lift * 0.85).toFixed(1));
    pe.shadow.setAttribute('opacity', (moving ? 0.16 : 0.24).toFixed(2));

    // Keep moving piece visually on top
    if (moving && pe.g.parentNode.lastChild !== pe.g) {
      pe.g.parentNode.appendChild(pe.g);
    }
  });

  // Update captured piece trays only when changed
  const trayKey = `${snapPrev.capW.join('')}|${snapPrev.capB.join('')}`;
  if (trayKey !== lastTrayKey) {
    lastTrayKey = trayKey;
    capWhiteEl.innerHTML = snapPrev.capW.map((t) => figSVG(t, 'b', '', true)).join('');
    capBlackEl.innerHTML = snapPrev.capB.map((t) => figSVG(t, 'w', '', true)).join('');
  }

  // Update printed scoresheet locked to exact same ply clock
  rowNodes.forEach(({ row, wCell, bCell }, rowIdx) => {
    const wPly = rowIdx * 2;
    const bPly = rowIdx * 2 + 1;

    const isActiveRow =
      (p > 0 && p < 1 && Math.floor(activeIdx / 2) === rowIdx) ||
      (p === 0 && rowIdx === 0);
    const isMateRow = p >= 0.99 && rowIdx === 16;

    row.classList.toggle('active-row', isActiveRow);
    row.classList.toggle('mate-row', isMateRow);

    renderCell(wCell, wPly, completed, frac, p);
    if (bPly < PLY_COUNT) {
      renderCell(bCell, bPly, completed, frac, p);
    } else {
      bCell.innerHTML = p >= 0.99 ? '<span style="color:#9f2d22;font-weight:700;letter-spacing:0.08em">1–0</span>' : '';
    }
  });

  // Footer result stamp
  if (p >= 0.985) {
    const stampT = Math.min(1, (p - 0.985) / 0.015);
    resultVal.textContent = '1 – 0';
    resultVal.style.color = '#9f2d22';
    mateStamp.style.opacity = stampT.toFixed(2);
    mateStamp.style.transform = `rotate(-3deg) scale(${(1.22 - 0.22 * stampT).toFixed(3)})`;
    sheetSig.textContent = 'Mated on d8 · 17 moves';
  } else {
    resultVal.textContent = '—';
    resultVal.style.color = '#1e1a16';
    mateStamp.style.opacity = '0';
    sheetSig.textContent = 'Figurine Algebraic';
  }
}

function renderCell(cell, plyIdx, completed, frac, p) {
  const m = MOVES[plyIdx];
  cell.classList.remove('current', 'mate-cell');

  if (plyIdx < completed) {
    const fig = m.fig ? figSVG(m.fig, 'b') : '';
    cell.innerHTML = `${fig}<span>${m.san}</span>`;
    if (m.mate) cell.classList.add('mate-cell');
  } else if (plyIdx === completed && p < 1) {
    if (p <= 0.001 && plyIdx === 0) {
      cell.innerHTML = '<span class="caret"></span>';
      cell.classList.add('current');
      return;
    }
    const chars = Math.max(0, Math.ceil(frac * m.san.length));
    const partial = m.san.slice(0, chars);
    const fig = m.fig && frac > 0.08 ? figSVG(m.fig, 'b') : '';
    cell.innerHTML = `${fig}<span>${partial}</span><span class="caret"></span>`;
    cell.classList.add('current');
    if (m.mate && frac > 0.6) cell.classList.add('mate-cell');
  } else if (plyIdx === PLY_COUNT - 1 && p >= 1) {
    const fig = m.fig ? figSVG(m.fig, 'b') : '';
    cell.innerHTML = `${fig}<span>${m.san}</span>`;
    cell.classList.add('mate-cell');
  } else {
    cell.innerHTML = '';
  }
}

render(0);

const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

gsap.to(proxy, {
  p: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: prefersReduced ? true : SCRUB,
  },
  onUpdate: () => render(proxy.p),
});

window.addEventListener('resize', () => ScrollTrigger.refresh());
