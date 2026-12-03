/**
 * Weight morph: the weight axis of a variable font runs in a continuous wave. Each glyph
 * breathes between 200 and 900 on its own phase, and the readout plus ruler report the
 * leading glyph's current grade, so the loop never stops and the axis is legible as a
 * value, not just a vibe. Split after the fonts are ready; re-split on resize because a
 * chars-only split does not re-split itself.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const BASE_WEIGHT = 550; // centre of the wave
const AMPLITUDE = 330; // how far the wave swings either side
const SPEED = 0.9; // radians of wave phase per second
const CHAR_PHASE = 0.62; // phase offset between neighbouring glyphs
// ---------------------------------------------------------------------------------------------

const word = document.querySelector('[data-word]');
const dot = document.querySelector('[data-dot]');
const label = document.querySelector('[data-wght]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let chars = [];
let split = null;
let resizeTimer = 0;

function resplit() {
  if (split) split.revert();
  split = SplitText.create(word, { type: 'chars' });
  chars = split.chars;
}
const setWeight = (char, w) => {
  char.style.fontVariationSettings = `'wght' ${w.toFixed(1)}`;
};

document.fonts.ready.then(() => {
  resplit();
  if (reduced) {
    chars.forEach((char) => setWeight(char, BASE_WEIGHT));
    return;
  }
  const frame = (now) => {
    const t = now / 1000;
    let lead = BASE_WEIGHT;
    chars.forEach((char, i) => {
      const w = BASE_WEIGHT + AMPLITUDE * Math.sin(t * SPEED - i * CHAR_PHASE);
      setWeight(char, w);
      if (i === 0) lead = w;
    });
    dot.style.left = `${(((lead - 200) / 700) * 100).toFixed(2)}%`;
    label.textContent = `wght ${String(Math.round(lead)).padStart(3, '0')}`;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
});

window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(resplit, 180);
});
