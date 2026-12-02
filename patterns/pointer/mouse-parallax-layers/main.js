/**
 * Mouse parallax layers: a multi-plane composition where each element shifts proportionally
 * to its data-depth weight as the pointer moves across the scene.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SMOOTHING = 0.1; // per-frame lerp factor toward the pointer offset
const SWAY_AMPLITUDE = 0.72; // gentle figure-eight drift while hovered
const SWAY_SPEED = 1.9; // radians per second for the hover sway
const TILT_DEG = 4.5; // subtle 3D tilt applied to floating cards
// ---------------------------------------------------------------------------------------------

const scene = document.querySelector('[data-scene]');
const layers = [...scene.querySelectorAll('[data-depth]')].map((el) => ({
  el,
  depth: Number(el.dataset.depth),
  isCard: el.classList.contains('card'),
}));
const coordsEl = document.querySelector('[data-coords]');

let targetX = -0.35;
let targetY = -0.25;
let currentX = targetX;
let currentY = targetY;
let hovered = false;
let hoverStart = 0;

scene.addEventListener('pointerenter', () => {
  hovered = true;
  hoverStart = performance.now() / 1000;
});

scene.addEventListener('pointermove', (event) => {
  const rect = scene.getBoundingClientRect();
  targetX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  targetY = ((event.clientY - rect.top) / rect.height) * 2 - 1;
});

scene.addEventListener('pointerleave', () => {
  hovered = false;
  targetX = 0;
  targetY = 0;
});

function render(nx, ny) {
  layers.forEach(({ el, depth, isCard }) => {
    const x = nx * depth;
    const y = ny * depth * 0.72;
    if (isCard) {
      gsap.set(el, { x, y, rotateY: nx * TILT_DEG, rotateX: -ny * TILT_DEG });
    } else {
      gsap.set(el, { x, y });
    }
  });
  const sx = (nx >= 0 ? '+' : '') + nx.toFixed(2);
  const sy = (ny >= 0 ? '+' : '') + ny.toFixed(2);
  coordsEl.textContent = `OFFSET ${sx} / ${sy}`;
}

render(currentX, currentY);

gsap.ticker.add(() => {
  let tx = targetX;
  let ty = targetY;
  if (hovered) {
    const elapsed = performance.now() / 1000 - hoverStart;
    tx = Math.max(-1, Math.min(1, targetX + Math.sin(elapsed * SWAY_SPEED + 0.5) * SWAY_AMPLITUDE));
    ty = Math.max(-1, Math.min(1, targetY + Math.cos(elapsed * SWAY_SPEED * 0.85) * SWAY_AMPLITUDE * 0.65));
  }
  currentX += (tx - currentX) * SMOOTHING;
  currentY += (ty - currentY) * SMOOTHING;
  render(currentX, currentY);
});
