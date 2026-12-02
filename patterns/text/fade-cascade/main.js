/**
 * Fade cascade: every block marked data-fade is split into lines once the fonts are ready,
 * and when the block scrolls into view its lines fade up one after another: a short rise, a
 * soft blur that focuses and a gentle stagger. The movement is deliberately small, so long
 * copy can arrive without competing with the headline.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.0; // seconds for one line to arrive
const STAGGER = 0.07; // seconds between successive lines
const RISE = 16; // px a line travels upward as it fades in
const BLUR = 7; // px of blur a line starts with
const EASE = 'power2.out';
const START = 'top 88%'; // the block begins when its top crosses 88% of the viewport height
const ONCE = true; // play only the first time the block enters
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.fonts.ready.then(() => {
  document.querySelectorAll('[data-fade]').forEach((element) => {
    // autoSplit re-splits when the width or fonts change; onSplit returns the animation so
    // SplitText can revert and replay it cleanly after a re-split.
    const split = SplitText.create(element, {
      type: 'lines',
      autoSplit: true,
      onSplit(self) {
        return gsap.from(self.lines, {
          autoAlpha: 0,
          y: RISE,
          filter: `blur(${BLUR}px)`,
          duration: DURATION,
          ease: EASE,
          stagger: STAGGER,
          scrollTrigger: { trigger: element, start: START, once: ONCE },
        });
      },
    });
    if (reduced) split.revert();
  });
});
