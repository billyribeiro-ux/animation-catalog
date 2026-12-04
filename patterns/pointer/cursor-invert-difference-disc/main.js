/**
 * Difference-disc cursor: a large white disc with mix-blend-mode: difference follows the
 * pointer, inverting the typography, photography and background beneath it. The disc and the
 * page content share the body stacking context so the blend is never isolated.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SIZE = 176; // px diameter of the disc
const FOLLOW = 13; // exponential follow rate toward the pointer
// ---------------------------------------------------------------------------------------------

const disc = document.querySelector('[data-disc]');
const HALF = SIZE / 2;

const pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
const pos = { x: pointer.x, y: pointer.y };

window.addEventListener('pointermove', (event) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
});

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.25);
  last = now;
  const a = 1 - Math.exp(-FOLLOW * dt);
  pos.x += (pointer.x - pos.x) * a;
  pos.y += (pointer.y - pos.y) * a;
  disc.style.transform = `translate3d(${pos.x - HALF}px, ${pos.y - HALF}px, 0)`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
