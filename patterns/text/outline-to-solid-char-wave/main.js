/**
 * Outline-to-solid character wave. Splits a two-line display headline into characters styled
 * as crisp hollow 1.5px outlines and sweeps a smooth traveling Gaussian wave across the glyphs
 * so each character lights up to solid bright fill as the crest passes.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE_SECONDS = 3.2; // seconds for the fill wave to traverse all characters
const WAVE_WIDTH = 2.4; // width of the solid-fill Gaussian crest in characters
const LIFT_PX = 7; // subtle vertical lift at the peak of the solid crest
const STROKE_ALPHA = 0.72; // resting hollow outline opacity
const GLOW_PX = 22; // maximum soft glow radius at full solid fill
// ---------------------------------------------------------------------------------------------

const target = document.querySelector('[data-wave]');
const dot = document.querySelector('[data-dot]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.fonts.ready.then(() => {
  const split = SplitText.create(target, {
    type: 'chars',
    charsClass: 'char',
  });
  const chars = split.chars;
  const total = chars.length;

  if (reduced) {
    chars.forEach((ch) => {
      ch.style.color = '#f4f7fc';
    });
    return;
  }

  const t0 = performance.now();

  function update(now) {
    const elapsed = (now - t0) / 1000;
    const progress = ((elapsed / CYCLE_SECONDS) + 0.14) % 1;
    // Sweep across a padded range so the crest enters and exits cleanly on both ends.
    const center = -2 + progress * (total + 3.5);

    for (let i = 0; i < total; i++) {
      const dist = (i - center) / WAVE_WIDTH;
      const fill = Math.exp(-(dist ** 2));
      const ch = chars[i];
      ch.style.color = `rgba(244, 247, 252, ${fill.toFixed(3)})`;
      ch.style.webkitTextStroke = `1.5px rgba(236, 243, 255, ${(STROKE_ALPHA + fill * 0.28).toFixed(3)})`;
      ch.style.transform = `translate3d(0, ${(-fill * LIFT_PX).toFixed(2)}px, 0)`;
      ch.style.textShadow =
        fill > 0.12
          ? `0 0 ${(fill * GLOW_PX).toFixed(1)}px rgba(125, 211, 252, ${(fill * 0.5).toFixed(3)})`
          : 'none';
    }

    dot.style.transform = `translateX(${(progress * 108).toFixed(1)}px)`;
    requestAnimationFrame(update);
  }

  requestAnimationFrame(update);
});
