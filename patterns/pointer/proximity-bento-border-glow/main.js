/**
 * Proximity bento border glow.
 *
 * Computes the shortest distance from the pointer to each bento tile's bounding box and
 * maps it through a Gaussian falloff. Tiles close to or directly beneath the pointer reveal
 * a radial border glow tracking the pointer coordinates plus a sympathetic outer bloom.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GLOW_RADIUS = 260; // px distance from a tile's nearest edge where border glow fades out
const SMOOTH = 13; // exponential smoothing rate (1/s) for border intensity
const BLOOM_PX = 28; // px outer box-shadow bloom at peak proximity
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const readout = document.querySelector('[data-readout]');

const tiles = [...grid.querySelectorAll('[data-tile]')].map((el) => ({
  el,
  name: el.dataset.tile.toUpperCase(),
  dot: el.querySelector('[data-dot]'),
  rect: null,
  prox: 0,
  targetProx: 0,
  mx: 0,
  my: 0,
}));

const pointer = { x: 0, y: 0, active: false };

function measure() {
  for (const tile of tiles) {
    tile.rect = tile.el.getBoundingClientRect();
  }
}

function updateTargets() {
  let activeCount = 0;
  let closest = null;
  let minDist = Infinity;

  for (const tile of tiles) {
    if (!pointer.active || !tile.rect) {
      tile.targetProx = 0;
      continue;
    }
    const r = tile.rect;
    // Shortest distance from pointer to the tile's rectangle (0 when inside)
    const dx = Math.max(r.left - pointer.x, 0, pointer.x - r.right);
    const dy = Math.max(r.top - pointer.y, 0, pointer.y - r.bottom);
    const dist = Math.hypot(dx, dy);

    const prox = Math.exp(-((dist / GLOW_RADIUS) ** 2));
    tile.targetProx = prox;
    tile.mx = pointer.x - r.left;
    tile.my = pointer.y - r.top;

    if (prox > 0.12) activeCount++;
    if (dist < minDist) {
      minDist = dist;
      closest = tile;
    }
  }

  readout.textContent = pointer.active && closest
    ? `${closest.name} · ${activeCount} LIT`
    : 'IDLE';
}

grid.addEventListener('pointermove', (event) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.active = true;
  updateTargets();
});

grid.addEventListener('pointerleave', () => {
  pointer.active = false;
  updateTargets();
});

window.addEventListener('resize', measure);
measure();

let lastTime = performance.now();

function frame(now) {
  const dt = Math.max(0, (now - lastTime) / 1000);
  lastTime = now;
  const alpha = 1 - Math.exp(-SMOOTH * dt);

  for (const tile of tiles) {
    tile.prox += (tile.targetProx - tile.prox) * alpha;
    const p = tile.prox;

    tile.el.style.setProperty('--mx', `${tile.mx.toFixed(1)}px`);
    tile.el.style.setProperty('--my', `${tile.my.toFixed(1)}px`);
    tile.el.style.setProperty('--prox', p.toFixed(3));
    tile.el.style.boxShadow = p > 0.02
      ? `0 0 ${Math.round(BLOOM_PX * p)}px rgba(56, 189, 248, ${(0.32 * p).toFixed(3)})`
      : 'none';

    tile.dot.style.backgroundColor = `rgba(94, 234, 212, ${(0.22 + 0.78 * p).toFixed(3)})`;
    tile.dot.style.boxShadow = p > 0.05
      ? `0 0 ${Math.round(12 * p)}px rgba(94, 234, 212, ${(0.85 * p).toFixed(3)})`
      : '0 0 0 1px rgba(94, 234, 212, 0.35)';
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
