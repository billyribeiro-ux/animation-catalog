/**
 * Mosaic shuffle reassemble.
 *
 * A 4x3 grid of photograph tiles begins with six neighboring pairs transposed. One scrubbed
 * ScrollTrigger driver smoothly swaps each pair back into its home slot along subtle crossing
 * arcs before closing tile seams completely at 100%.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 4; // columns in the tile grid
const ROWS = 3; // rows in the tile grid
const SCRUB = 0.7; // seconds tile motion lags behind scroll
const IMAGE_SRC = '/assets/abstract-03.jpg'; // photograph sliced into 4x3 tiles
const PAIRS = [
  [0, 1],
  [2, 6],
  [3, 7],
  [4, 8],
  [5, 9],
  [10, 11],
]; // six neighboring tile index pairs that swap back home
const STAGGER_SPAN = 0.34; // fraction of scroll progress separating earliest and latest pair swaps
// ---------------------------------------------------------------------------------------------

const board = document.querySelector('[data-board]');
const readout = document.querySelector('[data-readout]');
const phaseEl = document.querySelector('[data-phase]');

// Map every tile index to its starting swapped partner index and pair rank.
const partnerOf = new Array(COLS * ROWS).fill(0);
const pairRankOf = new Array(COLS * ROWS).fill(0);
const isLeader = new Array(COLS * ROWS).fill(false);

PAIRS.forEach(([a, b], rank) => {
  partnerOf[a] = b;
  partnerOf[b] = a;
  pairRankOf[a] = rank;
  pairRankOf[b] = rank;
  isLeader[a] = true;
});

const tiles = [];
const state = { progress: 0 };

for (let i = 0; i < COLS * ROWS; i++) {
  const el = document.createElement('div');
  el.className = 'tile';

  const img = document.createElement('img');
  img.src = IMAGE_SRC;
  img.alt = i === 0 ? 'Geometric striped composition' : '';
  el.appendChild(img);

  const badge = document.createElement('span');
  badge.className = 'tile-index';
  badge.textContent = String(i + 1).padStart(2, '0');
  el.appendChild(badge);

  board.appendChild(el);
  tiles.push({ el, img, badge, index: i, col: i % COLS, row: Math.floor(i / COLS) });
}

let boardW = 1;
let boardH = 1;
let colXs = [];
let rowYs = [];

function measure() {
  boardW = Math.max(1, board.clientWidth);
  boardH = Math.max(1, board.clientHeight);
  colXs = Array.from({ length: COLS + 1 }, (_, c) => Math.round((c / COLS) * boardW));
  rowYs = Array.from({ length: ROWS + 1 }, (_, r) => Math.round((r / ROWS) * boardH));

  tiles.forEach((tile) => {
    const x = colXs[tile.col];
    const y = rowYs[tile.row];
    const w = colXs[tile.col + 1] - x;
    const h = rowYs[tile.row + 1] - y;
    tile.homeX = x;
    tile.homeY = y;
    tile.el.style.width = `${w}px`;
    tile.el.style.height = `${h}px`;
    tile.img.style.width = `${boardW}px`;
    tile.img.style.height = `${boardH}px`;
    tile.img.style.left = `${-x}px`;
    tile.img.style.top = `${-y}px`;
  });

  render();
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function render() {
  const p = state.progress;
  const swapDur = 1 - STAGGER_SPAN;

  readout.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
  phaseEl.textContent = p < 0.08 ? 'SHUFFLED' : p > 0.94 ? 'LOCKED' : 'SWAPPING';

  const seamAlpha = Math.max(0, 1 - Math.max(0, (p - 0.82) / 0.18));
  const badgeAlpha = Math.max(0, 1 - Math.max(0, (p - 0.72) / 0.22));

  tiles.forEach((tile) => {
    const partner = tiles[partnerOf[tile.index]];
    const rank = pairRankOf[tile.index];
    const delay = (rank / Math.max(1, PAIRS.length - 1)) * STAGGER_SPAN;
    const localT = Math.max(0, Math.min(1, (p - delay) / swapDur));
    const eased = easeInOutCubic(localT);

    // Move from partner slot back to home slot with a subtle orthogonal bow mid-swap.
    const fromX = partner.homeX;
    const fromY = partner.homeY;
    const dx = tile.homeX - fromX;
    const dy = tile.homeY - fromY;
    const arc = Math.sin(localT * Math.PI);
    const dir = isLeader[tile.index] ? 1 : -1;

    // Perpendicular lift during crossing so the two swapping tiles clearly pass each other.
    const crossX = dy !== 0 ? dir * arc * 16 : 0;
    const crossY = dx !== 0 ? dir * arc * 16 : 0;

    const curX = fromX + dx * eased + crossX;
    const curY = fromY + dy * eased + crossY;
    const scale = 1 - seamAlpha * 0.025 + (isLeader[tile.index] ? arc * 0.045 : -arc * 0.02);

    tile.el.style.zIndex = String(isLeader[tile.index] && arc > 0.05 ? 4 : 2);
    tile.el.style.transform = `translate3d(${curX.toFixed(2)}px, ${curY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
    tile.el.style.boxShadow =
      arc > 0.05 && isLeader[tile.index]
        ? `0 18px 36px rgba(25, 22, 19, ${(arc * 0.36).toFixed(3)}), inset 0 0 0 1.5px rgba(245, 242, 235, ${(0.55 * seamAlpha).toFixed(3)})`
        : `inset 0 0 0 1.5px rgba(245, 242, 235, ${(0.45 * seamAlpha).toFixed(3)})`;
    tile.badge.style.opacity = badgeAlpha.toFixed(3);
  });
}

new ResizeObserver(measure).observe(board);
measure();

gsap.to(state, {
  progress: 1,
  ease: 'none',
  onUpdate: render,
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
