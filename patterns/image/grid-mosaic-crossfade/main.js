/**
 * Grid mosaic crossfade. The stage is a wall of tiles, each showing a slice sampled from one
 * of six other artworks, so it reads as a mismatched mosaic. The full photograph sits hidden
 * behind the patches, one true slice per tile. Hovering crossfades every tile from its patch
 * to its slice, in a wave that spreads from wherever the pointer entered; leaving fades the
 * mosaic back.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 12; // tiles across
const ROWS = 7; // tiles down
const REVEALED = '/assets/abstract-07.jpg'; // the photograph the mosaic resolves into
const PATCHES = [
  '/assets/abstract-01.jpg',
  '/assets/abstract-03.jpg',
  '/assets/abstract-04.jpg',
  '/assets/abstract-05.jpg',
  '/assets/abstract-06.jpg',
  '/assets/abstract-08.jpg',
]; // where the mismatched patches come from
const MAX_DELAY = 0.75; // seconds for the crossfade wave to reach the farthest tile
const CELL_FADE = 1.25; // seconds one tile takes to crossfade
const RECOVER = 0.9; // seconds the mosaic takes to come back after the pointer leaves
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-mosaic]');
const hint = document.querySelector('[data-hint]');

// Seeded so the patchwork is the same on every load.
let seed = 99173;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

let cells = [];

function build() {
  cells.forEach(({ el }) => el.remove());
  cells = [];
  const w = stage.clientWidth / COLS;
  const h = stage.clientHeight / ROWS;
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.style.left = `${col * w}px`;
      cell.style.top = `${row * h}px`;
      cell.style.width = `${w + 0.5}px`;
      cell.style.height = `${h + 0.5}px`;

      // The patch: a random slice of a random other artwork, on a 3×3 sampling grid.
      const patch = document.createElement('div');
      patch.className = 'patch';
      const sx = Math.floor(random() * 3);
      const sy = Math.floor(random() * 3);
      patch.style.backgroundImage = `url(${PATCHES[Math.floor(random() * PATCHES.length)]})`;
      patch.style.backgroundSize = '300% 300%';
      patch.style.backgroundPosition = `${(sx / 2) * 100}% ${(sy / 2) * 100}%`;

      // The photograph's own slice for this cell, hidden under the patch.
      const photo = document.createElement('div');
      photo.className = 'photo';
      photo.style.backgroundImage = `url(${REVEALED})`;
      photo.style.backgroundSize = `${COLS * 100}% ${ROWS * 100}%`;
      photo.style.backgroundPosition = `${(col / (COLS - 1)) * 100}% ${(row / (ROWS - 1)) * 100}%`;

      cell.append(patch, photo);
      stage.appendChild(cell);
      cells.push({ el: cell, photo, col, row });
    }
  }
}
build();
window.addEventListener('resize', build);

stage.addEventListener('mouseenter', (event) => {
  const box = stage.getBoundingClientRect();
  const ox = event.clientX - box.left;
  const oy = event.clientY - box.top;
  const reach = Math.hypot(box.width, box.height);
  gsap.to(hint, { autoAlpha: 0, duration: 0.35, ease: 'power1.out' });
  cells.forEach(({ photo, col, row }) => {
    const cx = ((col + 0.5) / COLS) * box.width;
    const cy = ((row + 0.5) / ROWS) * box.height;
    const delay = (Math.hypot(cx - ox, cy - oy) / reach) * MAX_DELAY;
    gsap.killTweensOf(photo);
    gsap.to(photo, { opacity: 1, duration: CELL_FADE, ease: 'power2.inOut', delay });
  });
});

stage.addEventListener('mouseleave', () => {
  gsap.to(hint, { autoAlpha: 1, duration: 0.4, ease: 'power1.out' });
  cells.forEach(({ photo }) => {
    gsap.killTweensOf(photo);
    gsap.to(photo, { opacity: 0, duration: RECOVER, ease: 'power2.out', delay: random() * 0.12 });
  });
});
