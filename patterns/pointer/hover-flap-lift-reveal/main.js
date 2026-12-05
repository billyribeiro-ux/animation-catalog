/**
 * Lift-the-flap board. Each flap's lift angle is a proximity field: full peel when the
 * pointer sits over the flap, falling off over its neighbours so the board peels in a wave.
 * The flap is a two-face paper leaf hinged at its top edge — the underside carries a stamp
 * so the peel reads from both sides.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FULL_ANGLE = 152; // degrees a flap peels up under the pointer
const NEAR = 130; // px from a flap centre at which the peel is full
const FAR = 470; // px from a flap centre at which a flap lies flat
const FOLLOW = 0.11; // fraction of the remaining peel covered each frame
// ---------------------------------------------------------------------------------------------

const board = document.querySelector('[data-board]');
const flaps = [...board.querySelectorAll('.flap')];
const cells = flaps.map((flap) => flap.closest('.cell'));

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const map = (v, a, b, c, d) => c + ((v - a) * (d - c)) / (b - a);

let px = -10000;
let py = -10000;
const lifts = flaps.map(() => 0);

window.addEventListener('pointermove', (event) => {
  px = event.clientX;
  py = event.clientY;
});

function frame() {
  flaps.forEach((flap, i) => {
    const rect = cells[i].getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const d = Math.hypot(px - cx, py - cy);
    const target = FULL_ANGLE * clamp(map(d, NEAR, FAR, 1, 0), 0, 1);
    lifts[i] += (target - lifts[i]) * FOLLOW;
    flap.style.transform = `rotateX(${(-lifts[i]).toFixed(2)}deg)`;
    flap.style.zIndex = String(5 + Math.round((lifts[i] / FULL_ANGLE) * 6));
  });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
