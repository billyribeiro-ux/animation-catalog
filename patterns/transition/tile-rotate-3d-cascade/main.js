/**
 * Tile rotate 3D cascade: builds a 5x3 grid of double-sided 3D tiles and rotates them 180 degrees
 * around the X-axis in a top-to-bottom wave to swap between two full-viewport scenes.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 5; // horizontal tile count
const ROWS = 3; // vertical tile count
const TILE_DURATION = 0.72; // seconds for each tile to rotate 180 degrees
const ROW_STAGGER = 0.12; // seconds between successive rows in the wave
const COL_STAGGER = 0.025; // subtle left-to-right offset within each row
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const tplA = document.querySelector('[data-tpl-a]');
const tplB = document.querySelector('[data-tpl-b]');
const trigger = document.querySelector('[data-trigger]');
const status = document.querySelector('[data-status]');

const tiles = [];

for (let row = 0; row < ROWS; row++) {
  for (let col = 0; col < COLS; col++) {
    const tile = document.createElement('div');
    tile.className = 'tile';

    const front = document.createElement('div');
    front.className = 'face face-front';
    const sliceA = document.createElement('div');
    sliceA.className = 'slice';
    sliceA.style.left = `${-col * (100 / COLS)}vw`;
    sliceA.style.top = `${-row * (100 / ROWS)}vh`;
    sliceA.appendChild(tplA.content.cloneNode(true));
    front.appendChild(sliceA);

    const back = document.createElement('div');
    back.className = 'face face-back';
    const sliceB = document.createElement('div');
    sliceB.className = 'slice';
    sliceB.style.left = `${-col * (100 / COLS)}vw`;
    sliceB.style.top = `${-row * (100 / ROWS)}vh`;
    sliceB.appendChild(tplB.content.cloneNode(true));
    back.appendChild(sliceB);

    tile.append(front, back);
    grid.appendChild(tile);
    tiles.push({ el: tile, row, col });
  }
}

let flipped = false;
let busy = false;

function toggle() {
  if (busy) return;
  busy = true;
  flipped = !flipped;
  trigger.textContent = flipped ? 'Return to Board 01' : 'Flip Matrix';
  status.textContent = flipped ? 'BOARD 02' : 'BOARD 01';

  const tl = gsap.timeline({
    onComplete: () => {
      busy = false;
    },
  });

  tiles.forEach(({ el, row, col }) => {
    const delay = row * ROW_STAGGER + col * COL_STAGGER;
    tl.to(el, {
      rotationX: flipped ? -180 : 0,
      duration: TILE_DURATION,
      ease: EASE,
    }, delay);
  });
}

trigger.addEventListener('click', toggle);
