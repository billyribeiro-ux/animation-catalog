/**
 * Hero z-layers. Each layer declares a depth; the pointer offset is lerped once and
 * every layer translates opposite to it by offset × depth × max shift, and scales
 * by 1 + depth × max scale × how far off-centre the hand is. Near planes move and
 * grow most, far planes barely move, which reads as a small dolly through the hero.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_SHIFT = 54; // px a depth-1 layer may travel
const MAX_SCALE = 0.06; // extra scale a depth-1 layer gains at full offset
const EASE = 0.12; // lerp factor for the shared pointer offset
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const layers = [...hero.querySelectorAll('[data-depth]')].map((el) => ({
  el,
  depth: parseFloat(el.dataset.depth),
}));

let targetX = 0;
let targetY = 0;
let x = 0;
let y = 0;

window.addEventListener('pointermove', (event) => {
  targetX = (event.clientX / window.innerWidth) * 2 - 1;
  targetY = (event.clientY / window.innerHeight) * 2 - 1;
});

function frame() {
  x += (targetX - x) * EASE;
  y += (targetY - y) * EASE;
  const magnitude = Math.min(1, Math.hypot(x, y));
  for (const layer of layers) {
    const px = (-x * MAX_SHIFT * layer.depth).toFixed(2);
    const py = (-y * MAX_SHIFT * layer.depth).toFixed(2);
    const scale = (1 + MAX_SCALE * layer.depth * magnitude).toFixed(4);
    layer.el.style.transform = `translate3d(${px}px, ${py}px, 0) scale(${scale})`;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
