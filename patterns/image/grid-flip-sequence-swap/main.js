/**
 * Grid flip sequence swap: a 5x4 grid of double-sided image tiles flips 180 degrees in a
 * selectable sequence (diagonal wave, row scan, or spiral) to swap between plates on click.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 5; // columns in the tile grid
const ROWS = 4; // rows in the tile grid
const TILE_DURATION = 0.7; // seconds for a single tile to rotate 180 degrees
const SEQUENCE_SPAN = 1.1; // seconds from first tile starting to last tile starting
const EASE = 'power2.inOut'; // flip curve keeping mid-turn perspective readable
const PLATES = [
  {
    src: '/assets/abstract-03.jpg',
    title: 'Kinetic<br /><em>Stripes</em>',
    caption: 'Twenty double-sided tiles flip 180° along a sequential wave to swap from one photograph to the next without cutting the frame.',
  },
  {
    src: '/assets/abstract-05.jpg',
    title: 'Golden<br /><em>Dunes</em>',
    caption: 'Each tile flips around its vertical axis in ordered delay, carrying a warm wave of light cleanly across the dark grid.',
  },
  {
    src: '/assets/abstract-07.jpg',
    title: 'Orbital<br /><em>Rings</em>',
    caption: 'Back and front faces alternate on every turn so repeated clicks advance continuously through the series without flicker.',
  },
];
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const swapBtn = document.querySelector('[data-swap]');
const titleEl = document.querySelector('[data-title]');
const captionEl = document.querySelector('[data-caption]');
const counterEl = document.querySelector('[data-counter]');
const orderLabel = document.querySelector('[data-order-label]');
const modeButtons = [...document.querySelectorAll('[data-mode]')];

PLATES.forEach((plate) => {
  const preload = new Image();
  preload.src = plate.src;
});

grid.style.gridTemplateColumns = `repeat(${COLS}, 1fr)`;
grid.style.gridTemplateRows = `repeat(${ROWS}, 1fr)`;

function spiralIndex(rows, cols) {
  const order = Array.from({ length: rows }, () => Array(cols).fill(0));
  let top = 0;
  let bottom = rows - 1;
  let left = 0;
  let right = cols - 1;
  let step = 0;
  while (top <= bottom && left <= right) {
    for (let c = left; c <= right; c++) order[top][c] = step++;
    top++;
    for (let r = top; r <= bottom; r++) order[r][right] = step++;
    right--;
    if (top <= bottom) {
      for (let c = right; c >= left; c--) order[bottom][c] = step++;
      bottom--;
    }
    if (left <= right) {
      for (let r = bottom; r >= top; r--) order[r][left] = step++;
      left++;
    }
  }
  return order;
}

const spiral = spiralIndex(ROWS, COLS);
const tiles = [];

for (let row = 0; row < ROWS; row++) {
  for (let col = 0; col < COLS; col++) {
    const tile = document.createElement('div');
    tile.className = 'tile';

    const card = document.createElement('div');
    card.className = 'tile-card';

    const pos = `${(col / (COLS - 1)) * 100}% ${(row / (ROWS - 1)) * 100}%`;
    const size = `${COLS * 100}% ${ROWS * 100}%`;

    const front = document.createElement('div');
    front.className = 'face face-front';
    front.style.backgroundImage = `url('${PLATES[0].src}')`;
    front.style.backgroundSize = size;
    front.style.backgroundPosition = pos;

    const back = document.createElement('div');
    back.className = 'face face-back';
    back.style.backgroundImage = `url('${PLATES[1].src}')`;
    back.style.backgroundSize = size;
    back.style.backgroundPosition = pos;

    card.append(front, back);
    tile.appendChild(card);
    grid.appendChild(tile);

    tiles.push({
      card,
      front,
      back,
      row,
      col,
      diag: row + col,
      linear: row * COLS + col,
      spiral: spiral[row][col],
    });
  }
}

let plateIndex = 0;
let turns = 0;
let mode = 'diagonal';
let activeTimeline = null;

function rankFor(tile) {
  if (mode === 'row') return tile.linear / (COLS * ROWS - 1);
  if (mode === 'spiral') return tile.spiral / (COLS * ROWS - 1);
  return (tile.diag + tile.col * 0.12) / (ROWS + COLS - 2 + (COLS - 1) * 0.12);
}

function swapPlate() {
  if (activeTimeline && activeTimeline.isActive()) {
    activeTimeline.progress(1);
  }
  const nextIndex = (plateIndex + 1) % PLATES.length;
  turns += 1;
  const targetFace = turns % 2 === 1 ? 'back' : 'front';
  const nextPlate = PLATES[nextIndex];

  tiles.forEach((tile) => {
    tile[targetFace].style.backgroundImage = `url('${nextPlate.src}')`;
  });

  plateIndex = nextIndex;
  titleEl.innerHTML = nextPlate.title;
  captionEl.textContent = nextPlate.caption;
  counterEl.textContent = `${String(plateIndex + 1).padStart(2, '0')} / ${String(PLATES.length).padStart(2, '0')}`;

  const targetAngle = turns * 180;
  const tl = gsap.timeline();
  tiles.forEach((tile) => {
    const delay = rankFor(tile) * SEQUENCE_SPAN;
    tl.to(tile.card, { rotateY: targetAngle, duration: TILE_DURATION, ease: EASE }, delay);
  });
  activeTimeline = tl;
}

swapBtn.addEventListener('click', swapPlate);

modeButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    mode = btn.dataset.mode;
    modeButtons.forEach((b) => b.classList.toggle('active', b === btn));
    orderLabel.textContent = `Order · ${mode[0].toUpperCase()}${mode.slice(1)}`;
  });
});
