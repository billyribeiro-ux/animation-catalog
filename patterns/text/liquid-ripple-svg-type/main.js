/**
 * Liquid ripple SVG type: animates SVG feTurbulence baseFrequency and
 * feDisplacementMap scale to ripple a centered serif wordmark and its reflection.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPEED = 1.15; // radians per second of the ripple oscillation
const MAIN_SCALE = 11; // base displacement amplitude on the primary wordmark
const REFLECT_SCALE = 20; // stronger displacement amplitude on the water reflection
const FREQ_X = 0.012; // horizontal noise frequency
const FREQ_Y = 0.048; // vertical noise frequency
// ---------------------------------------------------------------------------------------------

const turbMain = document.querySelector('[data-turb-main]');
const dispMain = document.querySelector('[data-disp-main]');
const turbReflect = document.querySelector('[data-turb-reflect]');
const dispReflect = document.querySelector('[data-disp-reflect]');

function frame(now) {
  const t = now * 0.001 * SPEED;
  const fx = FREQ_X + Math.sin(t) * 0.004;
  const fy = FREQ_Y + Math.cos(t * 0.85) * 0.014;
  const sMain = MAIN_SCALE + Math.sin(t * 1.3) * 4.5;
  const sRef = REFLECT_SCALE + Math.cos(t * 1.1) * 7.5;

  turbMain.setAttribute('baseFrequency', `${fx.toFixed(4)} ${fy.toFixed(4)}`);
  dispMain.setAttribute('scale', sMain.toFixed(2));

  turbReflect.setAttribute('baseFrequency', `${(fx * 1.35).toFixed(4)} ${(fy * 1.4).toFixed(4)}`);
  dispReflect.setAttribute('scale', sRef.toFixed(2));

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
