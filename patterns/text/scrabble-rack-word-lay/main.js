/**
 * Scrabble rack to board. Tiles pour from the bag onto a wooden rack, then QUARTZ lays
 * across premium squares one tile at a time; each double or triple letter square ignites as
 * its tile lands and the tally counts up with the pieces. Every position, ring and score is
 * a pure function of a clock that starts when the fonts are ready.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = [
  { ch: 'Q', val: 10 },
  { ch: 'U', val: 1 },
  { ch: 'A', val: 1, mult: 3 },
  { ch: 'R', val: 1, mult: 2 },
  { ch: 'T', val: 1 },
  { ch: 'Z', val: 10 },
];
const BENCH = { ch: 'E', val: 1 }; // the seventh tile that stays on the rack
const WORD_ROW = 5; // drawn grid row the word lays on
const WORD_COL0 = 4; // first column of the word
const POUR_START = 0.5; // second the bag starts dealing
const POUR_STAGGER = 0.16; // seconds between two tiles leaving the bag
const POUR_FLIGHT = 0.5; // seconds a tile spends in the air from bag to rack
const LAY_START = 1.75; // second the word starts laying
const LAY_STAGGER = 0.3; // seconds between two tiles leaving the rack
const LAY_FLIGHT = 0.32; // seconds a tile spends in the air from rack to board
// ---------------------------------------------------------------------------------------------

const PREMIUM = {};
WORD.forEach((tile, i) => {
  if (tile.mult) PREMIUM[`${WORD_COL0 + i},${WORD_ROW}`] = tile.mult === 3 ? 'tl' : 'dl';
});
[[2, 3, 'dl'], [12, 3, 'tl'], [3, 8, 'tl'], [12, 8, 'dl']].forEach(([c, r, kind]) => {
  PREMIUM[`${c},${r}`] = kind;
});

const COLS = 15;
const DRAWN_ROWS = 11;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const tallyEl = document.querySelector('[data-tally]');
const placedEl = document.querySelector('[data-placed]');
const chips = {
  A: document.querySelector('[data-chip="A"]'),
  R: document.querySelector('[data-chip="R"]'),
};

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const easeOutCubic = (u) => 1 - (1 - u) ** 3;
const easeOutBack = (u) => 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2;
const LANDS = WORD.map((_, i) => LAY_START + i * LAY_STAGGER + LAY_FLIGHT);

let W = 1;
let H = 1;
let M = null;

function roundRect(x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const pad = 18;
  const boardW = Math.min(W - pad * 2, 700);
  const cell = boardW / COLS;
  const boardH = cell * DRAWN_ROWS;
  const rackH = Math.max(54, cell * 1.9);
  const gap = Math.max(12, cell * 0.42);
  const free = H - boardH - rackH - gap - pad * 2;
  const boardY = pad + Math.max(0, free) * 0.42;
  const slotW = cell * 1.14;
  const rackW = slotW * 7;
  M = {
    cell,
    boardW,
    boardH,
    rackH,
    slotW,
    boardX: (W - boardW) / 2,
    boardY,
    rackW,
    rackX: (W - rackW) / 2,
    rackY: boardY + boardH + gap,
    tile: Math.max(18, Math.min(slotW, cell) * 0.94),
  };
  M.bagX = Math.max(12, M.rackX - slotW * 1.2);
  M.bagY = M.rackY + rackH * 0.12;
}

function cellCenter(col, row) {
  return { x: M.boardX + (col + 0.5) * M.cell, y: M.boardY + (row + 0.5) * M.cell };
}

function slotCenter(i) {
  return { x: M.rackX + (i + 0.5) * M.slotW, y: M.rackY + M.rackH * 0.44 };
}

function arcPos(a, b, u, lift) {
  return {
    x: a.x + (b.x - a.x) * u,
    y: a.y + (b.y - a.y) * u - Math.sin(u * Math.PI) * lift,
  };
}

function premiumIgnition(col, row, t) {
  const i = col - WORD_COL0;
  if (row !== WORD_ROW || i < 0 || i >= WORD.length || !WORD[i].mult) return 0;
  return clamp((t - (LANDS[i] + 0.08)) / 0.4, 0, 1);
}

function drawBoard(t) {
  const { boardX: bx, boardY: by, boardW: bw, boardH: bh, cell } = M;
  ctx.beginPath();
  roundRect(bx - 10, by - 10, bw + 20, bh + 20, 12);
  ctx.fillStyle = '#8a5a2e';
  ctx.fill();
  ctx.beginPath();
  roundRect(bx, by, bw, bh, 4);
  ctx.fillStyle = '#e3bc80';
  ctx.fill();
  for (let r = 0; r < DRAWN_ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const x = bx + c * cell;
      const y = by + r * cell;
      const kind = PREMIUM[`${c},${r}`];
      if (kind) {
        const lit = premiumIgnition(c, r, t);
        ctx.fillStyle = kind === 'tl' ? 'rgba(110, 143, 174, 0.6)' : 'rgba(159, 182, 204, 0.6)';
        ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
        if (lit > 0) {
          ctx.fillStyle = `rgba(200, 81, 30, ${0.85 * lit})`;
          ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
          ctx.strokeStyle = `rgba(160, 61, 20, ${0.9 * lit})`;
          ctx.lineWidth = 2.5;
          ctx.strokeRect(x + 1.5, y + 1.5, cell - 3, cell - 3);
        }
        ctx.fillStyle = 'rgba(32, 52, 72, 0.85)';
        ctx.font = `600 ${Math.max(9, Math.round(cell * 0.24))}px 'Inter', system-ui, sans-serif`;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'bottom';
        ctx.fillText(kind === 'tl' ? '3×' : '2×', x + cell - 5, y + cell - 4);
      }
      ctx.strokeStyle = 'rgba(122, 78, 34, 0.5)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, cell - 1, cell - 1);
    }
  }
}

function drawRack() {
  const { rackX: rx, rackY: ry, rackW: rw, rackH: rh, tile } = M;
  ctx.beginPath();
  roundRect(rx, ry, rw, rh, 10);
  ctx.fillStyle = '#a9743c';
  ctx.fill();
  ctx.strokeStyle = 'rgba(74, 44, 16, 0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 240, 210, 0.25)';
  ctx.fillRect(rx + 6, ry + 3, rw - 12, 3);
  for (let i = 0; i < 7; i++) {
    const s = slotCenter(i);
    ctx.beginPath();
    roundRect(s.x - tile / 2, s.y - tile / 2, tile, tile, tile * 0.14);
    ctx.fillStyle = 'rgba(74, 44, 16, 0.28)';
    ctx.fill();
  }
}

function drawBag(t) {
  const size = M.slotW * 1.3;
  const scale = Math.min(1, (H - M.bagY - 10) / (size * 1.45));
  const pour = t > POUR_START && t < POUR_START + 6 * POUR_STAGGER + POUR_FLIGHT;
  const sway = Math.sin(t * 1.3) * 0.03 + (pour ? Math.sin(t * 17) * 0.05 : 0);
  ctx.save();
  ctx.translate(M.bagX, M.bagY);
  ctx.rotate(sway);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-size * 0.72, size * 0.15, -size * 0.62, size * 1.25, 0, size * 1.32);
  ctx.bezierCurveTo(size * 0.62, size * 1.25, size * 0.72, size * 0.15, 0, 0);
  ctx.fillStyle = '#6e4630';
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 22, 10, 0.75)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 0.5, size * 0.2, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#4a2c18';
  ctx.fill();
  for (let k = 0; k < 2; k++) {
    ctx.beginPath();
    roundRect(-size * 0.28 + k * size * 0.3, -size * 0.08, size * 0.24, size * 0.1, 2);
    ctx.fillStyle = '#d9bd86';
    ctx.fill();
  }
  ctx.beginPath();
  ctx.ellipse(0, size * 0.06, size * 0.5, size * 0.1, 0, 0, Math.PI * 2);
  ctx.strokeStyle = '#c9a25e';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

function drawTile(x, y, size, rot, ch, val, squash) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return;
  const h = size / 2;
  ctx.save();
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  ctx.scale(1, squash || 1);
  ctx.beginPath();
  roundRect(-h, -h, size, size, size * 0.14);
  ctx.fillStyle = '#eeda9f';
  ctx.fill();
  ctx.strokeStyle = '#96703a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 248, 224, 0.6)';
  ctx.fillRect(-h + 3, -h + 3, size - 6, size * 0.14);
  ctx.fillStyle = '#33241a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${Math.round(size * 0.52)}px 'Lora', Georgia, serif`;
  ctx.fillText(ch, 0, size * 0.05);
  ctx.font = `600 ${Math.max(8, Math.round(size * 0.24))}px 'Inter', system-ui, sans-serif`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText(String(val), h - size * 0.09, h - size * 0.07);
  ctx.restore();
}

function drawTiles(t) {
  const tiles = WORD.concat([BENCH]);
  tiles.forEach((tile, j) => {
    const rackLand = POUR_START + j * POUR_STAGGER + POUR_FLIGHT;
    const pu = clamp((t - (rackLand - POUR_FLIGHT)) / POUR_FLIGHT, 0, 1);
    if (pu < 1) {
      const p = arcPos({ x: M.bagX, y: M.bagY }, slotCenter(j), pu, M.cell * 1.4);
      drawTile(p.x, p.y, M.tile, Math.sin(pu * Math.PI) * 0.5 * (j % 2 ? -1 : 1), tile.ch, tile.val, 1);
      return;
    }
    if (j < WORD.length) {
      const start = LAY_START + j * LAY_STAGGER;
      const lu = clamp((t - start) / LAY_FLIGHT, 0, 1);
      if (lu < 1) {
        const p = arcPos(slotCenter(j), cellCenter(WORD_COL0 + j, WORD_ROW), lu, M.cell * 1.1);
        drawTile(p.x, p.y, M.tile, Math.sin(lu * Math.PI) * 0.3 * (j % 2 ? -1 : 1), tile.ch, tile.val, 1);
        return;
      }
      const settle = clamp((t - (start + LAY_FLIGHT)) / 0.18, 0, 1);
      const cc = cellCenter(WORD_COL0 + j, WORD_ROW);
      drawTile(cc.x, cc.y, M.tile, 0, tile.ch, tile.val, 1 - 0.12 * Math.sin(settle * Math.PI) * (1 - settle));
      return;
    }
    const settle = clamp((t - rackLand) / 0.2, 0, 1);
    const sc = slotCenter(j);
    drawTile(sc.x, sc.y, M.tile, 0, tile.ch, tile.val, 1 - 0.1 * Math.sin(settle * Math.PI) * (1 - settle));
  });
}

function drawRings(t) {
  WORD.concat([BENCH]).forEach((_, j) => {
    const land = POUR_START + j * POUR_STAGGER + POUR_FLIGHT;
    const p = clamp((t - land) / 0.22, 0, 1);
    if (p <= 0 || p >= 1) return;
    const s = slotCenter(j);
    ctx.beginPath();
    ctx.arc(s.x, s.y, M.tile * 0.62 + p * 14, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(122, 78, 34, ${0.4 * (1 - p)})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  });
  WORD.forEach((_, i) => {
    const p = clamp((t - LANDS[i]) / 0.3, 0, 1);
    if (p <= 0 || p >= 1) return;
    const c = cellCenter(WORD_COL0 + i, WORD_ROW);
    ctx.beginPath();
    ctx.arc(c.x, c.y, M.cell * 0.55 + p * 20, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(200, 81, 30, ${0.55 * (1 - p)})`;
    ctx.lineWidth = 3;
    ctx.stroke();
  });
}

function drawBadges(t) {
  WORD.forEach((tile, i) => {
    if (!tile.mult) return;
    const s = easeOutBack(clamp((t - (LANDS[i] + 0.12)) / 0.3, 0, 1));
    if (s <= 0) return;
    const c = cellCenter(WORD_COL0 + i, WORD_ROW);
    const r = Math.max(0.1, M.cell * 0.3 * s);
    ctx.beginPath();
    ctx.arc(c.x + M.cell * 0.33, c.y - M.cell * 0.33, r, 0, Math.PI * 2);
    ctx.fillStyle = '#a03d14';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 236, 214, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (s > 0.7) {
      ctx.fillStyle = '#ffe9d2';
      ctx.font = `700 ${Math.max(8, Math.round(M.cell * 0.26))}px 'Inter', system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`×${tile.mult}`, c.x + M.cell * 0.33, c.y - M.cell * 0.33 + 1);
    }
  });
}

function drawUnderline(t) {
  const u = easeOutCubic(clamp((t - (LANDS[5] + 0.1)) / 0.35, 0, 1));
  if (u <= 0) return;
  const a = cellCenter(WORD_COL0, WORD_ROW);
  const x0 = a.x - M.cell * 0.45;
  ctx.beginPath();
  ctx.moveTo(x0, a.y + M.cell * 0.48);
  ctx.lineTo(x0 + M.cell * 5.9 * u, a.y + M.cell * 0.48);
  ctx.strokeStyle = '#c8511e';
  ctx.lineWidth = 4;
  ctx.stroke();
}

function render(t) {
  ctx.clearRect(0, 0, W, H);
  drawBoard(t);
  drawRack();
  drawBag(t);
  drawTiles(t);
  drawRings(t);
  drawBadges(t);
  drawUnderline(t);
}

function updateDom(t) {
  let score = 0;
  let placed = 0;
  WORD.forEach((tile, i) => {
    const k = clamp((t - LANDS[i]) / 0.35, 0, 1);
    if (k > 0) placed += 1;
    const worth = tile.mult ? tile.val * tile.mult : tile.val;
    score += worth * easeOutCubic(k);
    if (tile.mult && chips[tile.ch]) {
      chips[tile.ch].classList.toggle('lit', t >= LANDS[i] + 0.15);
    }
  });
  tallyEl.textContent = String(Math.round(score)).padStart(2, '0');
  placedEl.textContent = String(placed);
}

let t0 = null;
function frame(nowMs) {
  const t = t0 == null ? 0 : (nowMs - t0) / 1000;
  render(t);
  updateDom(t);
  requestAnimationFrame(frame);
}

layout();
requestAnimationFrame(frame);
document.fonts.ready.then(() => {
  layout();
  t0 = performance.now();
});
window.addEventListener('resize', layout);
new ResizeObserver(layout).observe(hero);
