/**
 * Line mask reveal with a stagger. Every block is split into lines after the fonts are ready,
 * each line is wrapped in an overflow-clipped mask, and the lines rise into place one after
 * another when the block enters the viewport.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.05; // seconds for one line to arrive
const STAGGER = 0.09; // seconds between successive lines
const EASE = 'power4.out'; // strong exit curve; the mask hides the start of the travel
const Y_PERCENT = 115; // how far below its mask a line starts, in percent of its own height
const START = 'top 88%'; // when a block begins revealing on entry
// ---------------------------------------------------------------------------------------------

document.fonts.ready.then(() => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.querySelectorAll('[data-reveal]').forEach((element) => {
    // autoSplit re-splits when the width or the fonts change; onSplit returns the animation so
    // SplitText can revert and rebuild it cleanly after every re-split.
    const split = SplitText.create(element, {
      type: 'lines',
      mask: 'lines',
      autoSplit: true,
      onSplit(self) {
        return gsap.from(self.lines, {
          yPercent: Y_PERCENT,
          duration: DURATION,
          ease: EASE,
          stagger: STAGGER,
          scrollTrigger: { trigger: element, start: START, once: true },
        });
      },
    });
    if (reduced) split.revert();
  });
});
