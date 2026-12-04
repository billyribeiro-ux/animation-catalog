/**
 * Split-flap departures board, drawn entirely on canvas. Every character cell is a tile with
 * a position on a Solari character wheel; a wall-clock schedule retargets whole strings, and
 * each tile advances toward its target by stepping through the wheel, drawing the falling
 * flap as a squashed half-tile (the bottom half already shows the arriving character). Tiles
 * in one string start a beat apart, so the flip travels across the row like the real thing.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STEP_MS = 62;     // ms between wheel steps of one tile
const FLIP_S = 0.055;   // seconds the falling flap takes
const STAGGER_MS = 74;  // extra delay per character position in a retargeted string
const CYCLE = 19.5;     // seconds for one full schedule loop
const TILE_H = 27;      // CSS px
const ROW_GAP = 7;      // CSS px
const HEADER_H = 62;    // CSS px
const PAD = 26;         // CSS px
const CHARSET = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:.'-";
// -----------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const COLS_SPEC = [
  { key: 'time', w: 5 },
  { key: 'flight', w: 6 },
  { key: 'dest', w: 14 },
  { key: 'gate', w: 3 },
  { key: 'status', w: 10 },
];
const COLSTART = { time: 0, flight: 7, dest: 15, gate: 31, status: 36 };
const TOTAL_COLS = 46;
const ROWS_N = 7;

const INITIAL = [
  ['07:52', 'AY 318', 'HELSINKI', 'A4', 'BOARDING'],
  ['08:05', 'NB 112', 'OSLO', 'C22', 'CHECK-IN'],
  ['07:58', 'SK 521', 'COPENHAGEN', 'B7', 'ON TIME'],
  ['08:14', 'KL 810', 'AMSTERDAM', 'D3', 'ON TIME'],
  ['08:21', 'FR 904', 'PALMA', 'E1', 'CHECK-IN'],
  ['08:33', 'LH 771', 'MUNICH', 'B9', 'DELAYED'],
  ['08:40', 'U2 446', 'NICE', 'A1', 'CHECK-IN'],
];
// Boot entries repaint the board on load; the rest replay on a loop.
const EVENTS = [
  ...INITIAL.map((fields, row) => ({ at: 0.35 + row * 0.14, row, text: fields })),
  { at: 2.6, row: 0, col: 'status', text: 'DEPARTED' },
  { at: 4.8, row: 3, col: 'dest', text: 'PARIS CDG' },
  { at: 5.6, row: 3, col: 'gate', text: 'F5' },
  { at: 7.2, row: 6, col: 'status', text: 'FINAL CALL' },
  { at: 9.4, row: 5, col: 'status', text: 'CANCELLED' },
  { at: 11.4, row: 1, text: ['08:47', 'BT 220', 'RIGA', 'C24', 'CHECK-IN'] },
  { at: 13.6, row: 4, col: 'status', text: 'BOARDING' },
  { at: 15.2, row: 2, col: 'gate', text: 'B8' },
  { at: 16.4, row: 6, col: 'dest', text: 'MALTA' },
  { at: 17.6, row: 0, text: ['08:52', 'AY 319', 'HELSINKI', 'A4', 'CHECK-IN'] },
];
const STATUS_COLORS = {
  'BOARDING': '#ffcf4d', 'FINAL CALL': '#ff9d45', 'DELAYED': '#ff5d45', 'CANCELLED': '#ff4136',
  'ON TIME': '#7ee2a8', 'CHECK-IN': '#9fb0c0', 'DEPARTED': '#55606e',
};

// One tile per board cell; gap columns hold null.
const tiles = [];
for (let r = 0; r < ROWS_N; r++) {
  const row = [];
  for (let c = 0; c < TOTAL_COLS; c++) {
    const gap = (c >= 5 && c <= 6) || (c >= 13 && c <= 14) || (c >= 29 && c <= 30) || (c >= 34 && c <= 35);
    row.push(gap ? null : { cur: 0, target: 0, from: 0, nextAt: 0, flipAt: -10, seed: (r * 13 + c * 7) % 17, step: 0 });
  }
  tiles.push(row);
}

function setField(row, start, str, now) {
  const rowTiles = tiles[row];
  for (let i = 0; i < str.length && start + i < TOTAL_COLS; i++) {
    const tile = rowTiles[start + i];
    if (!tile) continue;
    let idx = CHARSET.indexOf(str[i].toUpperCase());
    if (idx < 0) idx = 0;
    tile.target = idx;
    tile.nextAt = now + (i * STAGGER_MS + ((tile.seed * 7) % 40)) / 1000;
    tile.step = 0;
  }
}
const apply = (ev, now) => {
  if (ev.col) setField(ev.row, COLSTART[ev.col], ev.text, now);
  else COLS_SPEC.forEach((spec, f) => setField(ev.row, COLSTART[spec.key], ev.text[f] || '', now));
};

let W = 1, canvasH = 1, cellW = 20, tileW = 18.5;
const applied = EVENTS.map(() => false);
let lastIn = 0;

const sprites = [];
function buildSprites() {
  sprites.length = 0;
  const sw = Math.max(2, Math.ceil(tileW * DPR));
  const sh = Math.max(2, Math.ceil(TILE_H * DPR));
  const fontPx = Math.min(19, tileW * 0.94) * DPR;
  for (let i = 0; i < CHARSET.length; i++) {
    const cv = document.createElement('canvas');
    cv.width = sw;
    cv.height = sh;
    const a = cv.getContext('2d');
    let g = a.createLinearGradient(0, 0, 0, sh / 2);
    g.addColorStop(0, '#2b2e37');
    g.addColorStop(1, '#1e2128');
    a.fillStyle = g;
    a.fillRect(0, 0, sw, sh / 2);
    g = a.createLinearGradient(0, sh / 2, 0, sh);
    g.addColorStop(0, '#191c22');
    g.addColorStop(1, '#13151a');
    a.fillStyle = g;
    a.fillRect(0, sh / 2, sw, sh / 2);
    a.fillStyle = 'rgba(0, 0, 0, 0.55)';
    a.fillRect(0, sh / 2 - DPR * 0.5, sw, DPR);
    a.font = `600 ${fontPx}px ${MONO}`;
    a.textAlign = 'center';
    a.textBaseline = 'middle';
    a.fillStyle = '#f4d9a0';
    a.fillText(CHARSET[i], sw / 2, sh / 2 + DPR * 0.5);
    sprites.push(cv);
  }
}

function layout() {
  W = Math.max(360, canvas.clientWidth || canvas.parentElement.clientWidth);
  canvasH = HEADER_H + ROWS_N * (TILE_H + ROW_GAP) + 12;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(canvasH * DPR);
  canvas.style.height = `${canvasH}px`;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cellW = (W - PAD * 2) / TOTAL_COLS;
  tileW = cellW - 1.5;
  buildSprites();
}

function advanceSchedule(now) {
  const tIn = now % CYCLE;
  if (tIn < lastIn) applied.fill(false);
  lastIn = tIn;
  for (let i = 0; i < EVENTS.length; i++) {
    if (!applied[i] && tIn >= EVENTS[i].at) {
      applied[i] = true;
      apply(EVENTS[i], now);
    }
  }
}

function drawTile(x, rowY, t, now) {
  const spr = sprites[t.cur];
  const p = (now - t.flipAt) / FLIP_S;
  if (p < 1 && t.from !== t.cur) {
    const half = TILE_H / 2;
    const sh = spr.height;
    ctx.drawImage(spr, 0, sh / 2, spr.width, sh / 2, x, rowY + half, tileW, half);
    let topSpr, vis;
    if (p < 0.5) { topSpr = sprites[t.from]; vis = 1 - p * 2; }
    else { topSpr = spr; vis = (p - 0.5) * 2; }
    ctx.drawImage(topSpr, 0, 0, topSpr.width, topSpr.height / 2, x, rowY, tileW, half * vis);
    const shade = 0.3 * (1 - Math.abs(p * 2 - 1));
    ctx.fillStyle = `rgba(0, 0, 0, ${shade.toFixed(3)})`;
    ctx.fillRect(x, rowY, tileW, half * Math.max(vis, 0.15));
  } else {
    ctx.drawImage(spr, x, rowY, tileW, TILE_H);
  }
}

const pad2 = (v) => String(v).padStart(2, '0');

function draw(now) {
  ctx.clearRect(0, 0, W, canvasH);
  ctx.fillStyle = '#0d0f13';
  ctx.fillRect(0, 0, W, canvasH);

  const date = new Date();
  ctx.textBaseline = 'alphabetic';
  ctx.font = '700 20px "Mona Sans Var"';
  ctx.letterSpacing = '5px';
  ctx.fillStyle = '#f0b45a';
  ctx.fillText('DEPARTURES', PAD, 38);
  ctx.letterSpacing = '0px';
  ctx.font = `500 15px ${MONO}`;
  ctx.textAlign = 'right';
  ctx.fillStyle = '#e8d9b8';
  ctx.fillText(`${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`, W - PAD, 38);
  ctx.textAlign = 'left';
  ctx.globalAlpha = 0.4 + 0.4 * (0.5 + 0.5 * Math.sin(now * 3.6));
  ctx.fillStyle = '#ff5d45';
  ctx.beginPath();
  ctx.arc(W - PAD - 92, 32.5, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.fillRect(PAD, 50, W - PAD * 2, 1);

  for (let r = 0; r < ROWS_N; r++) {
    const rowY = HEADER_H + 8 + r * (TILE_H + ROW_GAP);
    let statusStr = '';
    for (let i = 0; i < COLS_SPEC[4].w; i++) statusStr += CHARSET.charAt(tiles[r][COLSTART.status + i].cur);
    ctx.fillStyle = STATUS_COLORS[statusStr] || '#3a3f47';
    ctx.beginPath();
    ctx.arc(PAD + COLSTART.status * cellW - 11, rowY + TILE_H / 2, 3.2, 0, Math.PI * 2);
    ctx.fill();
    const rowTiles = tiles[r];
    for (let c = 0; c < TOTAL_COLS; c++) {
      const t = rowTiles[c];
      if (!t) continue;
      if (t.cur !== t.target && now >= t.nextAt) {
        const dist = (t.target - t.cur + CHARSET.length) % CHARSET.length;
        const adv = dist > 6 ? 3 + ((t.seed + t.step) % 3) : 1;
        t.step++;
        t.from = t.cur;
        t.cur = (t.cur + Math.min(adv, dist)) % CHARSET.length;
        t.flipAt = now;
        t.nextAt = now + (STEP_MS / 1000) * (0.9 + ((t.seed * 7 + t.step) % 5) * 0.03);
      }
      drawTile(PAD + c * cellW, rowY, t, now);
    }
  }
}

new ResizeObserver(layout).observe(canvas.parentElement);
layout();

let last = null;
function frame(nowMs) {
  const now = nowMs / 1000;
  if (last === null) last = nowMs;
  last = nowMs;
  advanceSchedule(now);
  draw(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
