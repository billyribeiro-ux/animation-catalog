/**
 * Multi-select deck drag.
 *
 * Tiles are toggled into the selection with a click; dragging any selected tile moves the whole
 * group. The pressed tile leads while the followers chase it with decreasing stiffness and a
 * small cascade offset, so the group reads as a stacked deck, and the whole stack tilts with the
 * drag's velocity. On release the deck deals itself back into its grid slots.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TILE_W = 240; // tile width in px
const TILE_H = 190; // tile height used for grid spacing
const GAP = 24; // grid gap
const PAD = 48; // minimum grid inset
const DECK_STEP_X = 16; // px each follower trails behind the leader
const DECK_STEP_Y = 12;
const VEL_TILT = 0.013; // degrees of tilt per px/s of drag velocity
const MAX_TILT = 9; // clamp on the velocity tilt
const PICKUP = 30; // stiffness of the pressed tile (near-direct)
const CHASE = 13; // stiffness of the first follower; later ones trail further
// ---------------------------------------------------------------------------------------------

import gsap from 'gsap';

const ASSETS = [
  ['abstract-01', 'Mesh gradient', '2.0 MB', false],
  ['abstract-02', 'Dune study', '1.8 MB', true],
  ['abstract-03', 'Stripe field', '2.4 MB', true],
  ['abstract-05', 'Ridge layers', '1.2 MB', false],
  ['abstract-07', 'Ellipse pool', '3.1 MB', false],
  ['abstract-04', 'Halftone dusk', '1.6 MB', true],
  ['abstract-06', 'Glitch bars', '0.9 MB', false],
  ['abstract-08', 'Mosaic test', '2.7 MB', false],
];

const board = document.querySelector('[data-board]');
const countEl = document.querySelector('[data-count]');
const countN = document.querySelector('[data-count-n]');

const tiles = ASSETS.map(([asset, name, size, selected], i) => {
  const tile = document.createElement('div');
  tile.className = 'tile' + (selected ? ' is-selected' : '') + (selected && i === 1 ? ' is-lead' : '');
  tile.dataset.tile = '';
  tile.innerHTML = `<div class="ph"><img src="/assets/${asset}.jpg" alt="" /></div><div class="meta"><b>${name}</b><span>${size}</span></div><div class="check">✓</div>`;
  board.appendChild(tile);
  return tile;
});

let selected = tiles.filter((tile) => tile.classList.contains('is-selected'));
const ranks = new Map();
const rankTiles = () => {
  ranks.clear();
  selected.forEach((tile, i) => ranks.set(tile, i));
  tiles.forEach((tile) => tile.classList.toggle('is-lead', tile === selected[0]));
};
rankTiles();
countN.textContent = selected.length;

// Grid homes, recomputed on resize; tiles sit at their home via gsap x/y.
let homes = [];
const layout = () => {
  const bw = board.clientWidth;
  const bh = board.clientHeight;
  const cols = Math.max(2, Math.floor((bw - PAD * 2 + GAP) / (TILE_W + GAP)));
  const rows = Math.ceil(tiles.length / cols);
  const ox = Math.max(PAD, (bw - (cols * TILE_W + (cols - 1) * GAP)) / 2);
  const oy = Math.max(PAD, (bh - (rows * TILE_H + (rows - 1) * GAP)) / 2);
  homes = tiles.map((tile, i) => ({ x: ox + (i % cols) * (TILE_W + GAP), y: oy + Math.floor(i / cols) * (TILE_H + GAP) }));
  if (!st.dragging) tiles.forEach((tile, i) => gsap.set(tile, { x: homes[i].x, y: homes[i].y }));
};

const st = { dragging: false, pressTile: null, moved: 0, sx: 0, sy: 0, originX: 0, originY: 0, x: 0, y: 0, prevX: 0, vel: 0 };
const cur = new Map(); // tile -> {x, y, r} live position while dragging
const syncCur = () => {
  selected.forEach((tile) => {
    cur.set(tile, { x: gsap.getProperty(tile, 'x'), y: gsap.getProperty(tile, 'y'), r: gsap.getProperty(tile, 'rotation') });
  });
};

board.addEventListener('pointerdown', (event) => {
  const tile = event.target.closest('[data-tile]');
  if (!tile) return;
  event.preventDefault();
  board.setPointerCapture(event.pointerId);
  st.pressTile = tile;
  st.moved = 0;
  st.sx = event.clientX;
  st.sy = event.clientY;
  if (!selected.includes(tile)) return; // a press on an unselected tile is a future toggle
  rankTiles();
  st.dragging = true;
  syncCur();
  const grabbed = cur.get(tile);
  st.originX = grabbed.x;
  st.originY = grabbed.y;
  st.x = grabbed.x;
  st.y = grabbed.y;
  st.prevX = st.x;
  st.vel = 0;
  board.classList.add('dragging');
  countEl.classList.add('live');
  selected.forEach((t) => {
    t.style.zIndex = String(40 - ranks.get(t) * 2);
  });
});

board.addEventListener('pointermove', (event) => {
  if (!st.dragging) return;
  st.moved = Math.max(st.moved, Math.hypot(event.clientX - st.sx, event.clientY - st.sy));
  // The leader's target is its grab-time origin plus the pointer delta — never its live,
  // lagging position, or the follower lag feeds back into the target and runs away.
  st.x = st.originX + (event.clientX - st.sx);
  st.y = st.originY + (event.clientY - st.sy);
});

gsap.ticker.add((time, deltaMS) => {
  if (!st.dragging) return;
  const dt = Math.min(0.05, Math.max(deltaMS, 1) / 1000);
  const vx = (st.x - st.prevX) / dt;
  st.prevX = st.x;
  st.vel += (vx - st.vel) * (1 - Math.exp(-dt * 8));
  const tilt = gsap.utils.clamp(-MAX_TILT, MAX_TILT, st.vel * VEL_TILT);
  selected.forEach((tile) => {
    const rank = ranks.get(tile);
    const c = cur.get(tile);
    const tx = st.x + rank * DECK_STEP_X;
    const ty = st.y + rank * DECK_STEP_Y;
    const stiff = rank === 0 ? PICKUP : Math.max(6, CHASE - rank * 3);
    const k = 1 - Math.exp(-dt * stiff);
    c.x += (tx - c.x) * k;
    c.y += (ty - c.y) * k;
    const base = rank === 0 ? 0 : (rank % 2 ? -1 : 1) * (2.5 + rank * 0.6);
    c.r += (tilt * (1 - rank * 0.18) + base - c.r) * (1 - Math.exp(-dt * 10));
    gsap.set(tile, { x: c.x, y: c.y, rotation: c.r });
  });
});

const toggle = (tile) => {
  selected = selected.includes(tile) ? selected.filter((t) => t !== tile) : selected.concat(tile);
  tile.classList.toggle('is-selected');
  rankTiles();
  countN.textContent = selected.length;
};

const dealBack = () => {
  selected.forEach((tile, i) => {
    const home = homes[tiles.indexOf(tile)];
    gsap.to(tile, { x: home.x, y: home.y, rotation: 0, duration: 0.65, ease: 'power3.inOut', delay: i * 0.04 });
  });
};

board.addEventListener('pointerup', () => {
  const tile = st.pressTile;
  const wasDragging = st.dragging;
  st.dragging = false;
  st.pressTile = null;
  board.classList.remove('dragging');
  countEl.classList.remove('live');
  if (!tile) return;
  if (st.moved < 6) {
    toggle(tile);
    return;
  }
  if (wasDragging && selected.includes(tile)) dealBack();
});
board.addEventListener('pointercancel', () => {
  st.dragging = false;
  st.pressTile = null;
  board.classList.remove('dragging');
  countEl.classList.remove('live');
});

layout();
window.addEventListener('resize', layout);
