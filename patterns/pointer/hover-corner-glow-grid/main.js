/**
 * Hover corner glow grid.
 *
 * Tracks the pointer smoothly across a 3x2 grid of dark tiles, updating each tile's local
 * radial gradient coordinates and computing per-corner proximity falloff so adjacent corners
 * flare together as the cursor passes over shared seams.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CORNER_FALLOFF = 240; // px distance over which a tile corner's radial highlight decays
const GLOW_RADIUS = 380; // px radius of the interior radial sheen
const BORDER_RADIUS = 340; // px radius of the illuminated border highlight
const SMOOTH = 0.22; // pointer lerp factor per frame
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const tiles = [...document.querySelectorAll('[data-tile]')].map((el) => ({
  el,
  corners: {
    tl: el.querySelector('[data-corner="tl"]'),
    tr: el.querySelector('[data-corner="tr"]'),
    bl: el.querySelector('[data-corner="bl"]'),
    br: el.querySelector('[data-corner="br"]'),
  },
  rect: null,
}));

const pointer = { tx: 0, ty: 0, x: 0, y: 0, active: 0, targetActive: 0, init: false };

function measure() {
  for (const tile of tiles) {
    tile.rect = tile.el.getBoundingClientRect();
    tile.el.style.setProperty('--glow-radius', `${GLOW_RADIUS}px`);
    tile.el.style.setProperty('--border-radius', `${BORDER_RADIUS}px`);
  }
}

window.addEventListener('pointermove', (event) => {
  pointer.tx = event.clientX;
  pointer.ty = event.clientY;
  pointer.targetActive = 1;
  if (!pointer.init) {
    pointer.x = pointer.tx;
    pointer.y = pointer.ty;
    pointer.init = true;
  }
});

grid.addEventListener('pointerleave', () => {
  pointer.targetActive = 0;
});

function update() {
  pointer.x += (pointer.tx - pointer.x) * SMOOTH;
  pointer.y += (pointer.ty - pointer.y) * SMOOTH;
  pointer.active += (pointer.targetActive - pointer.active) * 0.16;

  for (const tile of tiles) {
    const r = tile.rect;
    if (!r) continue;
    const lx = pointer.x - r.left;
    const ly = pointer.y - r.top;

    tile.el.style.setProperty('--mx', `${lx.toFixed(1)}px`);
    tile.el.style.setProperty('--my', `${ly.toFixed(1)}px`);
    tile.el.style.setProperty('--active', pointer.active.toFixed(3));

    const pts = {
      tl: [0, 0],
      tr: [r.width, 0],
      bl: [0, r.height],
      br: [r.width, r.height],
    };

    let peak = 0;
    for (const [key, [cx, cy]] of Object.entries(pts)) {
      const dist = Math.hypot(lx - cx, ly - cy);
      const strength = Math.max(0, 1 - dist / CORNER_FALLOFF) ** 1.6 * pointer.active;
      if (strength > peak) peak = strength;
      tile.corners[key].style.setProperty('--c', strength.toFixed(3));
    }
    tile.el.style.setProperty('--near', peak.toFixed(3));
  }

  requestAnimationFrame(update);
}

new ResizeObserver(measure).observe(grid);
measure();
requestAnimationFrame(update);
