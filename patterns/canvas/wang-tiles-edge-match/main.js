/**
 * Wang tiles with edge-matching constraints, on a timed cascade.
 *
 * A wall assignment is computed once per cascade in scanline order with a seeded rng: each
 * cell's left edge colour is fixed by its western neighbour's right edge, its top edge by its
 * northern neighbour's bottom edge; the other two edges are free, so a satisfying tile always
 * exists. Reveal is then a pure function of the clock — cell i lands at cascadeStart + i·IV
 * with a short drop-and-fade settle, coloured edge bands connect across shared edges into
 * ribbons, the finished wall holds, fades, and the next wall seeds itself.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TS = 64; // tile size, px
const IV = 16; // ms between tile landings
const SETTLE = 320; // ms of drop-and-fade as a tile seats
const HOLD = 2400; // ms the finished wall holds before fading
const FADE = 800; // ms the wall fades before the next cascade
const EDGE_BAND = 7; // width of the band drawn on each side of an edge, px (bands pair up)
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const statusEl = document.querySelector('[data-status]');
const countEl = document.querySelector('[data-count]');
const totalEl = document.querySelector('[data-total]');
const wallEl = document.querySelector('[data-wall]');

const EDGES = ['#b3502c', '#2e6f68', '#d9a13b', '#42507c'];
const FILLS = ['#f4efe2', '#efe9da', '#f7f3e8'];

let W = 1;
let H = 1;
let cols = 2;
let rowsN = 2;
let total = 4;

// Per-wall assignment.
let edgeL = new Uint8Array(1);
let edgeR = new Uint8Array(1);
let edgeT = new Uint8Array(1);
let edgeB = new Uint8Array(1);
let fillIdx = new Uint8Array(1);

let wall = 0;
let cascadeStart = 0;
let shownCount = -1;
let announced = false;
let seed = 1;
const rng = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cols = Math.ceil(W / TS);
  rowsN = Math.ceil(H / TS);
  total = cols * rowsN;
  edgeL = new Uint8Array(total);
  edgeR = new Uint8Array(total);
  edgeT = new Uint8Array(total);
  edgeB = new Uint8Array(total);
  fillIdx = new Uint8Array(total);
  totalEl.textContent = String(total).padStart(4, '0');
  assign();
  cascadeStart = performance.now() / 1000;
}

function assign() {
  for (let y = 0; y < rowsN; y++) {
    for (let x = 0; x < cols; x++) {
      const i = y * cols + x;
      edgeL[i] = x > 0 ? edgeR[i - 1] : (rng() * 4) | 0;
      edgeT[i] = y > 0 ? edgeB[i - cols] : (rng() * 4) | 0;
      edgeR[i] = (rng() * 4) | 0;
      edgeB[i] = (rng() * 4) | 0;
      fillIdx[i] = (rng() * 3) | 0;
    }
  }
}

function newCascade(now) {
  wall++;
  seed = 1000003 * wall + 11;
  assign();
  cascadeStart = now;
  announced = false;
  shownCount = -1;
  statusEl.textContent = 'matching edges';
  wallEl.textContent = String(wall);
}

function drawTile(i, x, y, alpha) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = FILLS[fillIdx[i]];
  ctx.fillRect(x, y, TS, TS);
  ctx.fillStyle = EDGES[edgeT[i]];
  ctx.fillRect(x, y, TS, EDGE_BAND);
  ctx.fillStyle = EDGES[edgeB[i]];
  ctx.fillRect(x, y + TS - EDGE_BAND, TS, EDGE_BAND);
  ctx.fillStyle = EDGES[edgeL[i]];
  ctx.fillRect(x, y, EDGE_BAND, TS);
  ctx.fillStyle = EDGES[edgeR[i]];
  ctx.fillRect(x + TS - EDGE_BAND, y, EDGE_BAND, TS);
  ctx.strokeStyle = 'rgba(26, 24, 20, 0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, TS - 2, TS - 2);
}

let last = performance.now() / 1000;

function frame() {
  const now = performance.now() / 1000;
  last = now;
  const t = (now - cascadeStart) * 1000;
  const fillEnd = total * IV + HOLD;
  let fadeAll = 1;
  if (t > fillEnd) {
    const k = (t - fillEnd) / FADE;
    if (k >= 1) {
      newCascade(now);
      return;
    }
    fadeAll = Math.max(0.12, 1 - k);
  }

  ctx.fillStyle = '#1a1814';
  ctx.fillRect(0, 0, W, H);
  // Faint dot lattice so the wall is never an empty frame, even at the restart instant.
  ctx.fillStyle = 'rgba(244, 239, 226, 0.07)';
  for (let y = 0; y < rowsN; y++) {
    for (let x = 0; x < cols; x++) ctx.fillRect(x * TS - 1, y * TS - 1, 2, 2);
  }

  let visible = 0;
  for (let i = 0; i < total; i++) {
    const local = t - i * IV;
    if (local < 0) break;
    visible = i + 1;
    const k = i === 0 ? 1 : Math.min(1, local / SETTLE);
    const ease = 1 - (1 - k) * (1 - k) * (1 - k);
    const x = (i % cols) * TS;
    const y = ((i / cols) | 0) * TS + (1 - ease) * 18;
    drawTile(i, x, y, k * fadeAll);
  }
  ctx.globalAlpha = 1;

  if (visible !== shownCount) {
    shownCount = visible;
    countEl.textContent = String(visible).padStart(4, '0');
  }
  if (!announced && visible === total && fadeAll === 1) {
    announced = true;
    statusEl.textContent = 'locked · edge-matched';
  }

  requestAnimationFrame(frame);
}

layout();
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
