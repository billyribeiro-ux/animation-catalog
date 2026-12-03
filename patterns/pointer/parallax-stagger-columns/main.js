/**
 * Staggered column wave. Pointer x defines the centre of a smooth Gaussian bump;
 * each column is lifted by the bump at its own centre and eases toward that lift
 * with a lag that grows with its distance from the pointer, so a hand sweep sends
 * a visible ripple travelling across the wall.
 */

// --- Tunables ---------------------------------------------------------------------------------
const AMP = 84; // px the nearest column rises
const SIGMA = 260; // px of pointer x over which the bump spreads
const RATE_NEAR = 0.24; // lerp factor of the column under the pointer
const RATE_STEP = 0.03; // lerp factor lost per column of distance
const RATE_FLOOR = 0.055; // slowest lerp factor any column may have
// ---------------------------------------------------------------------------------------------

const wall = document.querySelector('[data-wall]');
const colsWrap = document.querySelector('[data-cols]');
const liftReadout = document.querySelector('[data-lift]');
const cols = [...colsWrap.querySelectorAll('.col')].map((el) => ({ el, y: 0 }));
const centres = [];

function measure() {
  centres.length = 0;
  for (const col of cols) {
    const box = col.el.getBoundingClientRect();
    centres.push(box.left + box.width / 2 - colsWrap.getBoundingClientRect().left);
  }
}
measure();
window.addEventListener('resize', measure);

let pointerX = -1e4; // off the wall until the first move, so the wall starts at rest

window.addEventListener('pointermove', (event) => {
  const box = wall.getBoundingClientRect();
  pointerX = Math.max(0, Math.min(box.width, event.clientX - box.left));
});

function frame() {
  const span = Math.max(1, colsWrap.getBoundingClientRect().width);
  const nearFloat = (pointerX / span) * (cols.length - 1);
  let highest = 0;
  cols.forEach((col, i) => {
    const dx = (pointerX - centres[i]) / SIGMA;
    const target = -AMP * Math.exp(-Math.pow(dx, 2));
    const rate = Math.max(RATE_FLOOR, RATE_NEAR - RATE_STEP * Math.abs(nearFloat - i));
    col.y += (target - col.y) * rate;
    if (-col.y > highest) highest = -col.y;
    col.el.style.transform = `translate3d(0, ${col.y.toFixed(1)}px, 0)`;
  });
  liftReadout.textContent = `${String(Math.round(highest)).padStart(3, '0')}px`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
