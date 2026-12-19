/**
 * Reversi flank flip. Clicking the board sets a stone that falls from above into the nearest
 * legal cell, shadow beneath it, and lands in a gold ring; the whole run it brackets turns
 * over together as one wave of edge-on stones. The score chips follow the drawn stones, and
 * a rival then answers — dropping into a corner and marching its long run over along the top
 * row while the board frame, the chips and the headline's accent wash ivory as the tide
 * turns. All motion is keyed to one clock, so the wave, the counts and the rival's answer
 * stay in step at any frame rate.
 */

// --- Tunables ---------------------------------------------------------------------------------
const START_GRID = [
  '.XXXXXXO',
  '.X..X...',
  '..O.O...',
  '...OX...',
  '...X.OOX',
  '...OX...',
  '..O.X...',
  '........',
];
const DROP_T = 1.25; // seconds the player's stone hangs and falls into its cell
const FLIP_LEAD = 0.5; // seconds into the drop when the bracketed line starts turning
const FLIP_T = 1.25; // seconds one stone takes to turn over
const FLIP_STAGGER = 0.04; // seconds between stones, small enough that the whole line turns as one
const RIVAL_DELAY = 0.18; // seconds between the player's wave and the rival's answer
const RIVAL_LEAD = 0.03; // extra beat before the rival's stone appears
const RIVAL_DROP_T = 0.32; // seconds the rival's stone takes to drop into the corner
const RIVAL_FLIP_LEAD = 0.02; // seconds into the rival's drop when its wave starts
const RIVAL_FLIP_T = 1.15; // seconds one rival stone takes to turn over
const RIVAL_FLIP_STAGGER = 0.055; // seconds between stones of the rival's marching wave

const PLAYER_OPTS = { dropT: DROP_T, flipLead: FLIP_LEAD, flipT: FLIP_T, stagger: FLIP_STAGGER, height: 1.3 };
const RIVAL_OPTS = { dropT: RIVAL_DROP_T, flipLead: RIVAL_FLIP_LEAD, flipT: RIVAL_FLIP_T, stagger: RIVAL_FLIP_STAGGER, height: 0.55 };
// ---------------------------------------------------------------------------------------------

const N = 8;
const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
const idx = (c, r) => r * N + c;
const colOf = i => i % N;
const rowOf = i => (i / N) | 0;
const other = p => (p === 'X' ? 'O' : 'X');
const isCorner = i => (colOf(i) === 0 || colOf(i) === N - 1) && (rowOf(i) === 0 || rowOf(i) === N - 1);
const ramp = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));

const wrapEl = document.querySelector('[data-board-wrap]');
const canvas = document.querySelector('[data-board]');
const ctx = canvas.getContext('2d');
const elBlack = document.querySelector('[data-black]');
const elIvory = document.querySelector('[data-ivory]');
const elStatus = document.querySelector('[data-status]');

let grid = START_GRID.join('').split('');
const anims = new Map(); // cell -> { kind: 'drop' | 'flip', to, t0, dropT/flipT, height }
let seq = null; // { playerEnd, rivalT0, rivalEnd }
let clock0 = null;
let ghost = null;
const now = () => (clock0 === null ? 0 : performance.now() / 1000 - clock0);

function legalMoves(g, player) {
  const opp = other(player);
  const moves = [];
  for (let i = 0; i < N * N; i++) {
    if (g[i] !== '.') continue;
    const flips = [];
    const c = colOf(i);
    const r = rowOf(i);
    for (const [dc, dr] of DIRS) {
      let cc = c + dc;
      let rr = r + dr;
      const run = [];
      while (cc >= 0 && cc < N && rr >= 0 && rr < N && g[idx(cc, rr)] === opp) {
        run.push(idx(cc, rr));
        cc += dc;
        rr += dr;
      }
      if (run.length && cc >= 0 && cc < N && rr >= 0 && rr < N && g[idx(cc, rr)] === player) {
        flips.push(...run);
      }
    }
    if (flips.length) moves.push({ cell: i, flips });
  }
  return moves;
}

