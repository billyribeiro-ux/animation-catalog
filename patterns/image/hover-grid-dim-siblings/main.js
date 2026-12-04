/**
 * Dim siblings. Pointing at one tile of the grid lifts it — a slight scale, a small rise
 * and an inner zoom of its picture — while every sibling tile dims, desaturates and shrinks
 * in sympathy. The grid resolves the pointer to the nearest tile, so hovering the gaps
 * still picks a tile, and leaving the grid returns everything to neutral.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LIFT_SCALE = 1.05; // scale of the hovered tile
const LIFT_Y = -10; // px the hovered tile rises
const IMG_ZOOM = 1.08; // inner zoom of the hovered tile's picture
const LIFT_TIME = 0.65; // seconds for the lift
const DIM_SCALE = 0.955; // scale of the dimmed siblings
const DIM_OPACITY = 0.5; // opacity of the dimmed siblings
const DIM_BRIGHTNESS = 0.72; // brightness of the dimmed siblings
const GRAYSCALE = 0.85; // desaturation of the dimmed siblings
const DIM_TIME = 0.7; // seconds for the siblings to settle
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const tiles = [...grid.querySelectorAll('.tile')];

const NEUTRAL_FILTER = 'grayscale(0) brightness(1)';

function apply(activeIndex) {
  tiles.forEach((tile, index) => {
    const active = index === activeIndex;
    gsap.to(tile, {
      scale: active ? LIFT_SCALE : DIM_SCALE,
      y: active ? LIFT_Y : 0,
      opacity: active ? 1 : DIM_OPACITY,
      filter: active ? NEUTRAL_FILTER : `grayscale(${GRAYSCALE}) brightness(${DIM_BRIGHTNESS})`,
      duration: active ? LIFT_TIME : DIM_TIME,
      ease: active ? 'back.out(1.5)' : 'power2.out',
      overwrite: true,
      onStart: () => {
        tile.style.zIndex = active ? 2 : 1;
      },
    });
    gsap.to(tile.querySelector('img'), {
      scale: active ? IMG_ZOOM : 1,
      duration: active ? LIFT_TIME : DIM_TIME,
      ease: 'power2.out',
      overwrite: true,
    });
  });
}

// Nearest tile, so a pointer resting in the gap between cells still picks one.
function resolveTile(x, y) {
  let best = null;
  let bestDistance = Infinity;
  for (const tile of tiles) {
    const r = tile.getBoundingClientRect();
    if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return tile;
    const dx = x - (r.left + r.right) / 2;
    const dy = y - (r.top + r.bottom) / 2;
    const distance = dx * dx + dy * dy;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = tile;
    }
  }
  return best;
}

let active = -1;
grid.addEventListener('pointermove', (event) => {
  const tile = resolveTile(event.clientX, event.clientY);
  if (!tile) return;
  const index = tiles.indexOf(tile);
  if (index !== active) {
    active = index;
    apply(index);
  }
});

grid.addEventListener('pointerleave', () => {
  active = -1;
  apply(-1);
});
