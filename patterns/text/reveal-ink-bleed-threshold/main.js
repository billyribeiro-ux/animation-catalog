/**
 * Ink bleed threshold. The type sits behind an SVG filter: turbulence noise is
 * blurred, graded into an alpha mask, and pushed through a contrast ramp so only
 * pixels above the threshold survive. Script animates the ramp's intercept from
 * below the noise floor to above it, so specks of ink appear first and merge
 * into the full impression; stepping the turbulence seed keeps the edges
 * breathing once the plate is through.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BUILD = 7; // seconds for the full impression to bleed through
const SLOPE = 14; // contrast of the alpha threshold; higher = harder ink edge
const BIAS_START = -7.6; // threshold bias at t=0; lower hides more of the type
const BIAS_END = -4.5; // threshold bias once the impression is fully through
const DRIFT_EVERY = 0.3; // seconds between noise seed steps that keep edges moving
const WOBBLE = 0.45; // amplitude of the living threshold once fully bled
// ---------------------------------------------------------------------------------------------

const funcA = document.querySelector('#ink-bleed feFuncA');
const turbulence = document.querySelector('#ink-bleed feTurbulence');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const easeInOut = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

funcA.setAttribute('slope', String(SLOPE));

if (reduced) {
  funcA.setAttribute('intercept', String(BIAS_END));
} else {
  let seed = 7;
  let lastSeed = -1;
  const frame = (now) => {
    const t = now / 1000;
    const p = easeInOut(Math.min(1, t / BUILD));
    const wobble = WOBBLE * (1 - 0.7 * p) * Math.sin(t * 1.9);
    funcA.setAttribute('intercept', (BIAS_START + (BIAS_END - BIAS_START) * p + wobble).toFixed(3));
    if (t - lastSeed >= DRIFT_EVERY) {
      lastSeed = t;
      seed = (seed % 60) + 1;
      turbulence.setAttribute('seed', String(seed));
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
