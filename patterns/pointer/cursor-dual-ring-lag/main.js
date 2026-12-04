/**
 * Dual-ring cursor: a crisp 6px dot glued to the pointer, and an outer ring trailing on a
 * gently underdamped spring so it visibly lags and settles. Links and cards grow the ring
 * while the pointer is over them.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DOT_RATE = 34; // exponential follow rate of the inner dot (higher = tighter)
const RING_K = 130; // outer ring spring stiffness
const RING_D = 17; // outer ring spring damping (lower = more overshoot)
// ---------------------------------------------------------------------------------------------

const dot = document.querySelector('[data-dot]');
const ring = document.querySelector('[data-ring]');

const pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
const dotPos = { x: pointer.x, y: pointer.y };
const ringPos = { x: pointer.x, y: pointer.y };
const ringVel = { x: 0, y: 0 };

window.addEventListener('pointermove', (event) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
});

document.querySelectorAll('a').forEach((el) => {
  el.addEventListener('pointerenter', () => ring.classList.add('is-hot'));
  el.addEventListener('pointerleave', () => ring.classList.remove('is-hot'));
});

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;

  const dotA = 1 - Math.exp(-DOT_RATE * dt);
  dotPos.x += (pointer.x - dotPos.x) * dotA;
  dotPos.y += (pointer.y - dotPos.y) * dotA;

  // Substeps keep the spring stable when the shared gate renders at a few fps.
  const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    ringVel.x += ((pointer.x - ringPos.x) * RING_K - ringVel.x * RING_D) * h;
    ringVel.y += ((pointer.y - ringPos.y) * RING_K - ringVel.y * RING_D) * h;
    ringPos.x += ringVel.x * h;
    ringPos.y += ringVel.y * h;
  }

  dot.style.transform = `translate3d(${dotPos.x}px, ${dotPos.y}px, 0)`;
  ring.style.transform = `translate3d(${ringPos.x}px, ${ringPos.y}px, 0)`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
