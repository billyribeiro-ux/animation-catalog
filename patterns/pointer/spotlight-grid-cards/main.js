/**
 * Spotlight grid cards.
 *
 * Tracks a single pointer across the 3x2 grid and projects smoothed pointer coordinates into
 * every card's local coordinate space, illuminating both a sharp 1.5px border gradient and a
 * radial interior glow across adjacent cards simultaneously.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LERP = 0.22; // smoothing factor for the spotlight position
const ACTIVE_OPACITY = 1; // peak spotlight opacity when pointer is inside the grid
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const cards = [...document.querySelectorAll('[data-card]')];

const target = { x: 0, y: 0, active: false };
const current = { x: 0, y: 0, alpha: 0 };
let rects = [];

function measure() {
  rects = cards.map((card) => card.getBoundingClientRect());
}

measure();
window.addEventListener('resize', measure);

grid.addEventListener('pointermove', (event) => {
  target.x = event.clientX;
  target.y = event.clientY;
  if (!target.active) {
    current.x = target.x;
    current.y = target.y;
    measure();
  }
  target.active = true;
});

grid.addEventListener('pointerleave', () => {
  target.active = false;
});

let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.08, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  const mix = 1 - Math.pow(1 - LERP, dt * 60);
  current.x += (target.x - current.x) * mix;
  current.y += (target.y - current.y) * mix;
  const goalAlpha = target.active ? ACTIVE_OPACITY : 0;
  current.alpha += (goalAlpha - current.alpha) * Math.min(1, dt * 12);

  for (let i = 0; i < cards.length; i++) {
    const rect = rects[i];
    if (!rect) continue;
    const localX = current.x - rect.left;
    const localY = current.y - rect.top;
    cards[i].style.setProperty('--mx', `${localX.toFixed(1)}px`);
    cards[i].style.setProperty('--my', `${localY.toFixed(1)}px`);
    cards[i].style.setProperty('--spot', current.alpha.toFixed(3));
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
