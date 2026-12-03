/**
 * Travelling hue wave. The headline is split into characters; every frame each character is
 * coloured by a hue that is a fixed step ahead of its neighbour, and the whole wheel rotates
 * along the line over time, so bands of colour sweep through the word forever. A small
 * readout ticks the hue currently sitting on the first character.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const HUE_STEP = 26; // degrees of hue between neighbouring characters
const SPEED = 70; // degrees per second the wheel travels along the line
const SAT = 78; // saturation of every character, percent
const LIGHT = 45; // lightness of every character, percent
// ---------------------------------------------------------------------------------------------

const line = document.querySelector('[data-hue]');
const readout = document.querySelector('[data-readout]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let split = null;
let chars = [];

function build() {
  split = SplitText.create(line, { type: 'chars' });
  chars = split.chars;
  gsap.set(line, { autoAlpha: 1 });
}

if (reduced) {
  gsap.set(line, { autoAlpha: 1 });
} else {
  document.fonts.ready.then(build);

  gsap.ticker.add(() => {
    if (!chars.length) return;
    const head = ((performance.now() / 1000) * SPEED) % 360;
    for (let index = 0; index < chars.length; index++) {
      const hue = (head + index * HUE_STEP) % 360;
      chars[index].style.color = `hsl(${hue.toFixed(1)} ${SAT}% ${LIGHT}%)`;
    }
    readout.textContent = `HUE ${String(Math.round(head)).padStart(3, '0')}°`;
  });

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (!split) return;
      chars = [];
      split.revert();
      build();
    }, 250);
  });
}
