/**
 * Char wave: a headline is split into characters after the fonts are ready, and each
 * character rides a travelling sine wave whose phase depends on its horizontal position.
 * Letters rise and fall, and lean with the slope of the wave, forever.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const AMPLITUDE = 0.14; // em a letter rises and falls, measured from its resting place
const WAVELENGTH = 640; // px between two crests
const PERIOD = 3.2; // seconds for the wave to travel one wavelength
const TILT = 7; // degrees a letter leans where the wave is steepest
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const heading = document.querySelector('[data-wave]');
const OMEGA = (Math.PI * 2) / PERIOD;
let letters = [];
let amplitude = 0;

/** Records where each letter sits along the wave. Runs again after every re-split. */
function measure(split) {
  const origin = heading.getBoundingClientRect().left;
  amplitude = AMPLITUDE * parseFloat(getComputedStyle(heading).fontSize);
  letters = split.chars.map((element) => {
    const box = element.getBoundingClientRect();
    const x = box.left + box.width / 2 - origin;
    return { element, phase: (x / WAVELENGTH) * Math.PI * 2 };
  });
}

function tick(time) {
  const clock = time * OMEGA;
  for (const { element, phase } of letters) {
    const p = clock - phase;
    element.style.transform = `translate3d(0, ${(-Math.sin(p) * amplitude).toFixed(2)}px, 0) rotate(${(Math.cos(p) * TILT).toFixed(2)}deg)`;
  }
}

if (!reduced) {
  document.fonts.ready.then(() => {
    // autoSplit re-splits when the width or the fonts change; measure() re-reads the letters.
    SplitText.create(heading, {
      type: 'chars,words',
      charsClass: 'wave-char',
      autoSplit: true,
      onSplit: measure,
    });
    gsap.ticker.add(tick);
  });
}
