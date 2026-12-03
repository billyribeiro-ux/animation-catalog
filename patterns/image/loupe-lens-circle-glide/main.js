/**
 * Circular optical magnifier with a hairline brass ring gliding across a photograph.
 * Runs a smooth Lissajous inspection path automatically and yields to pointer hover when active.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOUPE_SIZE = 210; // diameter of the circular lens in px
const ZOOM = 2.2; // optical magnification factor
const GLIDE_SPEED = 0.72; // radians per second along the inspection curve
const LERP = 0.14; // smoothing factor when tracking pointer or path
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-frame]');
const loupe = document.querySelector('[data-loupe]');
const loupeImg = document.querySelector('[data-loupe-img]');
const coords = document.querySelector('[data-coords]');

loupe.style.width = `${LOUPE_SIZE}px`;
loupe.style.height = `${LOUPE_SIZE}px`;

let rect = frame.getBoundingClientRect();
let hovering = false;
const target = { x: 0.5, y: 0.5 };
const current = { x: 0.25, y: 0.42 };

function resize() {
  rect = frame.getBoundingClientRect();
  loupeImg.style.width = `${rect.width * ZOOM}px`;
  loupeImg.style.height = `${rect.height * ZOOM}px`;
}

frame.addEventListener('pointerenter', () => {
  hovering = true;
});
frame.addEventListener('pointerleave', () => {
  hovering = false;
});
frame.addEventListener('pointermove', (event) => {
  target.x = Math.max(0.08, Math.min(0.92, (event.clientX - rect.left) / rect.width));
  target.y = Math.max(0.12, Math.min(0.88, (event.clientY - rect.top) / rect.height));
});

window.addEventListener('resize', resize);
resize();

function paint(nx, ny) {
  const cx = nx * rect.width;
  const cy = ny * rect.height;
  const half = LOUPE_SIZE / 2;

  loupe.style.transform = `translate3d(${cx - half}px, ${cy - half}px, 0)`;
  loupeImg.style.transform = `translate3d(${half - cx * ZOOM}px, ${half - cy * ZOOM}px, 0)`;
  coords.textContent = `${String(Math.round(nx * 100)).padStart(3, '0')} · ${String(Math.round(ny * 100)).padStart(3, '0')}`;
}

function tick(now) {
  const t = now / 1000;
  if (!hovering) {
    target.x = 0.5 + 0.34 * Math.sin(t * GLIDE_SPEED + 0.4);
    target.y = 0.5 + 0.26 * Math.sin(t * GLIDE_SPEED * 1.45 + 1.1);
  }
  current.x += (target.x - current.x) * LERP;
  current.y += (target.y - current.y) * LERP;
  paint(current.x, current.y);
  requestAnimationFrame(tick);
}

paint(current.x, current.y);
requestAnimationFrame(tick);
