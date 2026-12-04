/**
 * Spotlight reveal: two copies of the same editorial page are stacked — a dim ghost underneath
 * and a fully lit layer on top that is masked by a soft radial gradient. The mask's centre
 * follows the pointer, so the lamp appears to travel over the copy.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RADIUS = 240; // px radius of the lit circle
const FOLLOW = 15; // exponential follow rate toward the pointer
// ---------------------------------------------------------------------------------------------

const lit = document.querySelector('[data-lit]');

const pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
const pos = { x: pointer.x, y: pointer.y };

lit.style.setProperty('--r', `${RADIUS}px`);
lit.style.setProperty('--mx', `${pos.x}px`);
lit.style.setProperty('--my', `${pos.y}px`);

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
  lit.style.setProperty('--mx', `${pos.x}px`);
  lit.style.setProperty('--my', `${pos.y}px`);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
