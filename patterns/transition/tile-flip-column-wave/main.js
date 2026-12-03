/**
 * Tile flip column wave transition.
 * A 6x4 grid of 3D tiles flips column-by-column around the Y-axis to swap between two full-bleed
 * artwork views while crossfading their editorial captions.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 6;
const ROWS = 4;
const TILE_DURATION = 1.05; // seconds for a single tile to rotate 180deg
const COL_STAGGER = 0.16; // seconds between successive columns
const ROW_STAGGER = 0.03; // subtle vertical ripple inside each column
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const copyA = document.querySelector('[data-copy-a]');
const copyB = document.querySelector('[data-copy-b]');
const trigger = document.querySelector('[data-trigger]');

const tiles = [];
for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    const tile = document.createElement('div');
    tile.className = 'tile';
    const posX = `${(c / (COLS - 1)) * 100}%`;
    const posY = `${(r / (ROWS - 1)) * 100}%`;

    const faceA = document.createElement('div');
    faceA.className = 'face face-a';
    faceA.style.backgroundPosition = `${posX} ${posY}`;

    const faceB = document.createElement('div');
    faceB.className = 'face face-b';
    faceB.style.backgroundPosition = `${posX} ${posY}`;

    tile.append(faceA, faceB);
    grid.appendChild(tile);
    tiles.push({ el: tile, col: c, row: r });
  }
}

let flipped = false;
let busy = false;

function toggle() {
  if (busy) return;
  busy = true;
  flipped = !flipped;

  const targetAngle = flipped ? 180 : 0;
  const tl = gsap.timeline({
    onComplete() {
      trigger.textContent = flipped ? 'Flip Back' : 'Flip Column Wave';
      busy = false;
    },
  });

  tiles.forEach(({ el, col, row }) => {
    const delay = col * COL_STAGGER + row * ROW_STAGGER;
    tl.to(el, { rotateY: targetAngle, duration: TILE_DURATION, ease: EASE }, delay);
  });

  const mid = ((COLS - 1) * COL_STAGGER + TILE_DURATION) * 0.45;
  tl.to(copyA, { opacity: flipped ? 0 : 1, duration: 0.45, ease: 'power2.out' }, flipped ? mid * 0.4 : mid)
    .to(copyB, { opacity: flipped ? 1 : 0, duration: 0.45, ease: 'power2.out' }, flipped ? mid : mid * 0.4);
}

trigger.addEventListener('click', toggle);
