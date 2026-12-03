/**
 * Diagonal tile reveal. The incoming page is cut into a 12x7 grid of tiles, each showing
 * its own slice of one full-bleed photograph (cover-fit maths keeps the slices in
 * register). Every tile's delay is (column + row) * STEP, so the reveal runs as a wave
 * down the diagonal: tiles pop from 1.24x with a small upward drift until the page is
 * whole. The Close button runs the same wave backwards.
 */
import gsap from 'gsap';

// The gate samples wall-clock frames; big render gaps must fast-forward the tween,
// not be trimmed away by GSAP's lag smoothing.
gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 12;
const ROWS = 7;
const DIAGONAL_STEP = 0.08; // seconds between successive (col + row) diagonals
const TILE_DURATION = 0.55; // seconds for one tile to arrive
const TILE_EASE = 'power3.out';
const START_SCALE = 1.24; // tiles zoom down into place from this scale
const START_DRIFT = -20; // px each tile slides down from
const IMAGE = '/assets/abstract-02.jpg';
const NATURAL = [1600, 1000]; // px size of the photograph, for cover-fit maths
const SCRIM_OPACITY = 0.35; // how dark the old page gets behind the wave
// ---------------------------------------------------------------------------------------------

const viewB = document.querySelector('.view-b');
const scrim = document.querySelector('.scrim');
const tilesEl = document.querySelector('.tiles');
const enter = document.getElementById('enter');

let tiles = [];
let tl = null;

function buildTiles() {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const tw = W / COLS;
  const th = H / ROWS;
  const scale = Math.max(W / NATURAL[0], H / NATURAL[1]);
  const dw = NATURAL[0] * scale;
  const dh = NATURAL[1] * scale;
  const ox = (W - dw) / 2;
  const oy = (H - dh) / 2;
  tilesEl.innerHTML = '';
  tiles = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const tile = document.createElement('div');
      tile.className = 'tile';
      tile.style.left = `${(c * tw).toFixed(2)}px`;
      tile.style.top = `${(r * th).toFixed(2)}px`;
      tile.style.width = `${(tw + 1).toFixed(2)}px`; // 1px overlap hides subpixel seams
      tile.style.height = `${(th + 1).toFixed(2)}px`;
      const art = document.createElement('div');
      art.className = 'art';
      art.style.backgroundImage = `url('${IMAGE}')`;
      art.style.backgroundSize = `${dw.toFixed(2)}px ${dh.toFixed(2)}px`;
      art.style.backgroundPosition = `${(-(c * tw + ox)).toFixed(2)}px ${(-(r * th + oy)).toFixed(2)}px`;
      tile.appendChild(art);
      tilesEl.appendChild(tile);
      tiles.push(tile);
    }
  }
}

function createTimeline() {
  const t = gsap.timeline({ paused: true });
  t.eventCallback('onStart', () => gsap.set(viewB, { visibility: 'visible' }));
  t.eventCallback('onReverseComplete', () => gsap.set(viewB, { visibility: 'hidden' }));
  t.to(scrim, { opacity: SCRIM_OPACITY, duration: 0.5, ease: 'power2.out' }, 0);
  tiles.forEach((tile, index) => {
    const col = index % COLS;
    const row = Math.floor(index / COLS);
    t.fromTo(
      tile,
      { autoAlpha: 0, scale: START_SCALE, y: START_DRIFT },
      { autoAlpha: 1, scale: 1, y: 0, duration: TILE_DURATION, ease: TILE_EASE },
      (col + row) * DIAGONAL_STEP
    );
  });
  const lastDelay = (COLS + ROWS - 2) * DIAGONAL_STEP;
  t.fromTo(
    '.hero-b',
    { autoAlpha: 0, y: 30 },
    { autoAlpha: 1, y: 0, duration: 0.7, ease: 'power4.out' },
    lastDelay - 0.1
  );
  return t;
}

function buildAll() {
  const wasComplete = tl !== null && tl.progress() === 1;
  if (tl) tl.kill();
  buildTiles();
  tl = createTimeline();
  if (wasComplete) {
    gsap.set(viewB, { visibility: 'visible' });
    tl.progress(1);
  }
}

gsap.set('.hero-b', { autoAlpha: 0, y: 30 });
buildAll();

enter.addEventListener('click', () => {
  if (tl.isActive()) return;
  tl.play(0);
});
document.getElementById('back').addEventListener('click', () => {
  if (tl.isActive()) return;
  tl.reverse();
});
window.addEventListener('resize', buildAll);
