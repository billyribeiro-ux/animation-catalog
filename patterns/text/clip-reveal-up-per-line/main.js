/**
 * Clip reveal up per line: every line of a headline sits in a wrapper whose clip-path starts
 * fully inset from the top and opens upward as the block scrolls in, while the line itself
 * rises into place. The reveal edge climbs from the baseline to the cap height.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.5; // seconds the reveal lags behind the scroll
const START = 'top 92%'; // a headline starts revealing when its top crosses 92% of the viewport
const END = 'top 30%'; // ...and every line is in by the time it reaches 30%
const STAGGER = 0.14; // timeline time between the lines of one headline
const RISE = 45; // percent of its height a line rises while its clip opens
const SIDE = '-4%'; // horizontal clip inset; negative keeps overhanging glyphs whole
const BELOW = '-22%'; // bottom clip inset; negative leaves room for descenders
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.fonts.ready.then(() => {
  if (reduced) return;
  document.querySelectorAll('.js-clip').forEach((block) => {
    // mask: 'lines' gives each line a wrapper. Its overflow is replaced by the animated clip.
    SplitText.create(block, {
      type: 'lines',
      mask: 'lines',
      linesClass: 'ln',
      autoSplit: true,
      onSplit(self) {
        const tl = gsap.timeline({
          scrollTrigger: { trigger: block, start: START, end: END, scrub: SCRUB },
        });
        self.masks.forEach((mask, index) => {
          mask.style.overflow = 'visible';
          const at = index * STAGGER;
          tl.from(mask, { clipPath: `inset(100% ${SIDE} ${BELOW} ${SIDE})`, duration: 1, ease: 'none' }, at)
            .from(self.lines[index], { yPercent: RISE, duration: 1, ease: 'none' }, at);
        });
        return tl;
      },
    });
  });
});
