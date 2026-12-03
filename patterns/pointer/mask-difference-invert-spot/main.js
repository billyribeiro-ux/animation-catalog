/**
 * Difference lens. A white radial spot with mix-blend-mode: difference follows the
 * pointer with a soft lerp. White minus backdrop inverts every pixel beneath it,
 * and the gradient edge fades the inversion out, so the mask reads as a soft round
 * spot rather than a hard circle. The lens stays a direct child of body so it
 * blends against the page instead of an isolated stacking context.
 */

// --- Tunables ---------------------------------------------------------------------------------
const EASE = 0.14; // lerp factor; higher snaps, lower trails
const REST_X = 0.5; // resting position as a fraction of the viewport
const REST_Y = 0.5;
// ---------------------------------------------------------------------------------------------

const spot = document.querySelector('[data-spot]');
const ring = document.querySelector('[data-ring]');

let targetX = window.innerWidth * REST_X;
let targetY = window.innerHeight * REST_Y;
let x = targetX;
let y = targetY;

window.addEventListener('pointermove', (event) => {
  targetX = event.clientX;
  targetY = event.clientY;
});

window.addEventListener('resize', () => {
  targetX = Math.min(targetX, window.innerWidth);
  targetY = Math.min(targetY, window.innerHeight);
});

function frame() {
  x += (targetX - x) * EASE;
  y += (targetY - y) * EASE;
  const move = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  spot.style.transform = move;
  ring.style.transform = move;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
