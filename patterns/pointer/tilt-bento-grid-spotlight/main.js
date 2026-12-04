/**
 * Shared border glow across a bento grid. Every card reads the same pointer position and
 * paints a radial border ring and interior sheen at that exact point, so the light runs
 * continuously under the gaps instead of restarting on each card. Opacity falls off with
 * the pointer's distance outside each card, which is what makes neighbouring cards hand
 * the glow over to each other.
 */

// --- Tunables ---------------------------------------------------------------------------------
const NEAR = 260;       // px of falloff outside a card before the glow dies out
const RING_SIZE = 240;  // px diameter of the border ring gradient
const SHEEN_SIZE = 320; // px diameter of the interior sheen
// ---------------------------------------------------------------------------------------------

const cards = [...document.querySelectorAll('.card')];
let mx = window.innerWidth / 2;
let my = window.innerHeight / 2;
let dirty = true;

window.addEventListener('pointermove', (event) => {
  mx = event.clientX;
  my = event.clientY;
  dirty = true;
});

function frame() {
  if (dirty) {
    for (const card of cards) {
      const r = card.getBoundingClientRect();
      const outX = Math.max(r.left - mx, 0, mx - r.right);
      const outY = Math.max(r.top - my, 0, my - r.bottom);
      const glow = Math.max(0, 1 - Math.hypot(outX, outY) / NEAR);
      card.style.setProperty('--mx', `${(mx - r.left).toFixed(1)}px`);
      card.style.setProperty('--my', `${(my - r.top).toFixed(1)}px`);
      card.style.setProperty('--glow', glow.toFixed(3));
    }
    dirty = false;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
