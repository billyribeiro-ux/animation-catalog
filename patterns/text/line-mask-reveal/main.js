/**
 * Line mask reveal: text is split into lines after the fonts are ready, each line is wrapped
 * in a clipped mask, and the line rises into view when its block enters the viewport.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.1; // seconds for one line to arrive
const STAGGER = 0.08; // seconds between lines
const EASE = 'power4.out';
const START = 'top 85%'; // when the block's top crosses 85% of the viewport height
const ONCE = true; // play only the first time the block enters
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.fonts.ready.then(() => {
  document.querySelectorAll('[data-reveal]').forEach((element) => {
    // autoSplit re-splits when the width or fonts change; onSplit returns the animation so
    // SplitText can revert and replay it cleanly after a re-split.
    const split = SplitText.create(element, {
      type: 'lines',
      mask: 'lines',
      autoSplit: true,
      onSplit(self) {
        return gsap.from(self.lines, {
          yPercent: 115,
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
