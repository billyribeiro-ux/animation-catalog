/**
 * Cursor ring with a VIEW label. A small dot chases the pointer fast while a larger ring
 * trails behind on a slower lerp; over any gallery frame the ring expands, fills with
 * paper and reveals its label, and the native cursor is hidden for the whole page.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DOT_EASE = 0.38; // fraction of the remaining distance the dot closes per frame
const RING_EASE = 0.085; // the ring's slower chase, so it trails the pointer
// ---------------------------------------------------------------------------------------------

const ring = document.querySelector('[data-ring]');
const dot = document.querySelector('[data-dot]');

const target = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
const dotPos = { ...target };
const ringPos = { ...target };

window.addEventListener('pointermove', (event) => {
  target.x = event.clientX;
  target.y = event.clientY;
});

const frames = [...document.querySelectorAll('[data-frame]')];
frames.forEach((frame) => {
  frame.addEventListener('pointerenter', () => document.body.classList.add('is-view'));
  frame.addEventListener('pointerleave', () => document.body.classList.remove('is-view'));
});

function tick() {
  dotPos.x += (target.x - dotPos.x) * DOT_EASE;
  dotPos.y += (target.y - dotPos.y) * DOT_EASE;
  ringPos.x += (target.x - ringPos.x) * RING_EASE;
  ringPos.y += (target.y - ringPos.y) * RING_EASE;
  dot.style.transform = `translate3d(${dotPos.x}px, ${dotPos.y}px, 0)`;
  ring.style.transform = `translate3d(${ringPos.x}px, ${ringPos.y}px, 0)`;
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
