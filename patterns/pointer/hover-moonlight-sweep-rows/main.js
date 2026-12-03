/**
 * Moonlight sweep. A soft pool of moonlight lives under the pointer and drifts after it
 * with a slow exponential chase; a horizontal band sweeps the rows the pointer passes
 * through. Each row reads the light's shared coordinates from the board and lights up
 * exactly where the pool crosses it, so the glow stays continuous across the table.
 * When the pointer leaves, the light drifts to its parked corner and dims.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MOON_CHASE = 0.12; // 0-1 per frame; how quickly the pool catches the pointer
const BAND_CHASE = 0.085; // the band trails further behind than the pool
const MOON_R = 340; // px radius of the row-level pool
const BAND_H = 132; // px height of the sweep band
const PARK = { x: 0.74, y: 0.18, glow: 0.32 }; // where the light rests when the pointer leaves
// ---------------------------------------------------------------------------------------------

const board = document.querySelector('[data-board]');
const halo = document.querySelector('[data-halo]');
const band = document.querySelector('[data-band]');
const rows = [...board.querySelectorAll('.row')];

const light = { x: 0, y: 0, tx: 0, ty: 0, glow: PARK.glow, tGlow: PARK.glow };
let rect = null;

function measure() {
  rect = board.getBoundingClientRect();
  // Each row only needs to know how far the light sits above its own centre.
  for (const row of rows) {
    const box = row.getBoundingClientRect();
    row.style.setProperty('--oy', `${Math.round(box.top - rect.top + box.height / 2)}px`);
  }
}

board.addEventListener('pointerenter', (event) => {
  measure();
  light.tx = event.clientX - rect.left;
  light.ty = event.clientY - rect.top;
  light.tGlow = 1;
});

board.addEventListener('pointermove', (event) => {
  if (!rect) measure();
  light.tx = event.clientX - rect.left;
  light.ty = event.clientY - rect.top;
  light.tGlow = 1;
});

board.addEventListener('pointerleave', () => {
  light.tx = rect.width * PARK.x;
  light.ty = rect.height * PARK.y;
  light.tGlow = PARK.glow;
});

function frame() {
  light.x += (light.tx - light.x) * MOON_CHASE;
  light.y += (light.ty - light.y) * MOON_CHASE;
  light.glow += (light.tGlow - light.glow) * 0.06;

  const x = light.x.toFixed(1);
  const y = light.y.toFixed(1);
  halo.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  halo.style.opacity = light.glow.toFixed(3);
  band.style.transform = `translate3d(0, ${light.y.toFixed(1)}px, 0)`;
  band.style.opacity = (light.glow * 0.85).toFixed(3);
  board.style.setProperty('--mx', `${x}px`);
  board.style.setProperty('--my', `${y}px`);
  board.style.setProperty('--glow', light.glow.toFixed(3));

  requestAnimationFrame(frame);
}

measure();
light.x = rect.width * PARK.x;
light.y = rect.height * PARK.y;
requestAnimationFrame(frame);

new ResizeObserver(measure).observe(board);
