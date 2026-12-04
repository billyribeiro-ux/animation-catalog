/**
 * Tile wall wave flip.
 *
 * A 5x4 wall of mounted photo tiles, every tile showing its slice of exposure A on the
 * front and the mirrored slice of exposure B on its back. The scroll drives one diagonal
 * wave: each tile's flip is keyed to its column-plus-row position, so a band of tiles is
 * always mid-turn while the wall changes exposure.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the wave lags behind the scroll
const TURN = -180; // degrees one tile flips through
const WAVE = 0.62; // share of the scroll the wave front takes to cross the wall
const FLIP = 0.3; // share of the scroll a single tile spends turning
const COLS = 5;
const ROWS = 4;
const TILE = 140; // must match .grid tile size in the CSS
const GAP = 10; // must match .grid gap in the CSS
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    const tile = document.createElement('div');
    tile.className = 'tile';
    tile.dataset.col = c;
    tile.dataset.row = r;
    tile.innerHTML = '<div class="tf"></div><div class="tb"></div>';
    grid.appendChild(tile);
  }
}

const tiles = [...grid.children];

// Front faces cut exposure A at their own grid position; back faces cut exposure B at the
// mirrored column, which is what lands upright once the tile has spun half a turn.
const layout = () => {
  const gridWidth = COLS * TILE + (COLS - 1) * GAP;
  const gridHeight = ROWS * TILE + (ROWS - 1) * GAP;
  const size = `${gridWidth}px ${gridHeight}px`;
  tiles.forEach((tile) => {
    const c = Number(tile.dataset.col);
    const r = Number(tile.dataset.row);
    const front = tile.querySelector('.tf');
    const back = tile.querySelector('.tb');
    front.style.backgroundSize = size;
    front.style.backgroundPosition = `${-c * (TILE + GAP)}px ${-r * (TILE + GAP)}px`;
    back.style.backgroundSize = size;
    back.style.backgroundPosition = `${-(COLS - 1 - c) * (TILE + GAP)}px ${-r * (TILE + GAP)}px`;
  });
};
layout();
window.addEventListener('resize', layout);

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const state = { p: 0 };

const apply = () => {
  const p = state.p;
  tiles.forEach((tile) => {
    const c = Number(tile.dataset.col);
    const r = Number(tile.dataset.row);
    const delay = ((c + r) / (COLS + ROWS - 2)) * WAVE;
    const local = clamp01((p - delay) / FLIP);
    tile.style.transform = `rotateY(${(TURN * local).toFixed(3)}deg)`;
  });
  readout.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
};

apply();

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});

timeline.to(state, { p: 1, ease: 'none', duration: 1, onUpdate: apply }, 0);
