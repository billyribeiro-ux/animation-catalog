/**
 * Random-order tile reveal. The incoming page is cut into a grid of tiles, each showing
 * its own slice of the same full-bleed photograph (cover-fit maths keeps every slice in
 * register). Playing the timeline pops the tiles in from hidden at a shuffled position
 * each — scale 1.3 down to 1, quick fade — over a seeded random order, so the new page
 * assembles as a mosaic. The Close button un-animates the same shuffle backwards.
 */
import gsap from 'gsap';

// The gate samples wall-clock frames; big render gaps must fast-forward the tween,
// not be trimmed away by GSAP's lag smoothing.
gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 10;
const ROWS = 6;
const SPREAD = 1.15; // seconds over which the shuffled reveal is spread
const TILE_DURATION = 0.5; // seconds for one tile to arrive
const TILE_EASE = 'power3.out';
const START_SCALE = 1.3; // tiles zoom down into place from this scale
const IMAGE = '/assets/abstract-03.jpg';
const NATURAL = [1600, 1000]; // px size of the photograph, for cover-fit maths
const SCRIM_OPACITY = 0.45; // how dark the old page gets behind the assembling tiles
const SEED = 9; // shuffle seed; the order is the same on every load
// ---------------------------------------------------------------------------------------------

const viewA = document.querySelector('.view-a');
const viewB = document.querySelector('.view-b');
const scrim = document.querySelector('.scrim');
const tilesEl = document.querySelector('.tiles');
const enter = document.getElementById('enter');

let tiles = [];
let tl = null;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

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
  const rng = mulberry32(SEED);
  const order = tiles.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const t = gsap.timeline({ paused: true });
  t.eventCallback('onStart', () => gsap.set(viewB, { visibility: 'visible' }));
  t.eventCallback('onReverseComplete', () => gsap.set(viewB, { visibility: 'hidden' }));
  t.to(scrim, { opacity: SCRIM_OPACITY, duration: 0.55, ease: 'power2.out' }, 0);
  order.forEach((idx, rank) => {
    t.fromTo(
      tiles[idx],
      { autoAlpha: 0, scale: START_SCALE },
      { autoAlpha: 1, scale: 1, duration: TILE_DURATION, ease: TILE_EASE },
      (rank / (COLS * ROWS - 1)) * SPREAD
    );
  });
  t.fromTo(
    '.hero-b',
    { autoAlpha: 0, y: 30 },
    { autoAlpha: 1, y: 0, duration: 0.7, ease: 'power4.out' },
    SPREAD + 0.2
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
