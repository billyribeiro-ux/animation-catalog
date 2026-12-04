/**
 * Edge-swipe drawer. The thin rail on the left edge is the grab zone: while the pointer is
 * held, the drawer's target position is the drag distance and a damped spring chases it, so
 * the panel feels connected to the hand with a little weight. On release the same spring
 * carries it fully open past a threshold (or if flung outward) and shut otherwise; the
 * scrim and the close button collapse it again. Nav items stagger in with the drawer's
 * progress.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DRAWER_W = 340; // drawer width in px; the CSS width must match
const STIFFNESS = 180; // spring stiffness pulling the drawer to its target
const DAMPING = 22; // spring damping; below critical gives a soft overshoot
const OPEN_PAST = 0.32; // release fraction beyond which the drawer springs open
const FLING = 480; // px/s of release velocity that forces the fling direction
const SHIFT = 56; // px the page shifts right as the drawer opens
// ---------------------------------------------------------------------------------------------

const edge = document.querySelector('[data-edge]');
const drawer = document.querySelector('[data-drawer]');
const scrim = document.querySelector('[data-scrim]');
const page = document.querySelector('[data-page]');
const closeBtn = document.querySelector('[data-close]');
const items = [...document.querySelectorAll('[data-nav] a')];

let x = 0; // rendered drawer offset, 0 (closed) to DRAWER_W (open)
let v = 0; // spring velocity
let tx = 0; // spring target
let dragging = false;
let startX = 0;
let grab = 0;

edge.addEventListener('pointerdown', (event) => {
  dragging = true;
  startX = event.clientX;
  grab = x; // keep whatever position the drawer already has
  tx = x;
  edge.setPointerCapture(event.pointerId);
  edge.classList.add('live');
  event.preventDefault();
});

window.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  tx = Math.max(0, Math.min(DRAWER_W, grab + (event.clientX - startX)));
});

const release = () => {
  if (!dragging) return;
  dragging = false;
  edge.classList.remove('live');
  if (v > FLING) tx = DRAWER_W;
  else if (v < -FLING) tx = 0;
  else tx = x / DRAWER_W > OPEN_PAST ? DRAWER_W : 0;
};
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);

const shut = () => {
  tx = 0;
};
closeBtn.addEventListener('click', shut);
scrim.addEventListener('click', shut);

let previous = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - previous) / 1000) || 0.016;
  previous = now;
  const h = dt / 2;
  for (let step = 0; step < 2; step += 1) {
    const a = -STIFFNESS * (x - tx) - DAMPING * v;
    v += a * h;
    x += v * h;
  }

  const p = Math.max(0, Math.min(1, x / DRAWER_W));
  drawer.style.transform = `translate3d(${(x - DRAWER_W).toFixed(2)}px, 0, 0)`;
  scrim.style.opacity = (p * 0.85).toFixed(3);
  scrim.style.pointerEvents = p > 0.55 ? 'auto' : 'none';
  page.style.transform = `translate3d(${(p * SHIFT).toFixed(2)}px, 0, 0)`;
  items.forEach((item, i) => {
    const local = Math.max(0, Math.min(1, (p - 0.1 - i * 0.055) / 0.22));
    const eased = 1 - (1 - local) ** 3;
    item.style.opacity = eased.toFixed(3);
    item.style.transform = `translateY(${((1 - eased) * 16).toFixed(2)}px)`;
  });

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
