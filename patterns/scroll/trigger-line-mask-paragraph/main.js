/**
 * Paragraph lines rise through masks. Each paragraph is split into lines after the fonts are
 * ready, every line is wrapped in an overflow clip, and when the paragraph enters the
 * viewport its lines slide up into view one after another, once per visit.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 0.9;  // seconds for one line to arrive
const STAGGER = 0.075; // seconds between successive lines
const RISE = 112;      // percent of a line's height it starts below its mask
const EASE = 'power4.out';
const START = 'top 84%'; // when a paragraph begins revealing
const ONCE = true;       // play only on the first entry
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
          yPercent: RISE,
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