function bestRivalMove(g) {
  let best = null;
  let bestScore = -1;
  for (const m of legalMoves(g, 'O')) {
    const corner = isCorner(m.cell) ? 100 : 0;
    const score = corner + m.flips.length;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

function nearestMove(moves, px, py) {
  let best = null;
  let bd = Infinity;
  for (const m of moves) {
    const p = center(m.cell);
    const d = Math.hypot(p.x - px, p.y - py) - m.flips.length * 0.01;
    if (d < bd) {
      bd = d;
      best = m;
    }
  }
  return best;
}

function commitMove(player, cell, flips, t0, o) {
  grid[cell] = player;
  const ordered = flips
    .map(f => ({ f, d: Math.max(Math.abs(colOf(f) - colOf(cell)), Math.abs(rowOf(f) - rowOf(cell))) }))
    .sort((a, b) => a.d - b.d)
    .map(o => o.f);
  anims.set(cell, { kind: 'drop', to: player, t0, dropT: o.dropT, height: o.height * geo.cell });
  ordered.forEach((f, k) => anims.set(f, { kind: 'flip', to: player, t0: t0 + o.flipLead + k * o.stagger, flipT: o.flipT }));
  return t0 + o.flipLead + (ordered.length - 1) * o.stagger + o.flipT;
}

function cellState(i, t) {
  const a = anims.get(i);
  const base = grid[i];
  if (!a) return { kind: base === '.' ? 'empty' : 'stone', color: base, p: 1 };
  if (a.kind === 'drop') {
    const p = (t - a.t0) / a.dropT;
    if (p <= 0) return { kind: 'empty', color: '.', p: 0 };
    if (p >= 1) return { kind: 'stone', color: a.to, p: 1 };
    return { kind: 'drop', color: a.to, p, height: a.height };
  }
  const p = (t - a.t0) / a.flipT;
  const from = other(a.to);
  if (p <= 0) return { kind: 'stone', color: from, p: 0 };
  if (p >= 1) return { kind: 'stone', color: a.to, p: 1 };
  return { kind: 'flip', color: p < 0.5 ? from : a.to, p };
}

// Counts are derived from what is drawn at this instant, never from a timer.
function counts(t) {
  let b = 0;
  let w = 0;
  for (let i = 0; i < N * N; i++) {
    const st = cellState(i, t);
    if (st.kind === 'empty') continue;
    if (st.kind === 'drop' && st.p <= 0.85) continue;
    if (st.color === 'X') b++;
    else w++;
  }
  return [b, w];
}

// --- Geometry and pre-rendered layers ---------------------------------------------------------

const geo = { size: 0, rim: 0, cell: 0, dpr: 1 };
let boardLayer = null;
let sprites = null;

function center(i) {
  return { x: geo.rim + (colOf(i) + 0.5) * geo.cell, y: geo.rim + (rowOf(i) + 0.5) * geo.cell };
}

function layout() {
  const box = wrapEl.getBoundingClientRect();
  const size = Math.max(120, box.width);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  geo.size = size;
  geo.dpr = dpr;
  canvas.width = Math.round(size * dpr);
  canvas.height = Math.round(size * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  geo.rim = size * 0.055;
  geo.cell = (size - geo.rim * 2) / N;
  buildBoardLayer();
  buildSprites();
}

// The raked board is drawn once and blitted every frame.
function buildBoardLayer() {
  const s = geo.size;
  boardLayer = document.createElement('canvas');
  boardLayer.width = Math.round(s * geo.dpr);
  boardLayer.height = Math.round(s * geo.dpr);
  const c = boardLayer.getContext('2d');
  c.setTransform(geo.dpr, 0, 0, geo.dpr, 0, 0);
  const rim = geo.rim;
  const inner = s - rim * 2;

  c.fillStyle = '#2b1d10';
  c.beginPath();
  c.roundRect(0.5, 0.5, s - 1, s - 1, s * 0.02);
  c.fill();
  c.strokeStyle = 'rgba(0,0,0,0.45)';
  c.lineWidth = 2;
  c.beginPath();
  c.roundRect(rim - 3, rim - 3, inner + 6, inner + 6, s * 0.012);
  c.stroke();
  c.strokeStyle = 'rgba(255,214,150,0.10)';
  c.lineWidth = 1.5;
  c.beginPath();
  c.roundRect(1.5, 1.5, s - 3, s - 3, s * 0.018);
  c.stroke();

  c.fillStyle = '#d3bd8f';
  c.fillRect(rim, rim, inner, inner);

  // Rake grooves: flowing curved strokes across the sand.
  for (let g = 0; g < 13; g++) {
    const y0 = rim + ((g + 0.5) * inner) / 13;
    c.beginPath();
    for (let x = 0; x <= inner; x += 18) {
      const y = y0 + Math.sin(x * 0.018 + g * 1.9) * (2.2 + (g % 3));
      const px = rim + x;
      if (x === 0) c.moveTo(px, y);
      else c.lineTo(px, y);
    }
    c.strokeStyle = g % 2 ? 'rgba(240,222,180,0.55)' : 'rgba(104,80,44,0.30)';
    c.lineWidth = g % 2 ? 1.4 : 1.8;
    c.stroke();
  }

  c.strokeStyle = 'rgba(96,72,38,0.28)';
  c.lineWidth = 1;
  for (let k = 0; k <= N; k++) {
    const p = rim + k * geo.cell;
    c.beginPath();
    c.moveTo(p, rim);
    c.lineTo(p, s - rim);
    c.stroke();
    c.beginPath();
    c.moveTo(rim, p);
    c.lineTo(s - rim, p);
    c.stroke();
  }
  c.fillStyle = 'rgba(96,72,38,0.5)';
  for (const [cc, rr] of [[2, 2], [6, 2], [2, 6], [6, 6]]) {
    c.beginPath();
    c.arc(rim + cc * geo.cell, rim + rr * geo.cell, Math.max(2, s * 0.004), 0, Math.PI * 2);
    c.fill();
  }
  c.strokeStyle = 'rgba(70,48,20,0.35)';
  c.lineWidth = 3;
  c.strokeRect(rim + 1.5, rim + 1.5, inner - 3, inner - 3);
}

function buildSprites() {
  const d = geo.cell * 0.78;
  const box = d + 6;
  const px = Math.max(4, Math.ceil(box * geo.dpr));
  const mk = draw => {
    const cv = document.createElement('canvas');
    cv.width = px;
    cv.height = px;
    const c = cv.getContext('2d');
    c.setTransform(geo.dpr, 0, 0, geo.dpr, 0, 0);
    draw(c, box / 2);
    return cv;
  };
  const stone = (base, hi, lo, ring) =>
    mk((c, m) => {
      c.beginPath();
      c.arc(m, m, d / 2, 0, Math.PI * 2);
      c.fillStyle = base;
      c.fill();
      let g = c.createRadialGradient(m - d * 0.22, m - d * 0.24, d * 0.05, m, m, d * 0.55);
      g.addColorStop(0, hi);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.beginPath();
      c.arc(m, m, d / 2, 0, Math.PI * 2);
      c.fillStyle = g;
      c.fill();
      g = c.createRadialGradient(m + d * 0.1, m + d * 0.14, d * 0.1, m, m, d * 0.52);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, lo);
      c.beginPath();
      c.arc(m, m, d / 2, 0, Math.PI * 2);
      c.fillStyle = g;
      c.fill();
      c.beginPath();
      c.arc(m, m, d * 0.36, 0, Math.PI * 2);
      c.strokeStyle = ring;
      c.lineWidth = Math.max(1, d * 0.03);
      c.stroke();
    });
  sprites = {
    black: stone('#1b1b20', 'rgba(120,128,145,0.5)', 'rgba(0,0,0,0.55)', 'rgba(255,255,255,0.07)'),
    ivory: stone('#f1e8d4', 'rgba(255,252,242,0.95)', 'rgba(122,100,64,0.42)', 'rgba(122,100,64,0.35)'),
    shadow: mk((c, m) => {
      const g = c.createRadialGradient(m, m, d * 0.1, m, m, d * 0.52);
      g.addColorStop(0, 'rgba(24,14,4,0.42)');
      g.addColorStop(1, 'rgba(24,14,4,0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(m, m, d * 0.55, 0, Math.PI * 2);
      c.fill();
    }),
    d,
    box,
  };
}

function drawStone(spr, x, y, scaleX = 1, lift = 0, alpha = 1) {
  const w = sprites.box * scaleX;
  ctx.globalAlpha = alpha;
  ctx.drawImage(spr, x - w / 2, y - lift - sprites.box / 2, w, sprites.box);
  ctx.globalAlpha = 1;
}

// --- Drawing ----------------------------------------------------------------------------------

// A gold ring marks the cell a stone is falling into, then flares wide when it lands.
function landingRing(t, t0, dropT, wide) {
  if (t < t0) return null;
  const land = t0 + dropT;
  if (t <= land) {
    const q = (t - t0) / dropT;
    return { r: 0.34 + 0.08 * q, w: 2.5, a: 0.3 + 0.45 * q };
  }
  const q = (t - land) / 1.1;
  if (q >= 1) return null;
  return wide
    ? { r: 0.42 + 0.34 * q, w: 5.2 - 3.4 * q, a: 0.95 * (1 - q) }
    : { r: 0.42 + 0.28 * q, w: 4.6 - 3.1 * q, a: 0.95 * (1 - q) };
}

function ringStroke(p, rCell, width, alpha) {
  ctx.beginPath();
  ctx.arc(p.x, p.y, rCell * geo.cell, 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(214,162,74,${alpha})`;
  ctx.lineWidth = width;
  ctx.stroke();
}

function drawRings(t) {
  if (!seq) return;
  if (seq.playerCell >= 0) {
    const ring = landingRing(t, seq.playerT0, PLAYER_OPTS.dropT, false);
    if (ring) ringStroke(center(seq.playerCell), ring.r, ring.w, ring.a);
  }
  if (seq.rivalCell >= 0) {
    const ring = landingRing(t, seq.rivalDropT0, RIVAL_OPTS.dropT, true);
    if (ring) {
      ringStroke(center(seq.rivalCell), ring.r, ring.w, ring.a);
      if (ring.w > 3) ringStroke(center(seq.rivalCell), ring.r + 0.07, 1.2, ring.a * 0.4);
    }
  }
}

// The corner that falls gets a small plaque on the board's frame.
function drawCornerTag(t) {
  if (!seq || !seq.corner || !seq.rivalDropT0) return;
  const rt = seq.rivalDropT0;
  const a = Math.min(ramp(t, rt + 0.07, rt + 0.27), 1 - ramp(t, seq.rivalEnd - 0.18, seq.rivalEnd + 0.06));
  if (a <= 0.01) return;
  const s = geo.size;
  const fs = Math.max(9, s * 0.0205);
  ctx.save();
  ctx.font = `600 ${fs}px 'Inter Var', system-ui, sans-serif`;
  ctx.letterSpacing = `${(fs * 0.16).toFixed(2)}px`;
  const label = 'CORNER';
  const tw = ctx.measureText(label).width;
  const w = tw + fs * 1.7;
  const h = fs * 1.9;
  const x = Math.max(4, geo.rim + geo.cell * 0.5 - w / 2);
  const y = Math.max(3, geo.rim - h - 4) + (1 - a) * 5;
  ctx.globalAlpha = a;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h * 0.28);
  ctx.fillStyle = 'rgba(24,16,9,0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(214,162,74,0.95)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#f4e3b2';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 0.5);
  ctx.restore();
}

// The tide turns with the rival's answer: 0 while the player plays, 1 while the corner falls.
function tideFactor(t) {
  if (!seq || !seq.rivalT0 || t <= seq.rivalT0 - 0.1) return 0;
  return Math.min(ramp(t, seq.rivalT0 - 0.1, seq.rivalT0 + 0.3), 1 - ramp(t, seq.rivalEnd + 0.3, seq.rivalEnd + 0.8));
}

function draw(t) {
  const s = geo.size;
  ctx.clearRect(0, 0, s, s);
  if (boardLayer) ctx.drawImage(boardLayer, 0, 0, s, s);

  // As the tide turns, the board's dark frame washes ivory.
  const tide = tideFactor(t);
  if (tide > 0.01) {
    ctx.beginPath();
    ctx.roundRect(1, 1, s - 2, s - 2, s * 0.02);
    ctx.roundRect(geo.rim - 2, geo.rim - 2, s - (geo.rim - 2) * 2, s - (geo.rim - 2) * 2, s * 0.012);
    ctx.fillStyle = `rgba(237,228,208,${(0.28 * tide).toFixed(3)})`;
    ctx.fill('evenodd');
    ctx.strokeStyle = `rgba(240,233,214,${(0.85 * tide).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(1.5, 1.5, s - 3, s - 3, s * 0.018);
    ctx.stroke();
    ctx.strokeStyle = `rgba(240,233,214,${(0.5 * tide).toFixed(3)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(geo.rim - 2, geo.rim - 2, s - (geo.rim - 2) * 2, s - (geo.rim - 2) * 2, s * 0.012);
    ctx.stroke();
  }

  const idle = !seq || t > seq.rivalEnd;
  for (let i = 0; i < N * N; i++) {
    const st = cellState(i, t);
    if (st.kind === 'empty') continue;
    const p = center(i);
    const spr = st.color === 'X' ? sprites.black : sprites.ivory;
    if (st.kind === 'drop') {
      const e = st.p * st.p; // hangs high, then falls
      ctx.globalAlpha = 0.2 + 0.6 * e;
      const sw = sprites.box * (0.8 + 0.2 * e);
      ctx.drawImage(sprites.shadow, p.x - sw / 2, p.y - sw / 2, sw, sw);
      ctx.globalAlpha = 1;
      drawStone(spr, p.x, p.y, 1 + 0.18 * (1 - e), (1 - e) * st.height, 0.35 + 0.65 * Math.min(1, st.p * 5));
    } else if (st.kind === 'flip') {
      const sq = Math.max(0.08, Math.abs(Math.cos(st.p * Math.PI)));
      const lift = Math.sin(st.p * Math.PI) * geo.cell * 0.16;
      ctx.globalAlpha = Math.min(1, 0.8 + 0.2 * Math.sin(st.p * Math.PI));
      ctx.drawImage(sprites.shadow, p.x - sprites.box / 2, p.y - sprites.box / 2, sprites.box, sprites.box);
      ctx.globalAlpha = 1;
      drawStone(spr, p.x, p.y, sq, lift);
    } else {
      ctx.globalAlpha = 0.9;
      ctx.drawImage(sprites.shadow, p.x - sprites.box / 2, p.y - sprites.box / 2, sprites.box, sprites.box);
      ctx.globalAlpha = 1;
      drawStone(spr, p.x, p.y);
    }
  }

  drawRings(t);
  drawCornerTag(t);

  // Ghost preview: the stone that would land here, and the run it would flip.
  if (idle && ghost) {
    for (const f of ghost.flips) {
      const p = center(f);
      ctx.beginPath();
      ctx.arc(p.x, p.y, geo.cell * 0.44, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(214,140,70,0.9)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    const gp = center(ghost.cell);
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(gp.x, gp.y, geo.cell * 0.47, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(214,140,70,0.85)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.setLineDash([]);
    drawStone(sprites.black, gp.x, gp.y, 1, 0, 0.45);
  }
}

// --- Interaction ------------------------------------------------------------------------------

wrapEl.addEventListener('pointermove', e => {
  const r = canvas.getBoundingClientRect();
  ghost = nearestMove(legalMoves(grid, 'X'), e.clientX - r.left, e.clientY - r.top);
});
wrapEl.addEventListener('pointerleave', () => {
  ghost = null;
});
wrapEl.addEventListener('click', e => {
  const t = now();
  if (seq && t < seq.rivalEnd) return;
  const r = canvas.getBoundingClientRect();
  const moves = legalMoves(grid, 'X');
  const m = nearestMove(moves, e.clientX - r.left, e.clientY - r.top);
  if (!m) {
    const rv = bestRivalMove(grid);
    if (rv) {
      const rivalT0 = t + RIVAL_DELAY;
      const rivalEnd = commitMove('O', rv.cell, rv.flips, rivalT0 + RIVAL_LEAD, RIVAL_OPTS);
      seq = { playerCell: -1, playerT0: t, playerEnd: t, rivalCell: rv.cell, rivalT0, rivalDropT0: rivalT0 + RIVAL_LEAD, rivalEnd, corner: isCorner(rv.cell) };
    } else {
      resetGame();
    }
    return;
  }
  const playerT0 = t + 0.15; // a short beat, then the stone falls
  const playerEnd = commitMove('X', m.cell, m.flips, playerT0, PLAYER_OPTS);
  const rv = bestRivalMove(grid);
  let rivalT0 = 0;
  let rivalDropT0 = 0;
  let rivalCell = -1;
  let corner = false;
  let rivalEnd = playerEnd;
  if (rv) {
    rivalT0 = playerEnd + RIVAL_DELAY;
    rivalDropT0 = rivalT0 + RIVAL_LEAD;
    rivalCell = rv.cell;
    corner = isCorner(rv.cell);
    rivalEnd = commitMove('O', rv.cell, rv.flips, rivalDropT0, RIVAL_OPTS);
  }
  seq = { playerCell: m.cell, playerT0, playerEnd, rivalCell, rivalT0, rivalDropT0, rivalEnd, corner };
  ghost = null;
});

function resetGame() {
  grid = START_GRID.join('').split('');
  anims.clear();
  seq = null;
  ghost = null;
}

// --- Readouts and loop ------------------------------------------------------------------------

let shownB = -1;
let shownW = -1;
let shownStatus = '';
let shownTide = false;
function statusFor(t) {
  if (!seq || t > seq.rivalEnd) return 'Black to play';
  if (seq.rivalT0 && t > seq.rivalT0 - 0.1) return 'Rival answers — a corner falls';
  return 'The run turns in a wave';
}
function tideOn(t) {
  return !!seq && !!seq.rivalT0 && t > seq.rivalT0 - 0.1 && t < seq.rivalEnd + 0.3;
}
function updateDom(t) {
  const [b, w] = counts(t);
  if (b !== shownB) {
    elBlack.textContent = String(b);
    shownB = b;
  }
  if (w !== shownW) {
    elIvory.textContent = String(w);
    shownW = w;
  }
  const st = statusFor(t);
  if (st !== shownStatus) {
    elStatus.textContent = st;
    shownStatus = st;
  }
  const tide = tideOn(t);
  if (tide !== shownTide) {
    document.body.classList.toggle('tide', tide);
    shownTide = tide;
  }
}

function frame(ts) {
  if (clock0 === null) clock0 = ts / 1000;
  const t = ts / 1000 - clock0;
  draw(t);
  updateDom(t);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
layout();
requestAnimationFrame(frame);
