/**
 * Liquid type. An feTurbulence noise field feeds an feDisplacementMap applied to a single
 * display word; the script wobbles the noise frequencies and the displacement scale on
 * sine clocks, so the letters ripple like a slow harbour rather than jumping.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BASE_X = 0.011; // horizontal noise frequency at rest
const BASE_Y = 0.024; // vertical noise frequency at rest
const X_WOBBLE = 0.005; // how far the horizontal frequency breathes
const Y_WOBBLE = 0.01; // how far the vertical frequency breathes
const SCALE_MIN = 13; // calmest displacement, in pixels
const SCALE_MAX = 30; // roughest displacement, in pixels
const SPEED = 0.55; // rad/s of the main swell clock
const BOB = 6; // pixels the whole word bobs up and down
// ---------------------------------------------------------------------------------------------

const turb = document.querySelector('[data-turb]');
const disp = document.querySelector('[data-disp]');
const word = document.querySelector('[data-word]');

function frame(now) {
  const t = now / 1000;
  const fx = BASE_X + X_WOBBLE * Math.sin(t * SPEED);
  const fy = BASE_Y + Y_WOBBLE * Math.sin(t * SPEED * 0.8 + 1.7);
  turb.setAttribute('baseFrequency', `${fx.toFixed(4)} ${fy.toFixed(4)}`);
  const scale = (SCALE_MIN + SCALE_MAX) / 2 + ((SCALE_MAX - SCALE_MIN) / 2) * Math.sin(t * SPEED * 1.3);
  disp.setAttribute('scale', scale.toFixed(2));
  word.setAttribute('transform', `translate(0 ${(Math.sin(t * 0.7) * BOB).toFixed(2)})`);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
