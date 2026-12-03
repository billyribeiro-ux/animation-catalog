/**
 * Variable slant wave type. Splits a two-line display specimen into characters and sweeps
 * a continuous left-to-right wave that oscillates each glyph between upright and deep oblique
 * slant via CSS skewX paired with Mona Sans variable weight and width axes.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const WAVE_SPEED = 2.6; // radians per second of left-to-right wave travel
const CHAR_PHASE = 0.56; // phase offset in radians between consecutive characters
const MAX_SKEW_DEG = -22; // peak italic slant angle in degrees (skewX)
const WEIGHT_MIN = 380; // upright Mona Sans variable weight
const WEIGHT_MAX = 840; // slanted peak Mona Sans variable weight
const WIDTH_MIN = 96; // upright Mona Sans variable width percent
const WIDTH_MAX = 114; // slanted peak Mona Sans variable width percent
// ---------------------------------------------------------------------------------------------

const headline = document.querySelector('[data-slant]');
const needle = document.querySelector('[data-needle]');
const degEl = document.querySelector('[data-deg]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const mixInk = gsap.utils.interpolate('#14171f', '#1d4ed8');

document.fonts.ready.then(() => {
  const split = SplitText.create(headline, {
    type: 'chars',
    charsClass: 'char',
  });
  const chars = split.chars;

  if (reduced) return;

  const t0 = performance.now();

  function render(now) {
    const t = (now - t0) / 1000;
    const base = t * WAVE_SPEED;

    for (let i = 0; i < chars.length; i++) {
      const wave = 0.5 + 0.5 * Math.sin(base - i * CHAR_PHASE);
      const skew = wave * MAX_SKEW_DEG;
      const wght = Math.round(WEIGHT_MIN + wave * (WEIGHT_MAX - WEIGHT_MIN));
      const wdth = (WIDTH_MIN + wave * (WIDTH_MAX - WIDTH_MIN)).toFixed(1);
      const ch = chars[i];

      ch.style.transform = `skewX(${skew.toFixed(2)}deg)`;
      ch.style.fontVariationSettings = `'wght' ${wght}, 'wdth' ${wdth}`;
      ch.style.color = mixInk(wave * 0.72);
    }

    const headWave = 0.5 + 0.5 * Math.sin(base);
    needle.style.transform = `translateX(${(headWave * 120).toFixed(1)}px)`;
    degEl.textContent = `${Math.round(headWave * MAX_SKEW_DEG)}°`;

    requestAnimationFrame(render);
  }

  requestAnimationFrame(render);
});
