/**
 * Word float. Each vocabulary word carries its own amplitude and frequency and is positioned
 * every frame on two out-of-phase sine loops (horizontal and vertical) plus a slow rotational
 * sway. Phases are spread with the golden angle so the words never sync into a pattern.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TEMPO = 1; // multiplies every word's frequency; below 1 slows the whole room down
const DRIFT_SCALE = 1; // multiplies every word's amplitude
const ROT = 2.4; // degrees of rotational sway either side of the word's rest angle
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const words = [...document.querySelectorAll('[data-w]')].map((el, index) => ({
  el,
  amp: (parseFloat(el.dataset.amp) || 18) * DRIFT_SCALE,
  fx: (parseFloat(el.dataset.fx) || 0.1) * TEMPO, // horizontal loops per second
  fy: (parseFloat(el.dataset.fy) || 0.08) * TEMPO, // vertical loops per second
  p1: index * 2.399, // golden-angle phase spread
  p2: index * 4.878,
}));

if (!reduced) {
  gsap.ticker.add((time) => {
    for (const word of words) {
      const x = Math.sin(time * word.fx * Math.PI * 2 + word.p1) * word.amp;
      const y = Math.cos(time * word.fy * Math.PI * 2 + word.p2) * word.amp * 0.72;
      const r = Math.sin(time * 0.09 * Math.PI * 2 + word.p1) * ROT;
      word.el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${r.toFixed(2)}deg)`;
    }
  });
}
