/**
 * Rubber stretch. Every character is a span with its origin near the baseline; a sine wave
 * travels through the word and each letter scales tall and narrow at the crest and short and
 * wide in the trough — squash and stretch that gives back width as it gains height — with a
 * small lift off the baseline at full stretch.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STRETCH = 0.34; // peak vertical stretch at the crest
const SQUASH = 0.55; // share of the stretch given back as width, keeps volume plausible
const SPEED = 1.05; // wave cycles per second
const WAVELENGTH = 2.4; // characters between crests
const LIFT = 0.1; // em a letter rises off the baseline at full stretch
// ---------------------------------------------------------------------------------------------

const chars = [...document.querySelectorAll('.ch')];
const STEP = (Math.PI * 2) / WAVELENGTH;
const OMEGA = Math.PI * 2 * SPEED;

gsap.ticker.add((time) => {
  const t = time; // the vendored gsap.ticker dispatches seconds (gsap-core.js: time / 1000)
  chars.forEach((ch, i) => {
    const s = Math.sin(OMEGA * t - i * STEP); // phase travels left to right through the word
    const tall = 1 + STRETCH * s;
    const wide = 1 - STRETCH * SQUASH * s;
    const lift = -LIFT * Math.max(0, s);
    ch.style.transform = `translateY(${lift.toFixed(4)}em) scale(${wide.toFixed(4)}, ${tall.toFixed(4)})`;
  });
});
