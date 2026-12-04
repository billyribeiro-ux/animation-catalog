/**
 * Mosaic tile spiral. The incoming page's full-bleed artwork is cut into a grid of tiles,
 * each showing its own slice of the image. At rest every tile is flipped away; on click the
 * tiles flip face-up in a spiral that sweeps around the centre while it grows outward,
 * assembling the incoming page, and its caption follows a beat later. The restore flips
 * the tiles away in the same rotational direction.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 12; // tile columns
const ROWS = 7; // tile rows
const FLIP = 0.6; // seconds for one tile to flip face-up
const WAVE = 0.95; // seconds from the first tile's flip to the last tile's start
const SPIRAL = 0.62; // 0 = pure centre-out, 1 = pure clockwise sweep
const IMAGE = '/assets/abstract-01.jpg'; // artwork the tiles assemble
// ---------------------------------------------------------------------------------------------

const viewA = document.querySelector('[data-view-a]');
const viewB = document.querySelector('[data-view-b]');
const tilesWrap = document.querySelector('[data-tiles]');
const scrim = document.querySelector('[data-scrim]');
const shade = document.querySelector('[data-shade]');
const nextBtn = document.querySelector('[data-next]');
const backBtn = document.querySelector('[data-back]');
const copyEls = [...document.querySelectorAll('[data-copy-item]')];

// Build the grid. Each tile shows one slice of the artwork via background sprite math.
const tiles = [];
for (let row = 0; row < ROWS; row++) {
  for (let col = 0; col < COLS; col++) {
    const tile = document.createElement('div');
    tile.className = 'tile';
    tile.style.left = `${(col * 100) / COLS}%`;
    tile.style.top = `${(row * 100) / ROWS}%`;
    tile.style.width = `calc(${100 / COLS}% + 0.6px)`;
    tile.style.height = `calc(${100 / ROWS}% + 0.6px)`;
    tile.style.backgroundImage = `url('${IMAGE}')`;
    tile.style.backgroundSize = `${COLS * 100}% ${ROWS * 100}%`;
    tile.style.backgroundPosition = `${(col / (COLS - 1)) * 100}% ${(row / (ROWS - 1)) * 100}%`;
    tilesWrap.appendChild(tile);
    tiles.push(tile);
  }
}

// Spiral order: sweep around the centre while the radius grows, then sort the array so a
// plain stagger walks it in that order.
const cx = (COLS - 1) / 2;
const cy = (ROWS - 1) / 2;
const maxRadius = Math.hypot(cx, cy);
tiles
  .map((tile, index) => {
    const col = index % COLS;
    const row = Math.floor(index / COLS);
    const radius = Math.hypot(col - cx, row - cy) / maxRadius;
    const angle = (Math.atan2(row - cy, col - cx) + Math.PI) / (Math.PI * 2); // 0..1
    return { tile, key: angle * SPIRAL + radius * (1 - SPIRAL) };
  })
  .sort((a, b) => a.key - b.key)
  .forEach((meta, index) => (tiles[index] = meta.tile));

const order = tiles;
const reversed = [...order].reverse();
const stagger = WAVE / (order.length - 1);
gsap.set(order, { rotationY: 180 }); // backface hidden: every tile starts face-down
gsap.set(copyEls, { autoAlpha: 0, y: 30 }); // the room's caption waits below its tiles

let busy = false;

function go(dir) {
  if (busy) return;
  busy = true;
  gsap.set(viewA, { pointerEvents: 'none' });
  if (dir > 0) {
    gsap
      .timeline({
        onComplete: () => {
          busy = false;
        },
      })
      .to(shade, { opacity: 0.45, duration: 0.45, ease: 'power1.out' }, 0)
      .to(order, { rotationY: 0, duration: FLIP, ease: 'power2.out', stagger }, 0.05)
      .to(scrim, { opacity: 1, duration: 0.8, ease: 'power1.out' }, 0.35)
      .fromTo(
        copyEls,
        { y: 30, autoAlpha: 0 },
        { y: 0, autoAlpha: 1, duration: 0.6, ease: 'power3.out', stagger: 0.08, immediateRender: false },
        0.05 + WAVE + FLIP - 0.35
      );
  } else {
    gsap
      .timeline({
        onComplete: () => {
          busy = false;
          gsap.set(viewA, { pointerEvents: 'auto' });
        },
      })
      .to(copyEls, { autoAlpha: 0, y: 20, duration: 0.35, ease: 'power1.in', stagger: 0.05 }, 0)
      .to(reversed, { rotationY: -180, duration: FLIP, ease: 'power2.in', stagger }, 0.15)
      .to(scrim, { opacity: 0, duration: 0.6, ease: 'power1.out' }, 0.15 + WAVE * 0.5)
      .to(shade, { opacity: 0, duration: 0.6, ease: 'power1.out' }, 0.15 + WAVE + FLIP - 0.5);
  }
}

nextBtn.addEventListener('click', () => go(1));
backBtn.addEventListener('click', () => go(-1));
