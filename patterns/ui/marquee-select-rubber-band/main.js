/**
 * Rubber-band selection.
 *
 * Pressing the board anchors a selection band; as it is dragged, every tile whose centre falls
 * inside the band lights up immediately and the floating count chip rides the band's top edge.
 * The band keeps a minimum height so a horizontal sweep still reads as a proper rectangle.
 * Releasing keeps the pick-up; the next press starts a fresh band, like a real file browser.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BAND_MIN_H = 380; // px: shortest the band is ever drawn
// ---------------------------------------------------------------------------------------------

const THUMBS = [
  ['abstract-01', 'mesh-001', '1600×1000'],
  ['abstract-02', 'dune-014', '1600×1000'],
  ['abstract-03', 'stripe-007', '1600×1000'],
  ['abstract-04', 'halftone-031', '1600×1000'],
  ['depth-color', 'ridge-002', '2048×1280'],
  ['abstract-05', 'dunes-045', '1600×1000'],
  ['abstract-06', 'glitch-102', '1600×1000'],
  ['abstract-07', 'ellipse-020', '1600×1000'],
  ['abstract-08', 'mosaic-011', '1600×1000'],
  ['abstract-03', 'stripe-012', '1600×1000'],
  ['abstract-05', 'dune-029', '1600×1000'],
  ['abstract-07', 'ellipse-034', '1600×1000'],
];

const board = document.querySelector('[data-board]');
const grid = document.querySelector('[data-grid]');
const bandEl = document.querySelector('[data-band]');
const chipEl = document.querySelector('[data-chip]');
const statusEl = document.querySelector('[data-status]');

const tiles = THUMBS.map(([asset, name, dim]) => {
  const tile = document.createElement('div');
  tile.className = 'tile';
  tile.innerHTML = `<div class="ph"><img src="/assets/${asset}.jpg" alt="" /></div><div class="meta"><b>${name}</b><span>${dim}</span></div><div class="check">✓</div>`;
  grid.appendChild(tile);
  return tile;
});

// Tile centres in board coordinates, refreshed on drag start and resize.
let centers = [];
const measure = () => {
  const br = board.getBoundingClientRect();
  centers = tiles.map((tile) => {
    const r = tile.getBoundingClientRect();
    return { x: r.left - br.left + r.width / 2, y: r.top - br.top + r.height / 2 };
  });
};
measure();
window.addEventListener('resize', measure);

let drag = null;

const draw = (px, py) => {
  const br = board.getBoundingClientRect();
  const left = Math.min(drag.ax, px) - br.left;
  const width = Math.abs(px - drag.ax);
  const midY = Math.min(drag.ay, py) - br.top + Math.abs(py - drag.ay) / 2;
  const height = Math.max(Math.abs(py - drag.ay), BAND_MIN_H);
  const top = midY - height / 2;
  bandEl.style.left = `${left}px`;
  bandEl.style.top = `${top}px`;
  bandEl.style.width = `${width}px`;
  bandEl.style.height = `${height}px`;
  let n = 0;
  tiles.forEach((tile, i) => {
    const c = centers[i];
    const hit = c.x >= left && c.x <= left + width && c.y >= top && c.y <= top + height;
    tile.classList.toggle('lit', hit);
    if (hit) n += 1;
  });
  chipEl.textContent = `${n} selected`;
  chipEl.style.left = `${left + width / 2}px`;
  chipEl.style.top = `${Math.max(10, top - 6)}px`;
  statusEl.textContent = `${n} of ${tiles.length} stills selected`;
};

board.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  board.setPointerCapture(event.pointerId);
  measure();
  tiles.forEach((tile) => tile.classList.remove('lit'));
  drag = { ax: event.clientX, ay: event.clientY };
  board.classList.add('banding');
  bandEl.classList.add('on');
  chipEl.classList.add('on');
  draw(event.clientX, event.clientY);
});

board.addEventListener('pointermove', (event) => {
  if (drag) draw(event.clientX, event.clientY);
});

const release = () => {
  drag = null;
  board.classList.remove('banding');
  bandEl.classList.remove('on');
  chipEl.classList.remove('on');
};
board.addEventListener('pointerup', release);
board.addEventListener('pointercancel', release);
