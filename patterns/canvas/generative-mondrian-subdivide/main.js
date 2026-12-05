/**
 * Animated Mondrian subdivision on canvas.
 *
 * One white rectangle is cut on a timer; each cut spawns two children that unfold from the
 * fresh divide (their short side grows to full length) with heavy black rules drawn on top.
 * Pigments are dealt at birth. When the target plane count is reached the composition rests,
 * a wall-coloured wipe clears it, and a new canvas begins from a fresh seed.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TARGET_CELLS = 30; // planes at which the composition is declared finished
const SPLIT_EVERY = 0.16; // seconds between cuts
const GROW = 0.45; // seconds a new half takes to unfold
const HOLD = 1.8; // seconds the finished composition rests before the wipe
const WIPE = 0.8; // seconds the clearing wipe takes
const MIN_SHARE = 0.24; // a half keeps at least this share of the composition's short side
const LINE = 11; // px black rule between planes at 720p
const COLORS = { white: '#f8f4ea', red: '#cf3a28', blue: '#22549e', yellow: '#eebf3b' };
const INK = '#171310';
const WALL = '#e8e2d3';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const copy = document.querySelector('.copy');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readCells = document.querySelector('[data-read-cells]');
const readSplits = document.querySelector('[data-read-splits]');
const readPhase = document.querySelector('[data-read-phase]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1, height = 1, cx0 = 0, cy0 = 0, cw = 100, ch = 100;
let cells = [];
let phase = 'split', phaseAt = 0, nextSplit = 0, splits = 0, accent = null;
let rand = Math.random;
let lastCells = '', lastSplits = '', lastPhase = '';

function reset(now) {
  let seed = (Math.random() * 0xffffffff) >>> 0;
  rand = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  cells = [{ x: cx0, y: cy0, w: cw, h: ch, color: COLORS.white, born: now, mode: 0 }];
  splits = 0;
  accent = null;
  nextSplit = now + 0.25;
  phase = 'split';
  phaseAt = now;
}

function pickColor() {
  const r = rand();
  if (r < 0.52) return COLORS.white;
  if (r < 0.7) return COLORS.red;
  if (r < 0.86) return COLORS.blue;
  return COLORS.yellow;
}

function splitPass(now) {
  const minSide = Math.min(cw, ch) * MIN_SHARE;
  let totalArea = 0;
  const weights = [];
  for (const c of cells) {
    const canV = c.w >= minSide * 1.9;
    const canH = c.h >= minSide * 1.9;
    const ok = canV || canH;
    weights.push(ok ? c.w * c.h : 0);
    totalArea += ok ? c.w * c.h : 0;
  }
  if (totalArea <= 0) {
    phase = 'hold';
    phaseAt = now;
    accent = cells.find((c) => c.color !== COLORS.white) || cells[0];
    return;
  }
  let pick = rand() * totalArea;
  let index = 0;
  for (let i = 0; i < cells.length; i++) {
    pick -= weights[i];
    if (pick <= 0) {
      index = i;
      break;
    }
  }
  const c = cells[index];
  const canV = c.w >= minSide * 1.9;
  const canH = c.h >= minSide * 1.9;
  let axis = canV && canH ? (c.w > c.h ? 'v' : c.h > c.w ? 'h' : rand() < 0.5 ? 'v' : 'h') : canV ? 'v' : 'h';
  const ratio = 0.34 + rand() * 0.32;
  cells.splice(index, 1);
  if (axis === 'v') {
    const w1 = Math.round(c.w * ratio);
    cells.push({ x: c.x, y: c.y, w: w1, h: c.h, color: pickColor(), born: now, mode: 1 });
    cells.push({ x: c.x + w1, y: c.y, w: c.w - w1, h: c.h, color: pickColor(), born: now, mode: 2 });
  } else {
    const h1 = Math.round(c.h * ratio);
    cells.push({ x: c.x, y: c.y, w: c.w, h: h1, color: pickColor(), born: now, mode: 3 });
    cells.push({ x: c.x, y: c.y + h1, w: c.w, h: c.h - h1, color: pickColor(), born: now, mode: 4 });
  }
  splits++;
  if (cells.length >= TARGET_CELLS) {
    phase = 'hold';
    phaseAt = now;
    accent = cells.find((c) => c.color !== COLORS.white) || cells[0];
  }
}

function update(now, dt) {
  if (phase === 'split') {
    if (now >= nextSplit) {
      splitPass(now);
      nextSplit = now + SPLIT_EVERY;
    }
  } else if (phase === 'hold') {
    if (now - phaseAt >= HOLD) {
      phase = 'wipe';
      phaseAt = now;
    }
  } else if (now - phaseAt >= WIPE) {
    reset(now);
  }
}

const easeOutCubic = (p) => 1 - (1 - p) * (1 - p) * (1 - p);
const easeInOut = (p) => p * p * (3 - 2 * p);

function render(now) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = WALL;
  ctx.fillRect(0, 0, width, height);

  // the blank canvas ground, slightly deeper than the wall
  ctx.fillStyle = '#dcd5c3';
  ctx.fillRect(cx0, cy0, cw, ch);

  // fills, each new half unfolding from its divide
  for (const c of cells) {
    const p = easeOutCubic(Math.min(1, (now - c.born) / GROW));
    let x = c.x, y = c.y, w = c.w, h = c.h;
    if (c.mode === 1) {
      x = c.x + c.w * (1 - p);
      w = c.w * p;
    } else if (c.mode === 2) {
      w = c.w * p;
    } else if (c.mode === 3) {
      y = c.y + c.h * (1 - p);
      h = c.h * p;
    } else if (c.mode === 4) {
      h = c.h * p;
    }
    if (w < 0.5 || h < 0.5) continue;
    ctx.fillStyle = c.color;
    ctx.fillRect(x, y, w, h);
    c._x = x;
    c._y = y;
    c._w = w;
    c._h = h;
  }

  // black rules on top of every plane edge
  ctx.strokeStyle = INK;
  ctx.lineWidth = LINE;
  for (const c of cells) {
    if (c._w === undefined || c._w < 0.5 || c._h < 0.5) continue;
    ctx.strokeRect(c._x, c._y, c._w, c._h);
  }

  // the finished canvas breathes on one pigmented plane
  if (phase === 'hold' && accent && accent._w !== undefined) {
    const a = (0.5 - 0.5 * Math.cos(now * 2.6)) * 0.3;
    ctx.fillStyle = `rgba(232, 226, 211, ${a})`;
    ctx.fillRect(accent._x + LINE / 2, accent._y + LINE / 2, accent._w - LINE, accent._h - LINE);
  }

  // the wipe that clears the wall for the next canvas
  if (phase === 'wipe') {
    const p = Math.min(1, (now - phaseAt) / WIPE);
    const cover = cw * easeInOut(p);
    ctx.fillStyle = WALL;
    ctx.fillRect(cx0, cy0, cover, ch);
    ctx.fillStyle = INK;
    ctx.fillRect(cx0 + cover - 3, cy0, 3, ch);
  }

  const label = phase === 'split' ? 'subdividing' : phase === 'hold' ? 'balanced' : 'wiping';
  const n = String(cells.length).padStart(3, '0');
  const s = String(splits).padStart(3, '0');
  if (n !== lastCells) {
    readCells.textContent = n;
    lastCells = n;
  }
  if (s !== lastSplits) {
    readSplits.textContent = s;
    lastSplits = s;
  }
  if (label !== lastPhase) {
    readPhase.textContent = label;
    lastPhase = label;
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const size = Math.min(width, height) * 0.62;
  cw = Math.max(200, size);
  ch = Math.max(150, size * 0.72);
  // park the composition in the right-hand zone, clear of the copy column
  const copyRight = copy.offsetLeft + copy.offsetWidth;
  cx0 = Math.max((width - cw) / 2, copyRight + 48);
  if (cx0 + cw > width - width * 0.05) cw = Math.max(220, width - width * 0.05 - cx0);
  cy0 = (height - ch) / 2;
}

new ResizeObserver(layout).observe(hero);
layout();
reset(performance.now() / 1000);
render(performance.now() / 1000);

let lastMs = performance.now();
function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.34, Math.max(0, (nowMs - lastMs) / 1000));
  lastMs = nowMs;
  update(now, dt);
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
