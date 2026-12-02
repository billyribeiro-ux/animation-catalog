/**
 * Handwriting. The signature is a monoline SVG path normalised with pathLength="1" and hidden
 * behind its own dash; the scroll scrubs stroke-dashoffset from full to zero so the stroke
 * draws itself, a flourish follows, and a pen dot rides the tip via getPointAtLength.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the ink trails the scroll
const WORD_END = 0.72; // share of the draw spent on the scrawl before the flourish
const START = 'top 62%'; // the pen touches down when the signature reaches this height
const END = 'top -18%'; // and the flourish finishes once it has passed the fold
// ---------------------------------------------------------------------------------------------

const word = document.querySelector('[data-word]');
const flourish = document.querySelector('[data-flourish]');
const pen = document.querySelector('[data-pen]');

const setTip = (path, t) => {
  const clamped = Math.max(0, Math.min(1, t));
  const point = path.getPointAtLength(clamped * path.getTotalLength());
  gsap.set(pen, { attr: { cx: point.x.toFixed(1), cy: point.y.toFixed(1) } });
};

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-sig]',
    start: START,
    end: END,
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      if (p <= WORD_END) setTip(word, p / WORD_END);
      else setTip(flourish, (p - WORD_END) / (1 - WORD_END));
      gsap.set(pen, { opacity: p > 0.001 && p < 0.999 ? 1 : 0 });
    },
  },
});
timeline.fromTo(word, { strokeDashoffset: 1.02 }, { strokeDashoffset: 0, duration: WORD_END }, 0);
timeline.fromTo(flourish, { strokeDashoffset: 1.02 }, { strokeDashoffset: 0, duration: 1 - WORD_END }, WORD_END);
