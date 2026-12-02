/**
 * Italic pass emphasis: words lean as they pass a fixed focal line. There is no italic cut of
 * the font, so the slant is a skewX transform applied to each word, scaled by the word's
 * distance to the line and eased toward it on a ticker. Word offsets are measured once in
 * document space, so the per-frame work is arithmetic, not layout reads.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const FOCAL = 0.5; // focal line position, as a fraction of the viewport height
const BAND = 0.17; // influence radius of the line, as a fraction of the viewport height
const SKEW = -11; // degrees of lean at the focal line (negative leans to the right)
const WEIGHT_MAX = 210; // extra weight a word gains at the focal line
const SETTLE = 0.16; // fraction a word eases toward its target lean each tick
const INK = '#1d1a14';
const ACCENT = '#b8451a';
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!reduced) {
  const colorAt = gsap.utils.interpolate(INK, ACCENT);
  const splits = [];
  const words = [];
  let vh = window.innerHeight;

  const measure = () => {
    vh = window.innerHeight;
    words.length = 0;
    for (const split of splits) {
      for (const el of split.words) {
        el.style.display = 'inline-block';
        const box = el.getBoundingClientRect();
        words.push({
          el,
          y: box.top + window.scrollY + box.height / 2,
          skew: 0,
          tint: 0,
        });
      }
    }
  };

  const build = () => {
    for (const split of splits) split.revert();
    splits.length = 0;
    document.querySelectorAll('[data-pass]').forEach((el) => {
      splits.push(SplitText.create(el, { type: 'words' }));
    });
    measure();
  };

  document.fonts.ready.then(() => {
    build();

    gsap.ticker.add(() => {
      const focal = window.scrollY + vh * FOCAL;
      const band = vh * BAND;
      for (const word of words) {
        const distance = Math.abs(word.y - focal);
        const raw = distance >= band ? 0 : 1 - distance / band;
        const target = raw * raw * (3 - 2 * raw);
        word.skew += (SKEW * target - word.skew) * SETTLE;
        word.tint += (target - word.tint) * SETTLE;
        word.el.style.transform = `skewX(${word.skew.toFixed(2)}deg)`;
        word.el.style.color = colorAt(word.tint);
        word.el.style.fontWeight = String(Math.round(400 + WEIGHT_MAX * word.tint));
      }
    });

    let resizeFrame = 0;
    window.addEventListener('resize', () => {
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(build);
    });
  });
}
