/**
 * Anaglyph pointer parallax. The title exists twice: a red plate and a cyan plate, stacked
 * with mix-blend-mode: screen so their overlap prints white. The pointer drifts the plates
 * apart along the view axis — red one way, cyan the other — like a mis-adjusted stereoscope,
 * and everything recombines at the null point (the reticle at screen centre). Copy, legend
 * and the dot wall ride at shallower depths for parallax. After an idle pause the plates
 * wander on a slow lissajous so the depth never dies.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STRENGTH_X = 48; // px each plate travels horizontally at full deflection
const STRENGTH_Y = 20; // px each plate travels vertically at full deflection
const FOLLOW = 0.085; // lerp factor: how fast the plates chase the pointer
const IDLE_AFTER = 2.4; // seconds without a pointer before the lissajous drift
const DOTS_DEPTH = 0.14; // share of the deflection the dot wall follows
const COPY_DEPTH = 0.32; // share of the deflection the corner copy follows
// ---------------------------------------------------------------------------------------------

const red = document.querySelector('[data-red]');
const cyan = document.querySelector('[data-cyan]');
const dots = document.querySelector('[data-dots]');
const readout = document.querySelector('[data-readout]');
const copy = [...document.querySelectorAll('.kicker, .meta, .legend, .readout')];

let targetX = 0;
let targetY = 0;
let currentX = 0.42; // plates start apart so the effect reads before the pointer arrives
let currentY = -0.12;
let lastMove = -1e9;

window.addEventListener('pointermove', (event) => {
  targetX = (event.clientX / window.innerWidth) * 2 - 1;
  targetY = (event.clientY / window.innerHeight) * 2 - 1;
  lastMove = performance.now();
});

function frame(now) {
  const idle = now - lastMove > IDLE_AFTER * 1000;
  const wantedX = idle ? Math.sin(now * 0.00036) * 0.6 : targetX;
  const wantedY = idle ? Math.cos(now * 0.00028) * 0.4 : targetY;
  currentX += (wantedX - currentX) * FOLLOW;
  currentY += (wantedY - currentY) * FOLLOW;

  red.style.transform = `translate3d(${(currentX * STRENGTH_X).toFixed(2)}px, ${(currentY * STRENGTH_Y).toFixed(2)}px, 0)`;
  cyan.style.transform = `translate3d(${(-currentX * STRENGTH_X).toFixed(2)}px, ${(-currentY * STRENGTH_Y).toFixed(2)}px, 0)`;
  dots.style.transform = `translate3d(${(currentX * STRENGTH_X * DOTS_DEPTH).toFixed(2)}px, ${(currentY * STRENGTH_Y * DOTS_DEPTH).toFixed(2)}px, 0)`;
  const cx = (currentX * STRENGTH_X * COPY_DEPTH).toFixed(2);
  const cy = (currentY * STRENGTH_Y * COPY_DEPTH).toFixed(2);
  for (const el of copy) el.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;

  const gap = Math.round(Math.hypot(currentX * STRENGTH_X * 2, currentY * STRENGTH_Y * 2));
  readout.textContent = `Δ ${String(gap).padStart(3, '0')} px`;

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
