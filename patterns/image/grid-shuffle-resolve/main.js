/**
 * Grid shuffle resolve. The photograph is cut into a grid of tiles; each tile starts at the
 * slot of another tile (a seeded permutation, like a sliding puzzle) and slightly shrunk so
 * the seams read. A scroll-scrubbed timeline glides every tile to its own slot in a wave
 * from the centre outwards, until the grid closes and the picture reads whole.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 8; // tiles across
const ROWS = 5; // tiles down
const IMAGE = '/assets/depth-color.jpg'; // the photograph the grid resolves into
const SCRUB = 0.7; // seconds the tiles lag behind the scroll
const WAVE_SPREAD = 0.3; // share of the timeline the resolve wave takes to cross the grid
const EASE = 'power3.inOut'; // how each tile travels home
const SCRAMBLE_SCALE = 0.93; // tiles start slightly shrunk so the seams read
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const value = document.querySelector('[data-value]');
const fill = document.querySelector('[data-fill]');
const state = document.querySelector('[data-state]');

// Build the grid: each tile shows exactly its own slice of the photograph.
const tiles = [];
for (let row = 0; row < ROWS; row++) {
  for (let col = 0; col < COLS; col++) {
    const tile = document.createElement('div');
    tile.className = 'tile';
    tile.style.width = `${100 / COLS}%`;
    tile.style.height = `${100 / ROWS}%`;
    tile.style.left = `${(col * 100) / COLS}%`;
    tile.style.top = `${(row * 100) / ROWS}%`;
    tile.style.backgroundImage = `url(${IMAGE})`;
    tile.style.backgroundSize = `${COLS * 100}% ${ROWS * 100}%`;
    tile.style.backgroundPosition = `${(col / (COLS - 1)) * 100}% ${(row / (ROWS - 1)) * 100}%`;
    stage.appendChild(tile);
    tiles.push(tile);
  }
}

// Seeded Fisher–Yates so the scattered arrangement is identical on every load.
let seed = 77003;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const order = tiles.map((_, index) => index);
for (let i = order.length - 1; i > 0; i--) {
  const j = Math.floor(random() * (i + 1));
  [order[i], order[j]] = [order[j], order[i]];
}

// A tile starts where the tile it was swapped with lives, so the plate still shows the whole
// picture, cut up. Set the scattered state before the timeline exists — the timeline only moves.
tiles.forEach((tile, index) => {
  const from = order[index];
  const dx = ((from % COLS) - (index % COLS)) * 100;
  const dy = (Math.floor(from / COLS) - Math.floor(index / COLS)) * 100;
  gsap.set(tile, { xPercent: dx, yPercent: dy, scale: SCRAMBLE_SCALE });
});

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const percent = Math.round(self.progress * 100);
      value.textContent = String(percent).padStart(3, '0');
      gsap.set(fill, { scaleX: self.progress });
      state.textContent = percent < 4 ? 'Scattered' : percent > 96 ? 'Resolved' : 'Resolving';
    },
  },
});

// Total duration is 1 by construction: the wave reaches the last tile exactly at the end.
timeline.to(
  tiles,
  {
    xPercent: 0,
    yPercent: 0,
    scale: 1,
    duration: 1 - WAVE_SPREAD,
    ease: EASE,
    stagger: { each: WAVE_SPREAD / (tiles.length - 1), grid: [ROWS, COLS], from: 'center' },
  },
  0
);
