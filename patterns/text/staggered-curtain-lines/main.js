/**
 * Staggered curtain lines: splits editorial headlines and copy into baseline-masked lines
 * after fonts load and lifts each line through its slit with crisp cubic-bezier easing and skew.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { CustomEase } from 'gsap/CustomEase';

gsap.registerPlugin(ScrollTrigger, SplitText, CustomEase);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.05; // seconds for a single line to clear its baseline slit
const STAGGER = 0.09; // seconds between successive lines in a block
const SKEW_DEG = 4.2; // subtle vertical skew in degrees that straightens on arrival
const EASE_CURVE = 'M0,0 C0.16,1 0.24,1 1,1'; // crisp cubic-bezier curtain deceleration
const START = 'top 86%'; // ScrollTrigger viewport entry threshold
const ONCE = true; // animate only on first entry
// ---------------------------------------------------------------------------------------------

const curtainEase = CustomEase.create('curtainLine', EASE_CURVE);
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.fonts.ready.then(() => {
  document.querySelectorAll('[data-curtain]').forEach((block) => {
    const split = SplitText.create(block, {
      type: 'lines',
      mask: 'lines',
      autoSplit: true,
      onSplit(self) {
        return gsap.from(self.lines, {
          yPercent: 118,
          skewY: SKEW_DEG,
          transformOrigin: '0% 100%',
          duration: DURATION,
          ease: curtainEase,
          stagger: STAGGER,
          scrollTrigger: {
            trigger: block,
            start: START,
            once: ONCE,
          },
        });
      },
    });
    if (reduced) split.revert();
  });
});
