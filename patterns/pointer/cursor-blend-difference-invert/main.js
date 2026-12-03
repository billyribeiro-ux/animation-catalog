/**
 * Difference cursor. A white disc with mix-blend-mode: difference follows the pointer
 * with a soft lerp; every pixel beneath it is inverted (paper goes ink-dark, black type
 * flashes white, photographs become negatives). The disc is appended as a direct child
 * of body so no ancestor creates a stacking context that would isolate the blend.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW = 0.16; // share of the remaining distance covered per frame
const DIAMETER = 76; // disc size in px
const PRESS = 0.78; // scale while the pointer button is held
// ---------------------------------------------------------------------------------------------

const dot = document.createElement('div');
dot.className = 'blend-dot';
dot.setAttribute('aria-hidden', 'true');
document.body.appendChild(dot);

let targetX = window.innerWidth / 2;
let targetY = window.innerHeight / 2;
let x = targetX;
let y = targetY;
let scale = 1;
let scaleTarget = 1;

window.addEventListener('pointermove', (event) => {
  targetX = event.clientX;
  targetY = event.clientY;
});
window.addEventListener('pointerdown', () => {
  scaleTarget = PRESS;
});
window.addEventListener('pointerup', () => {
  scaleTarget = 1;
});

function frame() {
  x += (targetX - x) * FOLLOW;
  y += (targetY - y) * FOLLOW;
  scale += (scaleTarget - scale) * 0.2;
  dot.style.transform = `translate3d(${(x - DIAMETER / 2).toFixed(1)}px, ${(
    y - DIAMETER / 2
  ).toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
  requestAnimationFrame(frame);
}
frame();
