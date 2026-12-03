/**
 * Accordion letter expand: a tightly tracked wordmark breathes open to wide architectural
 * letter-spacing while top and bottom framing rules track its live width.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MIN_TRACKING = -0.04; // tightest letter-spacing in em
const MAX_TRACKING = 0.36; // widest architectural letter-spacing in em
const PERIOD = 3.2; // seconds for one full expand-and-contract breath
// ---------------------------------------------------------------------------------------------

const wordmark = document.querySelector('[data-wordmark]');
const readout = document.querySelector('[data-readout]');

function update(time) {
  const wave = 0.5 - 0.5 * Math.cos((time / PERIOD) * Math.PI * 2);
  const tracking = MIN_TRACKING + (MAX_TRACKING - MIN_TRACKING) * wave;
  const em = `${tracking.toFixed(3)}em`;
  wordmark.style.letterSpacing = em;
  wordmark.style.paddingLeft = `${Math.max(0, tracking).toFixed(3)}em`;
  readout.textContent = `TRACKING ${tracking >= 0 ? '+' : ''}${tracking.toFixed(2)}em`;
}

gsap.ticker.add((time) => update(time));
update(0);
