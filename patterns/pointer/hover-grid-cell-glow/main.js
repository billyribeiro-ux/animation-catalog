/**
 * Architectural grid that lights around the pointer.
 *
 * The sheet is three stacked grids: a dim hairline grid with intersection dots and a heavy
 * line every fourth cell, an identical bright layer revealed through a soft radial
 * CSS mask that trails the pointer, and a faint area light. A crosshair follows the raw
 * pointer, while a ring marker snaps to the nearest intersection and a mono readout prints
 * its cell coordinates. The mask radius breathes slowly; everything eases toward the
 * pointer so the grid keeps answering after the hand stops. CELL here must match --cell in
 * the stylesheet (it is written onto the sheet at startup).
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL = 56;          // px between hairlines (synced to --cell in the stylesheet)
const SMOOTHING = 0.14;   // how tightly the light trails the pointer
const MASK_BASE = 240;    // px radius of the lit mask
const MASK_BREATH = 14;   // px the mask radius breathes each side
// ---------------------------------------------------------------------------------------------

const sheet = document.querySelector('.sheet');
const readout = document.querySelector('[data-readout]');
sheet.style.setProperty('--cell', CELL + 'px');

let tx = 0;
let ty = 0;
let mx = 0;
let my = 0;
let seen = false;
let lastSnap = '';

window.addEventListener('pointermove', (e) => {
  const r = sheet.getBoundingClientRect();
  tx = e.clientX - r.left;
  ty = e.clientY - r.top;
  if (!seen) {
    mx = tx;
    my = ty;
  }
  seen = true;
});

let prev = performance.now();
function frame(now) {
  const t = now / 1000;
  const dt = Math.min(0.05, (now - prev) / 1000);
  prev = now;
  const k = 1 - Math.exp(-SMOOTHING * dt * 60);
  mx += (tx - mx) * k;
  my += (ty - my) * k;
  const r = MASK_BASE + Math.sin(t * 1.2) * MASK_BREATH;
  sheet.style.setProperty('--mx', mx.toFixed(1) + 'px');
  sheet.style.setProperty('--my', my.toFixed(1) + 'px');
  sheet.style.setProperty('--mr', r.toFixed(1) + 'px');
  const sx = Math.round(mx / CELL) * CELL;
  const sy = Math.round(my / CELL) * CELL;
  sheet.style.setProperty('--sx', sx + 'px');
  sheet.style.setProperty('--sy', sy + 'px');
  const snapKey = sx + ':' + sy;
  if (snapKey !== lastSnap) {
    lastSnap = snapKey;
    readout.textContent = `X ${String(sx).padStart(4, '0')} · Y ${String(sy).padStart(4, '0')}`;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
