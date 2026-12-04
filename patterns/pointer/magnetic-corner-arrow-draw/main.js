/**
 * Magnetic corner arrow draw. Each card's corner arrow rides a 45-degree rail: hovering
 * the card eases it out along the diagonal, and the closer the cursor passes to the
 * corner, the further the arrow travels. The card itself leans a few pixels toward the
 * cursor while hovered. One spring integration drives both, so the draw arrives with a
 * small overshoot and the release snaps back the same way.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RAIL_X = Math.SQRT1_2; // outward 45-degree rail, unit vector (1, -1)
const RAIL_Y = -Math.SQRT1_2;
const BASE_DRAW = 10;  // px out while the card is merely hovered
const MAX_DRAW = 46;   // px out when the cursor reaches the corner
const REACH = 560;     // px from the corner across which proximity drives the draw
const LEAN = 0.04;     // card lean toward the cursor, as a fraction of the offset vector
const STIFFNESS = 165;
const DAMPING = 14;
// ----------------------------------------------------------------------------------------------

const cards = [...document.querySelectorAll('[data-card]')].map((el) => ({
  el,
  arrow: el.querySelector('[data-arrow]'),
  rect: null,
  home: { x: 0, y: 0 }, // arrow rest centre, viewport px
  lx: 0, ly: 0, lvx: 0, lvy: 0, // card lean spring
  ax: 0, ay: 0, avx: 0, avy: 0, // arrow rail spring
}));

let pointer = null;

function measure() {
  cards.forEach((card) => { card.el.style.transform = 'none'; });
  cards.forEach((card) => {
    card.rect = card.el.getBoundingClientRect();
    card.home.x = card.rect.right - 42;
    card.home.y = card.rect.top + 42;
  });
}

window.addEventListener('pointermove', (event) => {
  pointer = { x: event.clientX, y: event.clientY };
});
document.documentElement.addEventListener('pointerleave', () => { pointer = null; });

const clamp01 = (v) => Math.min(1, Math.max(0, v));

function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  const damp = Math.exp(-DAMPING * dt);
  for (const card of cards) {
    const r = card.rect;
    const hovered =
      !!pointer &&
      pointer.x >= r.left && pointer.x <= r.right &&
      pointer.y >= r.top && pointer.y <= r.bottom;
    let ltx = 0;
    let lty = 0;
    let draw = 0;
    if (hovered) {
      ltx = (pointer.x - (r.left + r.width / 2)) * LEAN;
      lty = (pointer.y - (r.top + r.height / 2)) * LEAN;
      const d = Math.hypot(pointer.x - card.home.x, pointer.y - card.home.y);
      const prox = clamp01(1 - d / REACH);
      draw = BASE_DRAW + (MAX_DRAW - BASE_DRAW) * Math.pow(prox, 1.6);
    }
    card.lvx = (card.lvx + (ltx - card.lx) * STIFFNESS * dt) * damp;
    card.lvy = (card.lvy + (lty - card.ly) * STIFFNESS * dt) * damp;
    card.lx += card.lvx * dt;
    card.ly += card.lvy * dt;
    const atx = RAIL_X * draw;
    const aty = RAIL_Y * draw;
    card.avx = (card.avx + (atx - card.ax) * STIFFNESS * dt) * damp;
    card.avy = (card.avy + (aty - card.ay) * STIFFNESS * dt) * damp;
    card.ax += card.avx * dt;
    card.ay += card.avy * dt;
    card.el.style.transform = `translate(${card.lx.toFixed(2)}px, ${card.ly.toFixed(2)}px)`;
    card.arrow.style.transform = `translate(${card.ax.toFixed(2)}px, ${card.ay.toFixed(2)}px)`;
  }
  requestAnimationFrame(frame);
}

let last = performance.now();
measure();
document.fonts.ready.then(measure);
window.addEventListener('resize', measure);
requestAnimationFrame(frame);
