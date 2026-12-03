/**
 * Outline shadow offset dance: a solid headline and its stroked twin orbit one
 * another in a tight, rhythmic 2:3 Lissajous loop.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPEED = 1.65; // radians per second along the Lissajous curve
const RADIUS_X = 24; // horizontal orbit amplitude in px
const RADIUS_Y = 16; // vertical orbit amplitude in px
const FREQ_X = 2; // horizontal harmonic frequency
const FREQ_Y = 3; // vertical harmonic frequency
const SOLID_SHARE = 0.28; // fraction of the orbit applied to the solid layer
// ---------------------------------------------------------------------------------------------

const solid = document.querySelector('[data-solid]');
const outline = document.querySelector('[data-outline]');
const readout = document.querySelector('[data-readout]');

function fmt(n) {
  return `${n >= 0 ? '+' : '-'}${String(Math.abs(Math.round(n))).padStart(2, '0')}`;
}

function frame(now) {
  const t = now * 0.001 * SPEED;
  const x = Math.sin(t * FREQ_X) * RADIUS_X;
  const y = Math.cos(t * FREQ_Y) * RADIUS_Y;

  const sx = -x * SOLID_SHARE;
  const sy = -y * SOLID_SHARE;
  const ox = x * (1 - SOLID_SHARE);
  const oy = y * (1 - SOLID_SHARE);

  solid.style.transform = `translate3d(${sx.toFixed(2)}px, ${sy.toFixed(2)}px, 0)`;
  outline.style.transform = `translate3d(${ox.toFixed(2)}px, ${oy.toFixed(2)}px, 0)`;
  readout.textContent = `${fmt(ox - sx)}, ${fmt(oy - sy)}`;

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
