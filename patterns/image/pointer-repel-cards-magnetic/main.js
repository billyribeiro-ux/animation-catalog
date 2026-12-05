/**
 * Magnetic repel grid. Each frame is a body on a soft spring back to its grid slot, and the
 * cursor is a repelling field: inside its reach the push grows with the square of closeness,
 * so a card near the pointer is shoved away and, because the field is standing, it holds a
 * displaced equilibrium for as long as the cursor rests there. Each card also tilts its face
 * away from the push. When the cursor moves on, the spring eases the card home.
 */

// --- Tunables ---------------------------------------------------------------------------------
const REACH = 280; // px, radius of the cursor's field
const PUSH = 1800; // peak repulsion acceleration at zero distance
const HOME_STIFF = 32; // spring pulling each card back to its slot
const HOME_DAMP = 5.6; // spring damping; low values ease home with a soft overshoot
const TILT = 0.085; // degrees of face tilt per px of displacement
const MAX_TILT = 12; // deg cap on the tilt
const MAX_SHIFT = 60; // px cap on the displacement
const POINTER_SMOOTH = 14; // 1/s, how closely the field follows the raw cursor
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const cards = [...grid.querySelectorAll('.card')].map((el) => ({
  el,
  ox: 0,
  oy: 0,
  vx: 0,
  vy: 0,
  offX: 0,
  offY: 0,
}));

function measure() {
  cards.forEach((card) => {
    card.el.style.transform = 'none';
  });
  cards.forEach((card) => {
    card.offX = card.el.offsetLeft + card.el.offsetWidth / 2;
    card.offY = card.el.offsetTop + card.el.offsetHeight / 2;
  });
}

const raw = { x: -9999, y: -9999 };
const smooth = { x: -9999, y: -9999 };

window.addEventListener(
  'pointermove',
  (event) => {
    raw.x = event.clientX;
    raw.y = event.clientY;
    if (smooth.x < -9000) {
      smooth.x = raw.x;
      smooth.y = raw.y;
    }
  },
  { passive: true }
);

new ResizeObserver(measure).observe(grid);
measure();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  const glide = 1 - Math.exp(-dt * POINTER_SMOOTH);
  smooth.x += (raw.x - smooth.x) * glide;
  smooth.y += (raw.y - smooth.y) * glide;
  const gridRect = grid.getBoundingClientRect();
  const steps = Math.min(30, Math.max(1, Math.round(dt / 0.008)));
  const h = dt / steps;
  for (const card of cards) {
    const cx = gridRect.left + card.offX;
    const cy = gridRect.top + card.offY;
    const ddx = cx - smooth.x;
    const ddy = cy - smooth.y;
    const r = Math.hypot(ddx, ddy);
    let fieldX = 0;
    let fieldY = 0;
    if (r < REACH && r > 0.5) {
      const fall = 1 - r / REACH;
      const mag = (PUSH * fall * fall) / r;
      fieldX = ddx * mag;
      fieldY = ddy * mag;
    }
    for (let i = 0; i < steps; i++) {
      const ax = fieldX - HOME_STIFF * card.ox - HOME_DAMP * card.vx;
      const ay = fieldY - HOME_STIFF * card.oy - HOME_DAMP * card.vy;
      card.vx += ax * h;
      card.vy += ay * h;
      card.ox += card.vx * h;
      card.oy += card.vy * h;
    }
    if (card.ox > MAX_SHIFT || card.ox < -MAX_SHIFT) card.ox = Math.max(-MAX_SHIFT, Math.min(MAX_SHIFT, card.ox));
    if (card.oy > MAX_SHIFT || card.oy < -MAX_SHIFT) card.oy = Math.max(-MAX_SHIFT, Math.min(MAX_SHIFT, card.oy));
    const rx = Math.max(-MAX_TILT, Math.min(MAX_TILT, card.oy * TILT));
    const ry = Math.max(-MAX_TILT, Math.min(MAX_TILT, card.ox * TILT));
    card.el.style.transform =
      `translate3d(${card.ox.toFixed(2)}px, ${card.oy.toFixed(2)}px, 0) ` +
      `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
