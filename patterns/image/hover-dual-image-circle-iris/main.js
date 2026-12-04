/**
 * Dual-image circular iris. The second photograph sits over the first, clipped by a CSS
 * circle. On hover the circle blooms open to a large radius and its centre follows the
 * pointer with a soft lerp, so the iris is always a beat behind the cursor; on leave it
 * closes. A thin ring traces the iris boundary and a readout reports its diameter.
 */
// --- Tunables ---------------------------------------------------------------------------------
const RATE = 3.4; // how quickly the iris centre chases the pointer (1/s)
const RADIUS_RATE = 3.0; // how quickly the iris opens and closes (1/s)
const HOVER_SHARE = 0.4; // open radius as a share of the plate's short side
// ---------------------------------------------------------------------------------------------

const plate = document.querySelector('.plate');
const iris = plate.querySelector('.iris');
const ring = document.querySelector('.ring');
const hud = document.querySelector('[data-hud]');

let width = Math.max(1, window.innerWidth);
let height = Math.max(1, window.innerHeight);

const target = { x: width / 2, y: height / 2, r: 0 };
const current = { x: target.x, y: target.y, r: 0 };

const measure = () => {
  width = Math.max(1, plate.clientWidth);
  height = Math.max(1, plate.clientHeight);
};
measure();

plate.addEventListener('pointermove', (event) => {
  const bounds = plate.getBoundingClientRect();
  target.x = event.clientX - bounds.left;
  target.y = event.clientY - bounds.top;
});
plate.addEventListener('pointerenter', () => {
  target.r = Math.min(width, height) * HOVER_SHARE;
});
plate.addEventListener('pointerleave', () => {
  target.r = 0;
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const follow = 1 - Math.exp(-dt * RATE);
  const bloom = 1 - Math.exp(-dt * RADIUS_RATE);
  current.x += (target.x - current.x) * follow;
  current.y += (target.y - current.y) * follow;
  current.r += (target.r - current.r) * bloom;

  const radius = Math.round(current.r * 10) / 10;
  iris.style.clipPath = `circle(${radius}px at ${current.x.toFixed(1)}px ${current.y.toFixed(1)}px)`;

  if (current.r > 1) {
    ring.style.visibility = 'visible';
    ring.style.left = `${current.x - current.r}px`;
    ring.style.top = `${current.y - current.r}px`;
    ring.style.width = `${current.r * 2}px`;
    ring.style.height = `${current.r * 2}px`;
  } else {
    ring.style.visibility = 'hidden';
  }
  hud.textContent = `iris ø ${String(Math.round(current.r * 2)).padStart(3, '0')} px`;

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  measure();
  if (target.r > 0) target.r = Math.min(width, height) * HOVER_SHARE;
});
