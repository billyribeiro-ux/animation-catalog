/**
 * Tiled Diamond Flip Swap: two interleaved grids of diamond-clipped 3D tiles completely pave a
 * photographic frame and flip along a diagonal wave to swap cleanly between two plates.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PLATE_A = '/assets/abstract-01.jpg';
const PLATE_B = '/assets/abstract-05.jpg';
const COLS = 7; // diamond columns across the frame
const ROWS = 5; // diamond rows down the frame
const FLIP_DURATION = 1.0; // seconds for a single diamond to turn 180 degrees
const WAVE_SPREAD = 2.55; // total diagonal stagger duration across the full plate
const HOLD_SECONDS = 0.45; // pause on each completed plate before reversing
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const wrap = document.querySelector('[data-wrap]');
const board = document.querySelector('[data-board]');
const activeEl = document.querySelector('[data-active]');

let tiles = [];
let tl = null;

function buildGrid() {
  const width = Math.max(1, wrap.clientWidth);
  const height = Math.max(1, wrap.clientHeight);
  const cellW = width / COLS;
  const cellH = height / ROWS;

  const progress = tl ? tl.progress() : 0.0;
  if (tl) tl.kill();
  board.innerHTML = '';
  tiles = [];

  // Two interleaved diamond lattices cover 100% of the rectangle with zero gaps.
  const specs = [];
  for (let r = 0; r <= ROWS; r++) {
    for (let c = 0; c <= COLS; c++) {
      specs.push({ cx: c * cellW, cy: r * cellH, diag: c + r });
    }
  }
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      specs.push({ cx: (c + 0.5) * cellW, cy: (r + 0.5) * cellH, diag: c + r + 1 });
    }
  }

  const maxDiag = COLS + ROWS;
  const frag = document.createDocumentFragment();

  for (const spec of specs) {
    const left = spec.cx - cellW * 0.5;
    const top = spec.cy - cellH * 0.5;

    const tile = document.createElement('div');
    tile.className = 'tile';
    tile.style.left = `${left}px`;
    tile.style.top = `${top}px`;
    tile.style.width = `${cellW}px`;
    tile.style.height = `${cellH}px`;

    const front = document.createElement('div');
    front.className = 'face front';
    front.style.backgroundImage = `url('${PLATE_A}')`;
    front.style.backgroundSize = `${width}px ${height}px`;
    front.style.backgroundPosition = `${-left}px ${-top}px`;

    const back = document.createElement('div');
    back.className = 'face back';
    back.style.backgroundImage = `url('${PLATE_B}')`;
    back.style.backgroundSize = `${width}px ${height}px`;
    back.style.backgroundPosition = `${-left}px ${-top}px`;

    tile.append(front, back);
    frag.appendChild(tile);
    tiles.push({ el: tile, order: spec.diag / maxDiag });
  }

  board.appendChild(frag);

  const forwardEnd = WAVE_SPREAD + FLIP_DURATION;
  const reverseStart = forwardEnd + HOLD_SECONDS;
  const totalEnd = reverseStart + WAVE_SPREAD + FLIP_DURATION + HOLD_SECONDS;

  tl = gsap.timeline({
    repeat: -1,
    onUpdate() {
      const t = tl.time();
      if (t < 0.25) activeEl.textContent = 'PLATE 01 · MESH';
      else if (t < forwardEnd) activeEl.textContent = 'WAVE 01 -> 05';
      else if (t < reverseStart) activeEl.textContent = 'PLATE 05 · DUNES';
      else if (t < totalEnd - HOLD_SECONDS) activeEl.textContent = 'WAVE 05 -> 01';
      else activeEl.textContent = 'PLATE 01 · MESH';
    },
  });

  for (const item of tiles) {
    const atForward = item.order * WAVE_SPREAD;
    const atReverse = reverseStart + (1 - item.order) * WAVE_SPREAD;
    tl.to(item.el, { rotateY: 180, duration: FLIP_DURATION, ease: EASE }, atForward);
    tl.to(item.el, { rotateY: 0, duration: FLIP_DURATION, ease: EASE }, atReverse);
  }
  tl.set(board, { opacity: 1 }, totalEnd);
  tl.progress(progress);
}

buildGrid();
new ResizeObserver(buildGrid).observe(wrap);
