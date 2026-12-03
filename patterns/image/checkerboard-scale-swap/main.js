/**
 * Checkerboard Scale Swap.
 *
 * Builds a 6x4 tiled photo matrix over a dark underlying contrast plate. On scroll, even and
 * odd checkerboard parity tiles scale down to reveal the contrast plate underneath, switch
 * their visible face at the midpoint trough, and scale back up to assemble the incoming artwork.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 6; // horizontal tile count
const ROWS = 4; // vertical tile count
const FRONT_SRC = '/assets/abstract-02.jpg'; // opening plate
const BACK_SRC = '/assets/abstract-08.jpg'; // incoming plate after tiles scale back up
const PARITY_LAG = 0.28; // phase stagger between even and odd checkerboard squares
const SCRUB = 0.5; // seconds the tile matrix lags behind scroll
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const phaseEl = document.querySelector('[data-phase]');
const scaleEl = document.querySelector('[data-scale]');
const pctEl = document.querySelector('[data-pct]');

const tiles = [];
const frag = document.createDocumentFragment();

for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    const cell = document.createElement('div');
    cell.className = 'tile-cell';

    const inner = document.createElement('div');
    inner.className = 'tile-inner';

    const frontImg = document.createElement('img');
    frontImg.src = FRONT_SRC;
    frontImg.alt = '';
    frontImg.style.width = `${COLS * 100}%`;
    frontImg.style.height = `${ROWS * 100}%`;
    frontImg.style.left = `${-c * 100}%`;
    frontImg.style.top = `${-r * 100}%`;

    const backImg = document.createElement('img');
    backImg.src = BACK_SRC;
    backImg.alt = '';
    backImg.style.width = `${COLS * 100}%`;
    backImg.style.height = `${ROWS * 100}%`;
    backImg.style.left = `${-c * 100}%`;
    backImg.style.top = `${-r * 100}%`;
    backImg.style.opacity = '0';

    inner.appendChild(frontImg);
    inner.appendChild(backImg);
    cell.appendChild(inner);
    frag.appendChild(cell);

    tiles.push({
      inner,
      frontImg,
      backImg,
      parity: (r + c) % 2,
      diag: (c / (COLS - 1) + r / (ROWS - 1)) * 0.5,
    });
  }
}
grid.appendChild(frag);

const state = { progress: 0 };

function render() {
  const p = state.progress;
  let avgScale = 0;

  tiles.forEach((tile) => {
    // Parity-staggered local progress so even/odd squares clearly form an alternating checkerboard
    const start = tile.parity * PARITY_LAG + tile.diag * 0.06;
    const span = 1 - PARITY_LAG - 0.06;
    const local = Math.max(0, Math.min(1, (p - start) / span));

    // Scale dips cleanly down to 0.12 at local=0.5, then scales back up to 1.0
    const dip = Math.sin(local * Math.PI);
    const scale = 1 - dip * 0.88;
    const swapped = local >= 0.5;

    gsap.set(tile.inner, {
      scale,
      borderRadius: `${(dip * 12).toFixed(1)}px`,
    });
    tile.frontImg.style.opacity = swapped ? '0' : '1';
    tile.backImg.style.opacity = swapped ? '1' : '0';

    avgScale += scale;
  });

  avgScale /= tiles.length;
  scaleEl.textContent = `${avgScale.toFixed(2)}×`;
  pctEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
  phaseEl.textContent = p < 0.2 ? 'Plate I' : p < 0.8 ? 'Contrast Reveal' : 'Plate II';
}

render();

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(
  state,
  {
    progress: 1,
    onUpdate: render,
  },
  0,
);
