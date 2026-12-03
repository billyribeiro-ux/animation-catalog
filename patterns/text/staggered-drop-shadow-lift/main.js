/**
 * Staggered drop-shadow lift. Splits a headline into characters, gives each character a
 * ground-plane cast shadow clone, and sweeps a smooth Gaussian elevation wave across the
 * word so each letter lifts off the paper while its shadow lengthens and softens beneath it.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE_SECONDS = 3.2; // seconds for the lift wave to sweep across the word
const WAVE_WIDTH = 1.65; // width of the lifted Gaussian envelope in characters
const LIFT_Y = 36; // peak upward elevation in pixels
const SHADOW_X = 18; // horizontal cast shadow travel at peak lift in pixels
const SHADOW_Y = 26; // vertical cast shadow lengthening at peak lift in pixels
const MAX_BLUR = 14; // peak soft shadow blur radius in pixels
// ---------------------------------------------------------------------------------------------

const headline = document.querySelector('[data-lift]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.fonts.ready.then(() => {
  const split = SplitText.create(headline, {
    type: 'chars',
    charsClass: 'char',
  });

  const pairs = split.chars.map((charEl) => {
    const letter = charEl.textContent;
    charEl.textContent = '';

    const cast = document.createElement('span');
    cast.className = 'cast';
    cast.setAttribute('aria-hidden', 'true');
    cast.textContent = letter;

    const glyph = document.createElement('span');
    glyph.className = 'glyph';
    glyph.textContent = letter;

    charEl.append(cast, glyph);
    return { cast, glyph };
  });

  if (reduced) return;

  const total = pairs.length;
  const t0 = performance.now();

  function render(now) {
    const elapsed = (now - t0) / 1000;
    const progress = ((elapsed / CYCLE_SECONDS) + 0.12) % 1;
    const center = -1.6 + progress * (total + 2.8);

    for (let i = 0; i < total; i++) {
      const dist = (i - center) / WAVE_WIDTH;
      const lift = Math.exp(-(dist ** 2));
      const { cast, glyph } = pairs[i];

      const gy = -lift * LIFT_Y;
      const gScale = 1 + lift * 0.065;
      glyph.style.transform = `translate3d(0, ${gy.toFixed(2)}px, 0) scale(${gScale.toFixed(4)})`;

      const sx = 1 + lift * SHADOW_X;
      const sy = 2 + lift * SHADOW_Y;
      const blur = 1 + lift * MAX_BLUR;
      const opacity = 0.24 + lift * 0.22 - lift * lift * 0.14;
      cast.style.transform =
        `translate3d(${sx.toFixed(2)}px, ${sy.toFixed(2)}px, 0) ` +
        `skewX(${(-lift * 7).toFixed(2)}deg) scale(${(1 + lift * 0.05).toFixed(4)})`;
      cast.style.filter = `blur(${blur.toFixed(1)}px)`;
      cast.style.opacity = opacity.toFixed(3);
    }

    requestAnimationFrame(render);
  }

  requestAnimationFrame(render);
});
